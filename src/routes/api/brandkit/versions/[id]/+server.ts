import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { createAdminClient, createClient } from '$lib/supabase/server';
import { getRoleForOrg, getUserMemberships, resolveActiveOrgId } from '$lib/organisations/orgs';

const BUCKET = 'brandkit-sites';

/** Return a generated site version's HTML for in-app preview and download. */
export const GET: RequestHandler = async (event) => {
	const supabase = createClient(event);
	const {
		data: { user }
	} = await supabase.auth.getUser();
	if (!user) return json({ error: 'Sign in to preview websites.' }, { status: 401 });

	const admin = createAdminClient();
	const memberships = await getUserMemberships(admin, user.id);
	const activeOrgId = resolveActiveOrgId(event.cookies.get('active_org'), memberships as never);
	if (!activeOrgId) return json({ error: 'No active organisation.' }, { status: 403 });

	const { data: version } = await admin
		.from('brandkit_versions')
		.select('id, version_no, file_path, project_id, brandkit_projects!inner(org_id)')
		.eq('id', event.params.id)
		.maybeSingle();
	if (!version) return json({ error: 'Version not found.' }, { status: 404 });
	const orgId = (version as unknown as { brandkit_projects: { org_id: string } }).brandkit_projects
		?.org_id;
	if (orgId !== activeOrgId) return json({ error: 'Version not found.' }, { status: 404 });

	const filePath = (version as unknown as { file_path: string }).file_path;
	const { data: blob, error } = await admin.storage.from(BUCKET).download(filePath);
	if (error || !blob) return json({ error: 'Could not load the site file.' }, { status: 500 });

	return json({
		html: await blob.text(),
		version_no: (version as unknown as { version_no: number }).version_no
	});
};
