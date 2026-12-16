import { fail } from '@sveltejs/kit';
import type { Actions, RequestEvent } from './$types';
import { requireOrgContext } from '$lib/organisations/server';
import { canWrite } from '$lib/organisations/roles';
import { friendlyError } from '$lib/ui/friendly-error';
import { createVirtualTerminal, normalizeNigerianWhatsApp } from '$lib/payments/paystack';

export async function load(event: RequestEvent) {
	const { admin, orgId, role } = await requireOrgContext(event);
	if (!orgId) return { terminals: [], branches: [], orgId: null, canAssignTerminal: false };

	const [{ data: terminals }, { data: branches }] = await Promise.all([
		admin
			.from('terminals')
			.select('id, label, status, branch_id, kind, virtual_account_number, created_at')
			.eq('org_id', orgId)
			.order('created_at', { ascending: true }),
		admin.from('branches').select('id, name').eq('org_id', orgId).order('name')
	]);

	const branchName = new Map((branches ?? []).map((b) => [b.id, b.name]));
	return {
		orgId,
		// Only organisation owners assign terminals to shops (after registration).
		canAssignTerminal: role === 'owner',
		branches: branches ?? [],
		terminals: (terminals ?? []).map((t) => ({
			...t,
			branch_name: (t.branch_id && branchName.get(t.branch_id)) || 'Unassigned'
		}))
	};
}

export const actions: Actions = {
	create: async (event) => {
		const { admin, orgId, role, user } = await requireOrgContext(event);
		if (!orgId || !canWrite(role))
			return fail(403, { error: 'Your role cannot manage terminals.' });
		const formData = await event.request.formData();
		const label = String(formData.get('label') ?? '').trim();
		const status = String(formData.get('status') ?? 'active');
		const kind = String(formData.get('kind') ?? 'physical');
		if (!label) return fail(400, { error: 'Terminal label is required.' });
		if (!['active', 'inactive'].includes(status)) return fail(400, { error: 'Invalid status.' });
		if (!['physical', 'virtual'].includes(kind))
			return fail(400, { error: 'Invalid terminal kind.' });
		// Virtual terminals are created for real on Paystack (they need a
		// WhatsApp destination and come back with a dedicated account number).
		let virtualFields: {
			paystack_virtual_code: string | null;
			virtual_account_number: string | null;
			virtual_account_name: string | null;
			virtual_bank: string | null;
		} = {
			paystack_virtual_code: null,
			virtual_account_number: null,
			virtual_account_name: null,
			virtual_bank: null
		};
		if (kind === 'virtual') {
			const whatsapp = normalizeNigerianWhatsApp(String(formData.get('whatsapp') ?? ''));
			if (!whatsapp) {
				return fail(400, {
					error: 'Enter a valid Nigerian WhatsApp number for this virtual terminal.'
				});
			}
			try {
				const created = await createVirtualTerminal({
					name: label,
					whatsappNumbers: [whatsapp]
				});
				virtualFields = {
					paystack_virtual_code: created.code,
					virtual_account_number: created.dedicatedNuban.accountNumber,
					virtual_account_name: created.dedicatedNuban.accountName,
					virtual_bank: created.dedicatedNuban.bank
				};
			} catch (e) {
				console.error('Virtual terminal creation failed:', e);
				return fail(400, {
					error:
						e instanceof Error ? e.message : 'Could not create the virtual terminal on Paystack.'
				});
			}
		}
		// Registration never assigns a shop — owners assign one later (see `assign`).
		const { error } = await admin.from('terminals').insert({
			org_id: orgId,
			branch_id: null,
			label,
			status,
			kind,
			...virtualFields,
			created_by: user.id
		});
		if (error) return fail(400, { error: friendlyError(error) });
		return { success: `Terminal "${label}" registered.` };
	},
	setStatus: async (event) => {
		const { admin, orgId, role } = await requireOrgContext(event);
		if (!orgId || !canWrite(role))
			return fail(403, { error: 'Your role cannot manage terminals.' });
		const formData = await event.request.formData();
		const id = String(formData.get('id') ?? '');
		const status = String(formData.get('status') ?? '');
		if (!['active', 'inactive'].includes(status)) return fail(400, { error: 'Invalid status.' });
		const { error } = await admin
			.from('terminals')
			.update({ status })
			.eq('id', id)
			.eq('org_id', orgId);
		if (error) return fail(400, { error: friendlyError(error) });
		return { success: 'Terminal status updated.' };
	},
	assign: async (event) => {
		const { admin, orgId, role } = await requireOrgContext(event);
		// Shop assignment is owner-only, and happens after registration.
		if (!orgId || role !== 'owner')
			return fail(403, { error: 'Only organisation owners can assign terminals to shops.' });
		const formData = await event.request.formData();
		const id = String(formData.get('id') ?? '');
		const branch_id = String(formData.get('branch_id') ?? '') || null;
		const { error } = await admin
			.from('terminals')
			.update({ branch_id })
			.eq('id', id)
			.eq('org_id', orgId);
		if (error) return fail(400, { error: friendlyError(error) });
		return { success: 'Terminal assigned.' };
	},
	delete: async (event) => {
		const { admin, orgId, role } = await requireOrgContext(event);
		if (!orgId || !canWrite(role))
			return fail(403, { error: 'Your role cannot manage terminals.' });
		const formData = await event.request.formData();
		const id = String(formData.get('id') ?? '');
		const { error } = await admin.from('terminals').delete().eq('id', id).eq('org_id', orgId);
		if (error) return fail(400, { error: friendlyError(error) });
		return { success: 'Terminal removed.' };
	}
};
