import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { createAdminClient, createClient } from '$lib/supabase/server';
import { getRoleForOrg, getUserMemberships, resolveActiveOrgId } from '$lib/organisations/orgs';
import { canWrite } from '$lib/organisations/roles';
import { WEBSITE_SYSTEM_PROMPT } from '$lib/brandkit/system-prompt';
import { generateWebsiteStream, extractBusinessName, buildRevisionBrief } from '$lib/brandkit/byok';
import { checkQuota, recordUsage, estimateTokens } from '$lib/brandkit/quota';

const BUCKET = 'brandkit-sites';
const MAX_INPUT_CHARS = 8000;

function sseEvent(name: string, data: unknown): string {
	return `event: ${name}\ndata: ${JSON.stringify(data)}\n\n`;
}

export const POST: RequestHandler = async (event) => {
	const supabase = createClient(event);
	const {
		data: { user }
	} = await supabase.auth.getUser();
	if (!user) {
		return json({ error: 'Sign in to generate websites.' }, { status: 401 });
	}

	let body: Record<string, unknown>;
	try {
		body = await event.request.json();
	} catch {
		return json({ error: 'Request body must be JSON.' }, { status: 400 });
	}

	const admin = createAdminClient();
	const memberships = await getUserMemberships(admin, user.id);
	const activeOrgId = resolveActiveOrgId(event.cookies.get('active_org'), memberships as never);
	const role = getRoleForOrg(memberships as never, activeOrgId);
	if (!activeOrgId || !canWrite(role)) {
		return json({ error: 'Your role cannot generate websites.' }, { status: 403 });
	}

	// Free daily pool (shared per org). Denied attempts leave no residue.
	const quota = await checkQuota(admin, activeOrgId);
	if (quota.remaining <= 0) {
		return json(
			{
				error: `You've used today's free website allowance (${quota.cap.toLocaleString()} tokens). It resets at midnight UTC — try again tomorrow.`
			},
			{ status: 429 }
		);
	}

	const str = (v: unknown) => String(v ?? '').trim();
	const prompt = str(body.prompt);
	if (!prompt)
		return json({ error: 'Describe the website you want in a few sentences.' }, { status: 400 });
	if (prompt.length > MAX_INPUT_CHARS) {
		return json(
			{ error: `Describe your website in under ${MAX_INPUT_CHARS} characters.` },
			{ status: 400 }
		);
	}
	// The user writes one free-text prompt (business info included); the
	// project name is derived from it so no extra fields are needed.
	const name =
		str(body.name) ||
		prompt
			.split('\n')
			.map((l) => l.trim())
			.find(Boolean)
			?.slice(0, 60) ||
		`Website ${new Date().toISOString().slice(0, 10)}`;

	const brief = {
		business_name: name,
		industry: str(body.industry),
		style: str(body.style),
		colors: str(body.colors),
		description: str(body.description),
		services: str(body.services),
		contact: str(body.contact),
		generated_at: new Date().toISOString()
	};
	// The AI determines the true business name from the request — this line
	// is only a hint. The saved name comes from the generated <title>.
	const userBrief = [
		`Business name hint (verify against the request below — the request wins; if it names no business, use [Business Name]): ${brief.business_name}`,
		brief.industry && `Industry: ${brief.industry}`,
		brief.style && `Style: ${brief.style}`,
		brief.colors && `Brand colors: ${brief.colors}`,
		brief.description && `About the business: ${brief.description}`,
		brief.services && `Services / offerings: ${brief.services}`,
		brief.contact && `Contact info to show: ${brief.contact}`
	]
		.filter(Boolean)
		.join('\n');
	const fullUserBrief = `${userBrief}\n\nUser request:\n${prompt}`;

	// Create or reuse the project row before streaming starts.
	// Revisions remember the current page: the newest saved version is fed
	// back in as context so the model edits in place by default.
	let projectId = typeof body.projectId === 'string' ? body.projectId : null;
	let revisionHtml: string | null = null;
	if (projectId) {
		const { data: existing } = await admin
			.from('brandkit_projects')
			.select('id')
			.eq('id', projectId)
			.eq('org_id', activeOrgId)
			.maybeSingle();
		if (!existing)
			return json({ error: 'Project not found in your organisation.' }, { status: 404 });
	} else {
		const { data: created, error: createError } = await admin
			.from('brandkit_projects')
			.insert({
				org_id: activeOrgId,
				name: `${name} website`,
				brief,
				website_json: { status: 'generating' },
				status: 'draft',
				created_by: user.id
			})
			.select('id')
			.single();
		if (createError || !created) {
			return json({ error: 'Could not create the project.' }, { status: 500 });
		}
		projectId = created.id as string;
	}

	// Revision memory: feed the newest saved version back in. Best effort —
	// a missing file simply means a fresh generation.
	if (revisionHtml === null && body.projectId) {
		try {
			const { data: latest } = await admin
				.from('brandkit_versions')
				.select('file_path')
				.eq('project_id', projectId)
				.order('version_no', { ascending: false })
				.limit(1)
				.maybeSingle();
			const filePath = (latest as { file_path?: string } | null)?.file_path;
			if (filePath) {
				const { data: blob } = await admin.storage.from(BUCKET).download(filePath);
				if (blob) revisionHtml = await blob.text();
			}
		} catch (e) {
			console.error('Brand Kit revision context unavailable, generating fresh:', e);
		}
	}

	const activeBrief = revisionHtml
		? buildRevisionBrief({
				previousHtml: revisionHtml,
				standingBrief: userBrief,
				userPrompt: prompt
			})
		: fullUserBrief;

	const stream = new ReadableStream({
		async start(controller) {
			const enc = new TextEncoder();
			const send = (name: string, data: unknown) =>
				controller.enqueue(enc.encode(sseEvent(name, data)));
			try {
				send('status', { phase: 'brief', message: 'Brief ready — contacting the AI model…' });
				let model = 'unknown';
				const { versionNo, versionId } = await (async () => {
					let bytes = 0;
					const {
						html,
						model: usedModel,
						continued,
						usage,
						contentChars,
						reasoningChars
					} = await generateWebsiteStream({
						systemPrompt: WEBSITE_SYSTEM_PROMPT,
						userBrief: activeBrief,
						onToken: (t) => {
							bytes += t.length;
							send('status', { phase: 'tokens', bytes });
							send('token', { text: t });
						},
						onStatus: (message) => send('status', { phase: 'continuing', message })
					});
					model = usedModel;
					// Meter the successful generation against the daily pool.
					// Gateway usage when present, char-based estimate otherwise.
					const promptChars = WEBSITE_SYSTEM_PROMPT.length + activeBrief.length;
					const measured = usage ?? estimateTokens(contentChars, reasoningChars, promptChars);

					// The AI determines the business name — read it back from
					// the generated <title> and store it (project label, brief
					// and the slug suggestion all follow it).
					const aiName = extractBusinessName(html, brief.business_name);
					const finalBrief = { ...brief, business_name: aiName, name_source: 'ai' };

					const { data: latest } = await admin
						.from('brandkit_versions')
						.select('version_no')
						.eq('project_id', projectId)
						.order('version_no', { ascending: false })
						.limit(1)
						.maybeSingle();
					const nextNo = Number((latest as { version_no?: number } | null)?.version_no ?? 0) + 1;
					const filePath = `sites/${activeOrgId}/${projectId}/v${nextNo}.html`;

					send('status', { phase: 'saving', message: 'Saving generated version…' });
					const { error: uploadError } = await admin.storage
						.from(BUCKET)
						.upload(filePath, html, { contentType: 'text/html; charset=utf-8', upsert: true });
					if (uploadError) throw new Error('Could not save the generated site.');

					const { data: versionRow, error: versionError } = await admin
						.from('brandkit_versions')
						.insert({
							project_id: projectId,
							version_no: nextNo,
							file_path: filePath,
							created_by: user.id
						})
						.select('id')
						.single();
					if (versionError || !versionRow) throw new Error('Could not record the site version.');

					const { error: projectError } = await admin
						.from('brandkit_projects')
						.update({
							name: `${aiName} website`,
							brief: finalBrief,
							status: 'generated',
							website_json: { status: 'generated', model, version: nextNo, continued }
						})
						.eq('id', projectId)
						.eq('org_id', activeOrgId as string);
					if (projectError) throw new Error('Could not update the project.');

					await recordUsage(
						admin,
						activeOrgId as string,
						measured.promptTokens,
						measured.completionTokens
					);

					return { versionNo: nextNo, versionId: (versionRow as { id: string }).id };
				})();

				send('done', { projectId, version: versionNo, versionId, model });
			} catch (e) {
				console.error('Brand Kit generation failed:', e);
				const message =
					e instanceof Error ? e.message : 'Website generation failed. Please try again.';
				send('error', { message });
			} finally {
				controller.close();
			}
		}
	});

	return new Response(stream, {
		headers: {
			'Content-Type': 'text/event-stream',
			'Cache-Control': 'no-cache, no-transform',
			Connection: 'keep-alive',
			'X-Accel-Buffering': 'no'
		}
	});
};
