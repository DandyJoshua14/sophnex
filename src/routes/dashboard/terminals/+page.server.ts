import { fail } from '@sveltejs/kit';
import type { Actions, RequestEvent } from './$types';
import { requireOrgContext } from '$lib/organisations/server';
import { canWrite } from '$lib/organisations/roles';
import { friendlyError } from '$lib/ui/friendly-error';
import { createVirtualTerminal } from '$lib/payments/paystack';
import { syncVirtualTerminalDestinations } from '$lib/payments/virtual-terminal-sync';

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
	const terminalIds = ((terminals ?? []) as { id: string }[]).map((t) => t.id);
	const destCount = new Map<string, number>();
	if (terminalIds.length > 0) {
		const { data: dests } = await admin
			.from('terminal_whatsapp_destinations')
			.select('terminal_id')
			.in('terminal_id', terminalIds);
		for (const d of (dests ?? []) as { terminal_id: string }[]) {
			destCount.set(d.terminal_id, (destCount.get(d.terminal_id) ?? 0) + 1);
		}
	}
	return {
		orgId,
		// Only organisation owners assign terminals to shops (after registration).
		canAssignTerminal: role === 'owner',
		branches: branches ?? [],
		terminals: (terminals ?? []).map((t) => ({
			...t,
			dest_count: destCount.get(t.id) ?? 0,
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
		// Virtual terminals are created for real on Paystack with NO
		// destinations — WhatsApp numbers are synced later from the staff
		// assigned to the terminal's shop (see virtual-terminal-sync).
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
			try {
				const created = await createVirtualTerminal({ name: label });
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
		// Sync Paystack WhatsApp destinations with the new assignment:
		// assigned -> branch staff numbers added; unassigned -> removed.
		const synced = await syncVirtualTerminalDestinations(admin, id).catch(() => ({
			added: 0,
			removed: 0
		}));
		const note =
			synced.added > 0 || synced.removed > 0
				? ` WhatsApp alerts synced (${synced.added} added, ${synced.removed} removed).`
				: '';
		return { success: `Terminal assigned.${note}` };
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
