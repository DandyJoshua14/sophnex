import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { createAdminClient, createClient } from '$lib/supabase/server';
import { getUserMemberships, resolveActiveOrgId } from '$lib/organisations/orgs';
import { isValidSlug, slugify, suggestFreeSlug } from '$lib/brandkit/slug';

/**
 * Live slug availability for the publish form: GET /api/brandkit/slug?slug=<candidate>[&projectId=…].
 * Answers whether the URL /sites/<slug> is free and suggests the nearest free
 * variant. Advisory only — the publish action re-validates and owns the final
 * uniqueness guarantee (unique index + conflict retry).
 */
export const GET: RequestHandler = async (event) => {
	const supabase = createClient(event);
	const {
		data: { user }
	} = await supabase.auth.getUser();
	if (!user) return json({ error: 'Sign in to check slugs.' }, { status: 401 });

	const admin = createAdminClient();
	const memberships = await getUserMemberships(admin, user.id);
	const activeOrgId = resolveActiveOrgId(event.cookies.get('active_org'), memberships as never);
	if (!activeOrgId) return json({ error: 'No active organisation.' }, { status: 403 });

	const raw = String(event.url.searchParams.get('slug') ?? '');
	const projectId = event.url.searchParams.get('projectId');
	const candidate = slugify(raw);
	if (!isValidSlug(candidate)) {
		return json(
			{ error: 'Use lowercase letters, numbers and hyphens (up to 60 characters).' },
			{ status: 400 }
		);
	}

	// A project keeps its own slug: editing nothing must not report a clash.
	let ownSlug: string | null = null;
	if (projectId) {
		const { data: own } = await admin
			.from('brandkit_projects')
			.select('slug')
			.eq('id', projectId)
			.eq('org_id', activeOrgId)
			.maybeSingle();
		ownSlug = (own as { slug?: string | null } | null)?.slug ?? null;
	}

	const taken = async (slug: string): Promise<boolean> => {
		if (ownSlug && slug === ownSlug) return false;
		const { data: clash } = await admin
			.from('brandkit_projects')
			.select('id')
			.eq('slug', slug)
			.maybeSingle();
		return !!clash;
	};

	const result = await suggestFreeSlug(candidate, taken);
	return json({ slug: candidate, ...result });
};
