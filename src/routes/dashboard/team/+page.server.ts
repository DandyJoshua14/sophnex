import { fail, redirect } from '@sveltejs/kit';
import type { Actions, RequestEvent } from './$types';
import { createAdminClient } from '$lib/supabase/server';
import { getRoleForOrg, getUserMemberships, resolveActiveOrgId } from '$lib/organisations/orgs';
import { canManageMembers, isOwner } from '$lib/organisations/roles';
import { friendlyError } from '$lib/ui/friendly-error';

async function requireManager(event: RequestEvent) {
	const user = event.locals.user;
	if (!user) throw redirect(303, '/login');
	const admin = createAdminClient();
	const memberships = await getUserMemberships(admin, user.id);
	const activeOrgId = resolveActiveOrgId(event.cookies.get('active_org'), memberships as never);
	const role = getRoleForOrg(memberships as never, activeOrgId);
	if (!activeOrgId || !canManageMembers(role)) {
		return { admin, activeOrgId: null as string | null, role };
	}
	return { admin, activeOrgId: activeOrgId as string, role };
}

export async function load(event: RequestEvent) {
	const user = event.locals.user;
	if (!user) throw redirect(303, '/login');
	const admin = createAdminClient();
	const memberships = await getUserMemberships(admin, user.id);
	const activeOrgId = resolveActiveOrgId(event.cookies.get('active_org'), memberships as never);
	const role = getRoleForOrg(memberships as never, activeOrgId);

	if (!activeOrgId) return { members: [], orgRole: role, activeOrgId: null };

	const { data: members } = await admin
		.from('organisation_members')
		.select('user_id, role, created_at')
		.eq('org_id', activeOrgId)
		.order('created_at', { ascending: true });

	const { data: profiles } = await admin
		.from('profiles')
		.select('user_id, full_name')
		.in(
			'user_id',
			(members ?? []).map((m) => m.user_id)
		);

	let emailByUser = new Map<string, string>();
	try {
		const { data } = await admin.auth.admin.listUsers({ perPage: 100 });
		emailByUser = new Map((data?.users ?? []).map((u) => [u.id, u.email ?? '']));
	} catch {
		// non-fatal: emails just won't resolve
	}

	const profileByUser = new Map((profiles ?? []).map((p) => [p.user_id, p.full_name]));

	return {
		members: (members ?? []).map((m) => ({
			user_id: m.user_id,
			role: m.role,
			email: emailByUser.get(m.user_id) ?? '',
			full_name: profileByUser.get(m.user_id) ?? '',
			created_at: m.created_at
		})),
		orgRole: role,
		activeOrgId
	};
}

