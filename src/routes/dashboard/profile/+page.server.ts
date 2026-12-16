import { fail, redirect } from '@sveltejs/kit';
import type { Actions, RequestEvent } from './$types';
import { createAdminClient } from '$lib/supabase/server';
import { getRoleForOrg, getUserMemberships, resolveActiveOrgId } from '$lib/organisations/orgs';
import { canManageOrg } from '$lib/organisations/roles';
import { friendlyError } from '$lib/ui/friendly-error';

function slugify(name: string): string {
	return (
		name
			.toLowerCase()
			.trim()
			.replace(/[^a-z0-9]+/g, '-')
			.replace(/^-+|-+$/g, '')
			.slice(0, 60) || `org-${Date.now().toString(36)}`
	);
}

export async function load(event: RequestEvent) {
	const user = event.locals.user;
	if (!user) throw redirect(303, '/login');
	const admin = createAdminClient();
	const memberships = await getUserMemberships(admin, user.id);
	const activeOrgId = resolveActiveOrgId(event.cookies.get('active_org'), memberships as never);
	const role = getRoleForOrg(memberships as never, activeOrgId);

	const { data: profile } = await admin
		.from('profiles')
		.select('*')
		.eq('user_id', user.id)
		.maybeSingle();
	const { data: org } = activeOrgId
		? await admin.from('organisations').select('*').eq('id', activeOrgId).maybeSingle()
		: { data: null };

	let memberSince: string | null = null;
	if (activeOrgId) {
		const { data: membership } = await admin
			.from('organisation_members')
			.select('created_at')
			.eq('org_id', activeOrgId)
			.eq('user_id', user.id)
			.maybeSingle();
		memberSince = (membership as { created_at?: string } | null)?.created_at ?? null;
	}

	return {
		profile,
		org,
		orgRole: role,
		email: user.email ?? '',
		userId: user.id,
		orgIdForDisplay: role === 'owner' ? activeOrgId : null,
		memberSince
	};
}

export const actions: Actions = {
	updateProfile: async (event) => {
		const user = event.locals.user;
		if (!user) throw redirect(303, '/login');
		const formData = await event.request.formData();
		const full_name = String(formData.get('full_name') ?? '').trim();
		if (!full_name) return fail(400, { error: 'Full name is required.' });
		const admin = createAdminClient();
		const { error } = await admin
			.from('profiles')
			.upsert({ user_id: user.id, full_name }, { onConflict: 'user_id' });
		if (error) return fail(400, { error: friendlyError(error) });
		return { success: 'Profile updated.' };
	},

	updateOrg: async (event) => {
		const user = event.locals.user;
		if (!user) throw redirect(303, '/login');
		const admin = createAdminClient();
		const memberships = await getUserMemberships(admin, user.id);
		const activeOrgId = resolveActiveOrgId(event.cookies.get('active_org'), memberships as never);
		const role = getRoleForOrg(memberships as never, activeOrgId);
		if (!activeOrgId || !canManageOrg(role))
			return fail(403, { error: 'Only owners and admins can edit the organisation.' });

		const formData = await event.request.formData();
		const name = String(formData.get('name') ?? '').trim();
		if (!name) return fail(400, { error: 'Organisation name is required.' });
		const slug = slugify(name);

		const { error } = await admin
			.from('organisations')
			.update({ name, slug })
			.eq('id', activeOrgId);
		if (error) return fail(400, { error: friendlyError(error) });
		return { success: 'Organisation updated.' };
	},

	uploadLogo: async (event) => {
		const user = event.locals.user;
		if (!user) throw redirect(303, '/login');
		const admin = createAdminClient();
		const memberships = await getUserMemberships(admin, user.id);
		const activeOrgId = resolveActiveOrgId(event.cookies.get('active_org'), memberships as never);
		const role = getRoleForOrg(memberships as never, activeOrgId);
		if (!activeOrgId || !canManageOrg(role))
			return fail(403, { error: 'Only owners and admins can upload a logo.' });

		const formData = await event.request.formData();
		const file = formData.get('logo') as File | null;
		if (!file || file.size === 0) return fail(400, { error: 'Choose a logo file.' });
		if (file.size > 2 * 1024 * 1024) return fail(400, { error: 'Logo must be under 2MB.' });

		const ext = (file.name.split('.').pop() || 'png').toLowerCase();
		const path = `${activeOrgId}/logo-${Date.now()}.${ext}`;
		const { error: uploadError } = await admin.storage
			.from('org-logos')
			.upload(path, file, { contentType: file.type || 'image/png', upsert: true });
		if (uploadError) return fail(400, { error: uploadError.message });

		const { data } = admin.storage.from('org-logos').getPublicUrl(path);
		const { error: updateError } = await admin
			.from('organisations')
			.update({ logo_url: data.publicUrl })
			.eq('id', activeOrgId);
		if (updateError) return fail(400, { error: updateError.message });
		return { success: 'Logo updated.' };
	}
};
