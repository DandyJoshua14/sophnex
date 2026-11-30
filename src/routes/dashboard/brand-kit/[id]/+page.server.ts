import { fail, redirect } from '@sveltejs/kit';
import type { Actions, RequestEvent } from './$types';
import { createAdminClient } from '$lib/supabase/server';
import { getRoleForOrg, getUserMemberships, resolveActiveOrgId } from '$lib/organisations/orgs';
import { canWrite } from '$lib/organisations/roles';
import { friendlyError } from '$lib/ui/friendly-error';
import { slugify } from '$lib/brandkit/slug';

const BUCKET = 'brandkit-sites';

async function getOwnedProject(
	admin: ReturnType<typeof createAdminClient>,
	id: string,
	orgId: string
) {
	const { data, error } = await admin
		.from('brandkit_projects')
		.select(
			'id, org_id, name, brief, status, slug, is_published, published_version, published_at, created_at'
		)
		.eq('id', id)
		.eq('org_id', orgId)
		.maybeSingle();
	if (error) throw error;
	return data;
}

export async function load(event: RequestEvent) {
	const user = event.locals.user;
	if (!user) throw redirect(303, '/login');
	const admin = createAdminClient();
	const memberships = await getUserMemberships(admin, user.id);
	const activeOrgId = resolveActiveOrgId(event.cookies.get('active_org'), memberships as never);
	const role = getRoleForOrg(memberships as never, activeOrgId);
	if (!activeOrgId) throw redirect(303, '/dashboard/brand-kit');

	const project = await getOwnedProject(admin, event.params.id, activeOrgId).catch(() => null);
	if (!project) throw redirect(303, '/dashboard/brand-kit');

	const { data: versions } = await admin
		.from('brandkit_versions')
		.select('id, version_no, created_at')
		.eq('project_id', (project as { id: string }).id)
		.order('version_no', { ascending: false });

	return { project, versions: versions ?? [], canWrite: canWrite(role) };
}

export const actions: Actions = {
	publish: async (event) => {
		const user = event.locals.user;
		if (!user) throw redirect(303, '/login');
		const admin = createAdminClient();
		const memberships = await getUserMemberships(admin, user.id);
		const activeOrgId = resolveActiveOrgId(event.cookies.get('active_org'), memberships as never);
		const role = getRoleForOrg(memberships as never, activeOrgId);
		if (!activeOrgId || !canWrite(role))
			return fail(403, { error: 'Your role cannot publish websites.' });

		const project = await getOwnedProject(admin, event.params.id, activeOrgId).catch(() => null);
		if (!project) return fail(404, { error: 'Website project not found.' });

		const { data: latest } = await admin
			.from('brandkit_versions')
			.select('version_no')
			.eq('project_id', (project as { id: string }).id)
			.order('version_no', { ascending: false })
			.limit(1)
			.maybeSingle();
		if (!latest) return fail(400, { error: 'Generate a website first before publishing.' });

		const formData = await event.request.formData();
		const rawSlug = String(formData.get('slug') ?? '').trim();
		const brief = (project as { brief?: { business_name?: string } | null }).brief;
		const baseSlug = slugify(rawSlug || brief?.business_name || (project as { name: string }).name);
		// The slug column is globally unique, so the index is the final
		// arbiter: attempt the update and retry on a unique violation. This
		// closes the check-then-publish race where two publishers pass the
		// pre-check for the same slug at the same time.
		const projectId = (project as { id: string }).id;
		const versionNo = (latest as { version_no: number }).version_no;
		let slug = baseSlug;
		let published = false;
		for (let attempt = 0; attempt < 12 && !published; attempt++) {
			const { error } = await admin
				.from('brandkit_projects')
				.update({
					slug,
					is_published: true,
					published_version: versionNo,
					published_at: new Date().toISOString()
				})
				.eq('id', projectId)
				.eq('org_id', activeOrgId);
			if (!error) {
				published = true;
				break;
			}
			if ((error as { code?: string }).code === '23505') {
				// Lost a race (or the pre-check went stale) — try a numbered variant.
				slug = `${baseSlug.slice(0, 56)}-${attempt + 2}`;
				continue;
			}
			return fail(400, { error: friendlyError(error) });
		}
		if (!published)
			return fail(409, { error: 'That address was just taken. Try a different slug.' });
		return { success: `Published at /sites/${slug}`, slug };
	},
	unpublish: async (event) => {
		const user = event.locals.user;
		if (!user) throw redirect(303, '/login');
		const admin = createAdminClient();
		const memberships = await getUserMemberships(admin, user.id);
		const activeOrgId = resolveActiveOrgId(event.cookies.get('active_org'), memberships as never);
		const role = getRoleForOrg(memberships as never, activeOrgId);
		if (!activeOrgId || !canWrite(role))
			return fail(403, { error: 'Your role cannot unpublish websites.' });

		const { error } = await admin
			.from('brandkit_projects')
			.update({ is_published: false })
			.eq('id', event.params.id)
			.eq('org_id', activeOrgId);
		if (error) return fail(400, { error: friendlyError(error) });
		return { success: 'Website unpublished.' };
	},
	delete: async (event) => {
		const user = event.locals.user;
		if (!user) throw redirect(303, '/login');
		const admin = createAdminClient();
		const memberships = await getUserMemberships(admin, user.id);
		const activeOrgId = resolveActiveOrgId(event.cookies.get('active_org'), memberships as never);
		const role = getRoleForOrg(memberships as never, activeOrgId);
		if (!activeOrgId || !canWrite(role))
			return fail(403, { error: 'Your role cannot delete websites.' });

		const project = await getOwnedProject(admin, event.params.id, activeOrgId).catch(() => null);
		if (!project) return fail(404, { error: 'Website project not found.' });

		// Remove stored files first (best effort), then the project row
		// (versions cascade via FK).
		const { data: files } = await admin.storage
			.from(BUCKET)
			.list(`${activeOrgId}/${(project as { id: string }).id}`);
		if (files?.length) {
			await admin.storage
				.from(BUCKET)
				.remove(files.map((f) => `${activeOrgId}/${(project as { id: string }).id}/${f.name}`));
		}
		const { error } = await admin
			.from('brandkit_projects')
			.delete()
			.eq('id', (project as { id: string }).id)
			.eq('org_id', activeOrgId);
		if (error) return fail(400, { error: friendlyError(error) });
		throw redirect(303, '/dashboard/brand-kit');
	}
};
