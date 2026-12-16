import { fail, redirect } from '@sveltejs/kit';
import type { Actions, RequestEvent } from './$types';
import { createAdminClient } from '$lib/supabase/server';
import { getRoleForOrg, getUserMemberships, resolveActiveOrgId } from '$lib/organisations/orgs';
import { canManageOrg } from '$lib/organisations/roles';
import { friendlyError } from '$lib/ui/friendly-error';
import { listNigerianBanks, resolveAccountNumber } from '$lib/payments/paystack';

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

	// Nigerian bank list for the banking form (Paystack). Failure degrades to
	// an empty list + flag rather than breaking the whole profile page.
	let banks: { name: string; code: string }[] = [];
	let banksUnavailable = false;
	try {
		banks = await listNigerianBanks();
	} catch (e) {
		console.error('Failed to load Nigerian banks:', e);
		banksUnavailable = true;
	}

	return {
		profile,
		org,
		orgRole: role,
		email: user.email ?? '',
		// Organisation ID is owner-only; the user ID is never sent to the client.
		orgIdForDisplay: role === 'owner' ? activeOrgId : null,
		memberSince,
		banks,
		banksUnavailable,
		isOwner: role === 'owner'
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

	// No updateOrg action: an organisation's identity (name/slug) is set at
	// creation and cannot be edited afterwards.

	updateBanking: async (event) => {
		const user = event.locals.user;
		if (!user) throw redirect(303, '/login');
		const admin = createAdminClient();
		const memberships = await getUserMemberships(admin, user.id);
		const activeOrgId = resolveActiveOrgId(event.cookies.get('active_org'), memberships as never);
		const role = getRoleForOrg(memberships as never, activeOrgId);
		if (!activeOrgId || role !== 'owner')
			return fail(403, { error: 'Only organisation owners can set banking details.' });

		const formData = await event.request.formData();
		const bankCode = String(formData.get('bank_code') ?? '').trim();
		const accountNumber = String(formData.get('account_number') ?? '').replace(/\s/g, '');

		// Both empty clears the saved details.
		if (!bankCode && !accountNumber) {
			const { error } = await admin
				.from('organisations')
				.update({
					bank_code: null,
					bank_name: null,
					bank_account_number: null,
					bank_account_name: null
				})
				.eq('id', activeOrgId);
			if (error) return fail(400, { error: friendlyError(error) });
			return { success: 'Banking details cleared.' };
		}
		if (!bankCode || !/^\d{10}$/.test(accountNumber)) {
			return fail(400, {
				error: 'Select a bank and enter a 10-digit account number.'
			});
		}

		let resolved;
		try {
			resolved = await resolveAccountNumber(bankCode, accountNumber);
		} catch (e) {
			console.error('Banking save resolve failed:', e);
			return fail(400, {
				error:
					e instanceof Error
						? e.message
						: 'Could not verify that account. Check the bank and number.'
			});
		}
		let bankName = String(formData.get('bank_name') ?? '').trim();
		try {
			const banks = await listNigerianBanks();
			const found = banks.find((b) => b.code === bankCode);
			if (found) bankName = found.name;
			else if (banks.length > 0)
				return fail(400, { error: 'Unknown bank. Please select it from the list.' });
		} catch {
			/* keep submitted bank_name; the account itself verified above */
		}

		const { error } = await admin
			.from('organisations')
			.update({
				bank_code: bankCode,
				bank_name: bankName || null,
				bank_account_number: resolved.accountNumber,
				bank_account_name: resolved.accountName
			})
			.eq('id', activeOrgId);
		if (error) return fail(400, { error: friendlyError(error) });
		return { success: `Banking details saved for ${resolved.accountName}.` };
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
