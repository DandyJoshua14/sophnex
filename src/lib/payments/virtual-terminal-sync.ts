// Keeps a Paystack virtual terminal's WhatsApp destinations in sync with the
// staff assigned to its shop: when a terminal is assigned to a branch, every
// staff WhatsApp number at that branch becomes a destination; unassigning
// (or staff/shop changes) removes them again. Tracked locally in
// terminal_whatsapp_destinations so removals are exact. Best-effort: never
// throws into callers — failures are logged and retried on the next sync.
import type { SupabaseClient } from '@supabase/supabase-js';
import {
	assignVirtualTerminalDestinations,
	normalizeNigerianWhatsApp,
	unassignVirtualTerminalDestinations
} from '$lib/payments/paystack';

/** Pure diff: numbers to add/remove to make tracked match desired. */
export function diffDestinations(
	desired: string[],
	tracked: string[]
): { toAdd: string[]; toRemove: string[] } {
	const trackedSet = new Set(tracked);
	const desiredSet = new Set(desired);
	return {
		toAdd: desired.filter((n) => !trackedSet.has(n)),
		toRemove: tracked.filter((n) => !desiredSet.has(n))
	};
}

interface StaffRow {
	id: string;
	full_name?: string | null;
	whatsapp_number?: string | null;
	branch_id?: string | null;
}

/** Desired destinations for a branch: normalized staff WhatsApp numbers. */
async function desiredForBranch(
	admin: SupabaseClient,
	orgId: string,
	branchId: string
): Promise<Map<string, { staffId: string; name: string | null }>> {
	const desired = new Map<string, { staffId: string; name: string | null }>();
	if (!branchId) return desired;
	const { data: staff } = await admin
		.from('staff')
		.select('id, full_name, whatsapp_number, branch_id')
		.eq('org_id', orgId)
		.not('whatsapp_number', 'is', null);
	const rows = (staff ?? []) as StaffRow[];
	if (rows.length === 0) return desired;
	const { data: links } = await admin
		.from('staff_branches')
		.select('staff_id')
		.eq('branch_id', branchId);
	const linked = new Set(((links ?? []) as { staff_id: string }[]).map((l) => l.staff_id));
	for (const s of rows) {
		if (s.branch_id !== branchId && !linked.has(s.id)) continue;
		const normalized = normalizeNigerianWhatsApp(s.whatsapp_number ?? '');
		if (!normalized || desired.has(normalized)) continue;
		desired.set(normalized, { staffId: s.id, name: s.full_name ?? null });
	}
	return desired;
}

/**
 * Reconcile one terminal's Paystack destinations with its branch's staff
 * WhatsApp numbers. Returns counts of destinations added/removed.
 */
export async function syncVirtualTerminalDestinations(
	admin: SupabaseClient,
	terminalId: string
): Promise<{ added: number; removed: number }> {
	try {
		const { data: terminal } = await admin
			.from('terminals')
			.select('id, org_id, kind, branch_id, paystack_virtual_code')
			.eq('id', terminalId)
			.maybeSingle();
		const t = terminal as {
			org_id?: string | null;
			kind?: string | null;
			branch_id?: string | null;
			paystack_virtual_code?: string | null;
		} | null;
		if (!t || t.kind !== 'virtual' || !t.paystack_virtual_code || !t.org_id) {
			return { added: 0, removed: 0 };
		}
		const code = t.paystack_virtual_code;

		const desired = await desiredForBranch(admin, t.org_id, t.branch_id ?? '');
		const { data: trackedRows } = await admin
			.from('terminal_whatsapp_destinations')
			.select('whatsapp_number')
			.eq('terminal_id', terminalId);
		const tracked = ((trackedRows ?? []) as { whatsapp_number: string }[]).map(
			(r) => r.whatsapp_number
		);
		const { toAdd, toRemove } = diffDestinations([...desired.keys()], tracked);

		const addedTargets: string[] = [];
		if (toAdd.length > 0) {
			const batch = toAdd.map((target) => ({
				target,
				name: desired.get(target)?.name ?? undefined
			}));
			try {
				await assignVirtualTerminalDestinations(code, batch);
				addedTargets.push(...toAdd);
			} catch (e) {
				// Batch rejected (e.g. per-terminal cap) — fall back per number.
				console.warn(`VT ${code} batch destination assign failed, retrying singly:`, e);
				for (const d of batch) {
					try {
						await assignVirtualTerminalDestinations(code, [d]);
						addedTargets.push(d.target);
					} catch (single) {
						console.warn(`VT ${code} destination assign failed for ${d.target}:`, single);
					}
				}
			}
			if (addedTargets.length > 0) {
				const { error } = await admin.from('terminal_whatsapp_destinations').upsert(
					addedTargets.map((whatsapp_number) => ({
						terminal_id: terminalId,
						whatsapp_number,
						staff_id: desired.get(whatsapp_number)?.staffId ?? null
					})),
					{ onConflict: 'terminal_id,whatsapp_number' }
				);
				if (error) console.error('Failed to track VT destinations:', error);
			}
		}

		const removedTargets: string[] = [];
		if (toRemove.length > 0) {
			try {
				await unassignVirtualTerminalDestinations(code, toRemove);
				removedTargets.push(...toRemove);
			} catch (e) {
				console.warn(`VT ${code} batch destination unassign failed, retrying singly:`, e);
				for (const target of toRemove) {
					try {
						await unassignVirtualTerminalDestinations(code, [target]);
						removedTargets.push(target);
					} catch (single) {
						console.warn(`VT ${code} destination unassign failed for ${target}:`, single);
					}
				}
			}
			if (removedTargets.length > 0) {
				const { error } = await admin
					.from('terminal_whatsapp_destinations')
					.delete()
					.eq('terminal_id', terminalId)
					.in('whatsapp_number', removedTargets);
				if (error) console.error('Failed to untrack VT destinations:', error);
			}
		}
		const added = addedTargets.length;
		const removed = removedTargets.length;

		return { added, removed };
	} catch (e) {
		console.error(`VT destination sync failed for terminal ${terminalId}:`, e);
		return { added: 0, removed: 0 };
	}
}

/** Reconcile every virtual terminal assigned to a branch. */
export async function syncBranchVirtualTerminals(
	admin: SupabaseClient,
	branchId: string
): Promise<{ added: number; removed: number }> {
	const { data } = await admin
		.from('terminals')
		.select('id')
		.eq('branch_id', branchId)
		.eq('kind', 'virtual')
		.not('paystack_virtual_code', 'is', null);
	let added = 0;
	let removed = 0;
	for (const t of (data ?? []) as { id: string }[]) {
		const r = await syncVirtualTerminalDestinations(admin, t.id);
		added += r.added;
		removed += r.removed;
	}
	return { added, removed };
}
