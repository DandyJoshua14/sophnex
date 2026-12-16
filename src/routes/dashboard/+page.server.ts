import { fail, redirect } from '@sveltejs/kit';
import { createAdminClient, createClient } from '$lib/supabase/server';
import { getRoleForOrg, getUserMemberships, resolveActiveOrgId } from '$lib/organisations/orgs';
import { getInvoices } from '$lib/invoice/db';
import { getPayments } from '$lib/db/payments';
import { getProjects } from '$lib/db/projects';
import { getStaff } from '$lib/db/staff';
import { friendlyError } from '$lib/ui/friendly-error';
import { normalizeNigerianWhatsApp } from '$lib/payments/paystack';
import type { Actions, RequestEvent } from './$types';
import type { ProjectRecord } from '$lib/db/types';

export async function load(event: RequestEvent) {
	const supabase = createClient(event);

	try {
		// Active-org scope for invoice/payment figures (payments previously
		// summed across every organisation via the null-permissive RLS).
		let orgId: string | null = null;
		try {
			const user = event.locals.user;
			if (user) {
				const admin = createAdminClient();
				const memberships = await getUserMemberships(admin, user.id);
				orgId = resolveActiveOrgId(event.cookies.get('active_org'), memberships as never);
			}
		} catch (e) {
			console.error('Failed to resolve overview scope:', e);
		}
		const orgFilter = orgId ? `org_id.eq.${orgId},org_id.is.null` : null;
		const paidQ = supabase.from('invoices').select('total_amount').eq('status', 'paid');
		const paymentsSumQ = supabase.from('payments').select('amount');
		const invoicesSumQ = supabase.from('invoices').select('total_amount');

		const [
			invoicesRes,
			paymentsRes,
			projectsRes,
			staffRes,
			paidSumRes,
			allPaymentsRes,
			allInvoicesRes
		] = await Promise.all([
			getInvoices(supabase, { limit: 5, sortBy: 'date_created', sortDir: 'desc', orgId }),
			getPayments(supabase, { limit: 5, orgId }),
			getProjects(supabase, { limit: 100 }),
			getStaff(supabase, { limit: 100 }),
			orgFilter ? paidQ.or(orgFilter) : paidQ.is('org_id', null),
			orgFilter ? paymentsSumQ.or(orgFilter) : paymentsSumQ.is('org_id', null),
			orgFilter ? invoicesSumQ.or(orgFilter) : invoicesSumQ.is('org_id', null)
		]);

		const paidRows = (paidSumRes.data ?? []) as Array<{ total_amount: number | null }>;
		const paymentRows = (allPaymentsRes.data ?? []) as Array<{ amount: number | null }>;
		const invoiceRows = (allInvoicesRes.data ?? []) as Array<{ total_amount: number | null }>;
		const totalRevenue = paidRows.reduce((a, r) => a + Number(r.total_amount ?? 0), 0);
		const totalPaymentsSum = paymentRows.reduce((a, r) => a + Number(r.amount ?? 0), 0);
		const invoicesTotal = invoiceRows.reduce((a, r) => a + Number(r.total_amount ?? 0), 0);
		const outstanding = Math.max(0, Math.round((invoicesTotal - totalPaymentsSum) * 100) / 100);
		const activeProjects = (projectsRes.data ?? []).filter(
			(p: ProjectRecord) => p.status === 'ongoing'
		).length;

		return {
			revenue: Math.round(totalRevenue * 100) / 100,
			outstanding: Math.round(outstanding * 100) / 100,
			activeProjects,
			staffCount: staffRes.total,
			recentInvoices: invoicesRes.data ?? [],
			recentPayments: paymentsRes.data ?? []
		};
	} catch (e) {
		console.error(e);
		return {
			revenue: 0,
			outstanding: 0,
			activeProjects: 0,
			staffCount: 0,
			recentInvoices: [],
			recentPayments: []
		};
	}
}

