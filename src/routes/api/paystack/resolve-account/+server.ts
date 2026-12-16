import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { createAdminClient, createClient } from '$lib/supabase/server';
import { getRoleForOrg, getUserMemberships, resolveActiveOrgId } from '$lib/organisations/orgs';
import { resolveAccountNumber } from '$lib/payments/paystack';

/**
 * Owner-only account-name lookup for the banking form:
 * GET /api/paystack/resolve-account?bank_code=058&account_number=0123456789
 */
export const GET: RequestHandler = async (event) => {
	const supabase = createClient(event);
	const {
		data: { user }
	} = await supabase.auth.getUser();
	if (!user) return json({ error: 'Sign in to verify an account.' }, { status: 401 });

	const admin = createAdminClient();
	const memberships = await getUserMemberships(admin, user.id);
	const activeOrgId = resolveActiveOrgId(event.cookies.get('active_org'), memberships as never);
	if (!activeOrgId || getRoleForOrg(memberships as never, activeOrgId) !== 'owner') {
		return json({ error: 'Only organisation owners can verify bank accounts.' }, { status: 403 });
	}

	const bankCode = String(event.url.searchParams.get('bank_code') ?? '').trim();
	const accountNumber = String(event.url.searchParams.get('account_number') ?? '').trim();
	if (!bankCode || !/^\d{10}$/.test(accountNumber)) {
		return json({ error: 'Select a bank and enter a 10-digit account number.' }, { status: 400 });
	}
	try {
		const resolved = await resolveAccountNumber(bankCode, accountNumber);
		return json({ account_name: resolved.accountName, account_number: resolved.accountNumber });
	} catch (e) {
		console.error('Account resolve failed:', e);
		const message =
			e instanceof Error ? e.message : 'Could not verify that account. Check the bank and number.';
		return json({ error: message }, { status: 502 });
	}
};