export const actions: Actions = {
	createUser: async (event) => {
		const ctx = await requireManager(event);
		if (!ctx.activeOrgId) return fail(403, { error: 'Only owners and admins can manage members.' });
		const formData = await event.request.formData();
		const full_name = String(formData.get('full_name') ?? '').trim();
		const email = String(formData.get('email') ?? '')
			.trim()
			.toLowerCase();
		const password = String(formData.get('password') ?? '');
		const role = String(formData.get('role') ?? 'member');
		if (!['admin', 'member', 'viewer'].includes(role)) return fail(400, { error: 'Invalid role.' });
		if (!full_name || !email || !password)
			return fail(400, { error: 'Name, email and password are required.' });
		if (password.length < 8) return fail(400, { error: 'Password must be at least 8 characters.' });

		const { data, error } = await ctx.admin.auth.admin.createUser({
			email,
			password,
			email_confirm: true,
			user_metadata: { full_name }
		});
		if (error) return fail(400, { error: friendlyError(error) });
		const newUserId = data.user?.id;
		if (!newUserId) return fail(500, { error: 'User created but id missing.' });

		const { error: memberError } = await ctx.admin.from('organisation_members').insert({
			org_id: ctx.activeOrgId,
			user_id: newUserId,
			role
		});
		if (memberError) return fail(400, { error: memberError.message });
		await ctx.admin
			.from('profiles')
			.upsert({ user_id: newUserId, full_name }, { onConflict: 'user_id' });
		return { success: `User ${email} created with role ${role}.` };
	},

	updateRole: async (event) => {
		const ctx = await requireManager(event);
		if (!ctx.activeOrgId) return fail(403, { error: 'Only owners and admins can manage members.' });
		const formData = await event.request.formData();
		const user_id = String(formData.get('user_id') ?? '');
		const role = String(formData.get('role') ?? '');
		if (!['owner', 'admin', 'member', 'viewer'].includes(role))
			return fail(400, { error: 'Invalid role.' });

		// Only owners can grant owner; admins cannot touch owners.
		if (role === 'owner' && !isOwner(ctx.role))
			return fail(403, { error: 'Only owners can grant the owner role.' });

		const { data: target } = await ctx.admin
			.from('organisation_members')
			.select('role')
			.eq('org_id', ctx.activeOrgId)
			.eq('user_id', user_id)
			.maybeSingle();
		if (!target) return fail(404, { error: 'Member not found.' });
		if (target.role === 'owner' && !isOwner(ctx.role)) {
			return fail(403, { error: 'Only owners can change another owner.' });
		}
		if (target.role === 'owner' && role !== 'owner') {
			const { count } = await ctx.admin
				.from('organisation_members')
				.select('user_id', { count: 'exact', head: true })
				.eq('org_id', ctx.activeOrgId)
				.eq('role', 'owner');
			if ((count ?? 1) <= 1)
				return fail(400, { error: 'An organisation must keep at least one owner.' });
		}

		const { error } = await ctx.admin
			.from('organisation_members')
			.update({ role })
			.eq('org_id', ctx.activeOrgId)
			.eq('user_id', user_id);
		if (error) return fail(400, { error: friendlyError(error) });
		return { success: 'Role updated.' };
	},

	removeMember: async (event) => {
		const ctx = await requireManager(event);
		if (!ctx.activeOrgId) return fail(403, { error: 'Only owners and admins can manage members.' });
		const formData = await event.request.formData();
		const user_id = String(formData.get('user_id') ?? '');

		const { data: target } = await ctx.admin
			.from('organisation_members')
			.select('role')
			.eq('org_id', ctx.activeOrgId)
			.eq('user_id', user_id)
			.maybeSingle();
		if (!target) return fail(404, { error: 'Member not found.' });
		if (target.role === 'owner') {
			const { count } = await ctx.admin
				.from('organisation_members')
				.select('user_id', { count: 'exact', head: true })
				.eq('org_id', ctx.activeOrgId)
				.eq('role', 'owner');
			if ((count ?? 1) <= 1) return fail(400, { error: 'Cannot remove the last owner.' });
		}

		const { error } = await ctx.admin
			.from('organisation_members')
			.delete()
			.eq('org_id', ctx.activeOrgId)
			.eq('user_id', user_id);
		if (error) return fail(400, { error: friendlyError(error) });
		return { success: 'Member removed from organisation.' };
	},

	resetPassword: async (event) => {
		const ctx = await requireManager(event);
		if (!ctx.activeOrgId)
			return fail(403, { error: 'Only owners and admins can reset passwords.' });
		const formData = await event.request.formData();
		const user_id = String(formData.get('user_id') ?? '');
		const password = String(formData.get('password') ?? '');
		if (password.length < 8) return fail(400, { error: 'Password must be at least 8 characters.' });

		const { data: target } = await ctx.admin
			.from('organisation_members')
			.select('user_id')
			.eq('org_id', ctx.activeOrgId)
			.eq('user_id', user_id)
			.maybeSingle();
		if (!target) return fail(404, { error: 'Member not found in this organisation.' });

		const { error } = await ctx.admin.auth.admin.updateUserById(user_id, { password });
		if (error) return fail(400, { error: friendlyError(error) });
		return { success: 'Password updated. Share it with the member securely.' };
	}
};