export const actions: Actions = {
	setOrg: async (event) => {
		const formData = await event.request.formData();
		const org_id = String(formData.get('org_id') ?? '');
		if (!org_id) return fail(400, { error: 'Missing organisation' });
		event.cookies.set('active_org', org_id, { path: '/', maxAge: 60 * 60 * 24 * 365 });
		throw redirect(303, '/dashboard');
	},
	createOrg: async (event) => {
		const user = event.locals.user;
		if (!user) throw redirect(303, '/login');
		// Only verified, authenticated users may create organisations.
		if (!user.email_confirmed_at) {
			return fail(403, {
				error:
					'Verify your email address first — check your inbox for the confirmation link, then try again.'
			});
		}
		const formData = await event.request.formData();
		const name = String(formData.get('org_name') ?? '').trim();
		if (!name) return fail(400, { error: 'Organisation name is required.' });
		// The owner's WhatsApp number is the organisation default (payment alerts).
		const phoneInput = String(formData.get('whatsapp_number') ?? '').trim();
		const defaultPhone = normalizeNigerianWhatsApp(phoneInput);
		if (!defaultPhone) {
			return fail(400, {
				error: 'Enter a valid Nigerian WhatsApp number — it receives payment alerts.'
			});
		}
		const logoFile = formData.get('logo') as File | null;
		if (logoFile && logoFile.size > 2 * 1024 * 1024) {
			return fail(400, { error: 'Logo must be under 2MB.' });
		}
		const admin = createAdminClient();

		const memberships = await getUserMemberships(admin, user.id);
		if (memberships.length > 0) throw redirect(303, '/dashboard');

		const baseSlug =
			name
				.toLowerCase()
				.trim()
				.replace(/[^a-z0-9]+/g, '-')
				.replace(/^-+|-+$/g, '')
				.slice(0, 60) || `org-${Date.now().toString(36)}`;
		let slug = baseSlug;
		for (let i = 0; i < 5; i++) {
			const { data: existing } = await admin
				.from('organisations')
				.select('id')
				.eq('slug', slug)
				.maybeSingle();
			if (!existing) break;
			slug = `${baseSlug}-${Math.random().toString(36).slice(2, 6)}`;
		}

		const orgId = crypto.randomUUID();
		let logoUrl: string | null = null;
		if (logoFile && logoFile.size > 0) {
			const ext =
				(logoFile.name.split('.').pop() || 'png')
					.toLowerCase()
					.replace(/[^a-z0-9]/g, '')
					.slice(0, 5) || 'png';
			const path = `${orgId}/logo-${Date.now()}.${ext}`;
			const { error: uploadError } = await admin.storage
				.from('org-logos')
				.upload(path, logoFile, { contentType: logoFile.type || 'image/png', upsert: true });
			if (uploadError) return fail(400, { error: uploadError.message });
			logoUrl = admin.storage.from('org-logos').getPublicUrl(path).data.publicUrl;
		}

		const { data: org, error: orgError } = await admin
			.from('organisations')
			.insert({
				id: orgId,
				name,
				slug,
				created_by: user.id,
				default_phone_number: defaultPhone,
				logo_url: logoUrl
			})
			.select('id')
			.single();
		if (orgError) return fail(400, { error: orgError.message });

		const { error: memberError } = await admin.from('organisation_members').insert({
			org_id: org.id,
			user_id: user.id,
			role: 'owner'
		});
		if (memberError) return fail(400, { error: memberError.message });

		event.cookies.set('active_org', org.id, { path: '/', maxAge: 60 * 60 * 24 * 365 });
		throw redirect(303, '/dashboard');
	},
	resendVerification: async (event) => {
		const user = event.locals.user;
		if (!user) throw redirect(303, '/login');
		if (!user.email) return fail(400, { error: 'No email on this account.' });
		const supabase = createClient(event);
		const { error } = await supabase.auth.resend({
			type: 'signup',
			email: user.email,
			options: { emailRedirectTo: `${event.url.origin}/auth/confirm` }
		});
		if (error) return fail(400, { error: friendlyError(error) });
		return { resent: true as const };
	}
};
