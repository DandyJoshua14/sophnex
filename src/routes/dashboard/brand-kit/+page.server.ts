import { fail, redirect } from '@sveltejs/kit';
import type { Actions, RequestEvent } from './$types';
import { createAdminClient } from '$lib/supabase/server';
import { getRoleForOrg, getUserMemberships, resolveActiveOrgId } from '$lib/organisations/orgs';
import { canWrite } from '$lib/organisations/roles';
import { friendlyError } from '$lib/ui/friendly-error';

export async function load(event: RequestEvent) {
	const user = event.locals.user;
	if (!user) throw redirect(303, '/login');
	const admin = createAdminClient();
	const memberships = await getUserMemberships(admin, user.id);
	const activeOrgId = resolveActiveOrgId(event.cookies.get('active_org'), memberships as never);

	const { data: projects } = activeOrgId
		? await admin
				.from('brandkit_projects')
				.select('id, name, brief, status, created_at')
				.eq('org_id', activeOrgId)
				.order('created_at', { ascending: false })
				.limit(20)
		: { data: [] };

	return { projects: projects ?? [], activeOrgId };
}

export const actions: Actions = {
	generate: async (event) => {
		const user = event.locals.user;
		if (!user) throw redirect(303, '/login');
		const admin = createAdminClient();
		const memberships = await getUserMemberships(admin, user.id);
		const activeOrgId = resolveActiveOrgId(event.cookies.get('active_org'), memberships as never);
		const role = getRoleForOrg(memberships as never, activeOrgId);
		if (!activeOrgId || !canWrite(role))
			return fail(403, { error: 'Your role cannot generate brand kits.' });

		const formData = await event.request.formData();
		const business_name = String(formData.get('business_name') ?? '').trim();
		const industry = String(formData.get('industry') ?? '').trim();
		const style = String(formData.get('style') ?? '').trim();
		const colors = String(formData.get('colors') ?? '').trim();
		if (!business_name) return fail(400, { error: 'Business name is required.' });

		const brief = {
			business_name,
			industry,
			style,
			colors,
			generated_at: new Date().toISOString()
		};

		// TODO: wire Opencode Go AI website generation here (endpoint + auth).
		// v1 stores the brief only; generation runs when the provider is configured.
		const website_json = {
			status: 'pending',
			note: 'Website generation queued. Connect the Opencode Go AI endpoint to generate the site.'
		};

		const { error } = await admin.from('brandkit_projects').insert({
			org_id: activeOrgId,
			name: `${business_name} website`,
			brief,
			website_json,
			status: 'draft',
			created_by: user.id
		});
		if (error) return fail(400, { error: friendlyError(error) });
		return {
			success: 'Brand brief saved. Website generation will run once the AI provider is connected.'
		};
	}
};
