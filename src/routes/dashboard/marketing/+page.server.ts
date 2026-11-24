import { fail, redirect } from '@sveltejs/kit';
import type { Actions, RequestEvent } from './$types';
import { createAdminClient } from '$lib/supabase/server';
import { getRoleForOrg, getUserMemberships, resolveActiveOrgId } from '$lib/organisations/orgs';
import { canWrite } from '$lib/organisations/roles';
import { isContactChannel } from '$lib/marketing/leads';
import { friendlyError } from '$lib/ui/friendly-error';
import type { LeadRecord } from '$lib/marketing/leads';

const ALLOWED = ['mailchimp', 'brevo', 'make', 'resend'] as const;

const LEAD_STATUSES = ['Not Contacted', 'Contacted'] as const;

export async function load(event: RequestEvent) {
	const user = event.locals.user;
	if (!user) throw redirect(303, '/login');
	const admin = createAdminClient();
	const memberships = await getUserMemberships(admin, user.id);
	const activeOrgId = resolveActiveOrgId(event.cookies.get('active_org'), memberships as never);
	const role = getRoleForOrg(memberships as never, activeOrgId);

	const { data: connections } = activeOrgId
		? await admin.from('marketing_connections').select('provider, status').eq('org_id', activeOrgId)
		: { data: [] };

	// Shared extension-owned table (AGENTS.md §3). Read-only here except for
	// the BizOne-owned outreach-tracking columns. Select * so the page keeps
	// working if the extension schema adds fields. Scoped to the active org
	// via created_by (AGENTS.md §3 "Organisation tagging").
	let leads: LeadRecord[] = [];
	let leadsError: string | null = null;
	if (!activeOrgId) {
		leadsError = 'Create or join an organisation first — leads are grouped per organisation.';
	} else {
		try {
			const { data, error } = await admin
				.from('marketing_list')
				.select('*')
				.eq('created_by', activeOrgId)
				.order('created_at', { ascending: false })
				.limit(500);
			if (error) throw error;
			leads = (data ?? []) as LeadRecord[];
		} catch (e) {
			console.error('Failed to load shared lead list:', e);
			leadsError =
				'Could not load leads. Confirm the lead collector setup ran against this Supabase project, then refresh.';
		}
	}

	return {
		connections: Object.fromEntries((connections ?? []).map((c) => [c.provider, c.status])),
		leads,
		leadsError,
		canTrack: canWrite(role),
		orgId: activeOrgId
	};
}

export const actions: Actions = {
	toggle: async (event) => {
		const user = event.locals.user;
		if (!user) throw redirect(303, '/login');
		const admin = createAdminClient();
		const memberships = await getUserMemberships(admin, user.id);
		const activeOrgId = resolveActiveOrgId(event.cookies.get('active_org'), memberships as never);
		const role = getRoleForOrg(memberships as never, activeOrgId);
		if (!activeOrgId || !canWrite(role))
			return fail(403, { error: 'Your role cannot manage integrations.' });

		const formData = await event.request.formData();
		const provider = String(formData.get('provider') ?? '');
		if (!(ALLOWED as readonly string[]).includes(provider))
			return fail(400, { error: 'Unknown provider.' });

		const { data: existing } = await admin
			.from('marketing_connections')
			.select('status')
			.eq('org_id', activeOrgId)
			.eq('provider', provider)
			.maybeSingle();
		const next = existing?.status === 'connected' ? 'disconnected' : 'connected';

		// v1: UI shell only — persist status; real OAuth/API-key flow plugs in here.
		const { error } = await admin
			.from('marketing_connections')
			.upsert(
				{ org_id: activeOrgId, provider, status: next, created_by: user.id },
				{ onConflict: 'org_id,provider' }
			);
		if (error) return fail(400, { error: friendlyError(error) });
		return { success: `${provider} ${next}.` };
	},
	logContact: async (event) => {
		// BizOne-owned outreach tracking only (AGENTS.md §3). Never touches
		// extension-owned contact fields.
		const user = event.locals.user;
		if (!user) throw redirect(303, '/login');
		const admin = createAdminClient();
		const memberships = await getUserMemberships(admin, user.id);
		const activeOrgId = resolveActiveOrgId(event.cookies.get('active_org'), memberships as never);
		const role = getRoleForOrg(memberships as never, activeOrgId);
		if (!activeOrgId || !canWrite(role))
			return fail(403, { error: 'Your role cannot log outreach.' });

		const formData = await event.request.formData();
		const id = String(formData.get('id') ?? '');
		const channel = String(formData.get('channel') ?? '');
		if (!id) return fail(400, { error: 'Missing lead.' });
		if (!isContactChannel(channel)) return fail(400, { error: 'Invalid contact channel.' });

		const { data: current, error: readError } = await admin
			.from('marketing_list')
			.select('contact_count, created_by')
			.eq('id', id)
			.maybeSingle();
		if (readError) return fail(400, { error: friendlyError(readError) });
		if (!current) return fail(404, { error: 'Lead not found.' });
		if ((current as { created_by?: string | null }).created_by !== activeOrgId) {
			return fail(403, { error: 'This lead belongs to a different organisation.' });
		}

		const { error } = await admin
			.from('marketing_list')
			.update({
				contact_status: 'Contacted',
				last_contacted_at: new Date().toISOString(),
				last_contact_channel: channel,
				contact_count: Number((current as { contact_count?: number | null }).contact_count ?? 0) + 1
			})
			.eq('id', id);
		if (error) return fail(400, { error: friendlyError(error) });
		return { success: `Logged ${channel} contact.` };
	},
	setContactStatus: async (event) => {
		const user = event.locals.user;
		if (!user) throw redirect(303, '/login');
		const admin = createAdminClient();
		const memberships = await getUserMemberships(admin, user.id);
		const activeOrgId = resolveActiveOrgId(event.cookies.get('active_org'), memberships as never);
		const role = getRoleForOrg(memberships as never, activeOrgId);
		if (!activeOrgId || !canWrite(role))
			return fail(403, { error: 'Your role cannot update outreach status.' });

		const formData = await event.request.formData();
		const id = String(formData.get('id') ?? '');
		const status = String(formData.get('status') ?? '');
		if (!id) return fail(400, { error: 'Missing lead.' });
		if (!(LEAD_STATUSES as readonly string[]).includes(status)) {
			return fail(400, { error: 'Invalid contact status.' });
		}

		const { data: target, error: readError } = await admin
			.from('marketing_list')
			.select('created_by')
			.eq('id', id)
			.maybeSingle();
		if (readError) return fail(400, { error: friendlyError(readError) });
		if (!target) return fail(404, { error: 'Lead not found.' });
		if ((target as { created_by?: string | null }).created_by !== activeOrgId) {
			return fail(403, { error: 'This lead belongs to a different organisation.' });
		}

		const { error } = await admin
			.from('marketing_list')
			.update({ contact_status: status })
			.eq('id', id);
		if (error) return fail(400, { error: friendlyError(error) });
		return { success: `Contact status set to "${status}".` };
	}
};
