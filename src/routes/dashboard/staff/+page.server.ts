import { createAdminClient, createClient } from '$lib/supabase/server';
import { getStaff } from '$lib/db/staff';
import { uniqueBranchIds } from '$lib/db/terminals';
import { getUserMemberships, resolveActiveOrgId } from '$lib/organisations/orgs';
import type { RequestEvent } from '@sveltejs/kit';

export async function load(event: RequestEvent) {
	const supabase = createClient(event);
	const url = event.url;
	const page = Math.max(1, parseInt(url.searchParams.get('page') ?? '1', 10));
	const limit = 20;
	const offset = (page - 1) * limit;
	const role = url.searchParams.get('role') ?? '';
	const status = url.searchParams.get('status') as 'active' | 'inactive' | null;
	const search = url.searchParams.get('q') ?? '';

	try {
		// Org scope: active org plus legacy untagged rows.
		let orgId: string | null = null;
		try {
			const {
				data: { user }
			} = await supabase.auth.getUser();
			if (user) {
				const memberships = await getUserMemberships(supabase, user.id);
				orgId = resolveActiveOrgId(event.cookies.get('active_org'), memberships as never);
			}
		} catch (e) {
			console.error('Failed to resolve staff scope:', e);
		}
		const { data: staff, total } = await getStaff(supabase, {
			limit,
			offset,
			role: role || undefined,
			status: status ?? undefined,
			search: search || undefined,
			orgId
		});
		let branchNames: Record<string, string> = {};
		const shopsByStaff = new Map<string, string[]>();
		if (orgId) {
			const admin = createAdminClient();
			const { data: branches } = await admin
				.from('branches')
				.select('id, name')
				.eq('org_id', orgId);
			branchNames = Object.fromEntries(
				(branches ?? []).map((b: { id: string; name: string }) => [b.id, b.name])
			);
			const staffIds = (staff ?? []).map((s) => s.id).filter(Boolean) as string[];
			if (staffIds.length > 0) {
				const { data: links } = await admin
					.from('staff_branches')
					.select('staff_id, branch_id')
					.in('staff_id', staffIds);
				for (const l of (links ?? []) as { staff_id: string; branch_id: string }[]) {
					const list = shopsByStaff.get(l.staff_id) ?? [];
					list.push(l.branch_id);
					shopsByStaff.set(l.staff_id, list);
				}
			}
		}
		return {
			staff: (staff ?? []).map((s) => {
				const ids = uniqueBranchIds([s.branch_id, ...(shopsByStaff.get(s.id) ?? [])]);
				const names = ids.map((id) => branchNames[id]).filter(Boolean) as string[];
				return { ...s, branch_name: names.length > 0 ? names.join(', ') : null };
			}),
			total,
			page,
			totalPages: Math.ceil(total / limit) || 1,
			role,
			status,
			search
		};
	} catch (e) {
		console.error(e);
		return { staff: [], total: 0, page: 1, totalPages: 1, role: '', status: null, search: '' };
	}
}
