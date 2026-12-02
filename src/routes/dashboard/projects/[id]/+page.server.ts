import { createClient } from '$lib/supabase/server';
import { getUserMemberships, resolveActiveOrgId } from '$lib/organisations/orgs';
import { getProjectById } from '$lib/db/projects';
import { getProjectStaff } from '$lib/db/projectStaff';
import { getProjectTasks } from '$lib/db/tasks';
import { getProjectExpenses } from '$lib/db/projectExpenses';
import { getProjectCalls } from '$lib/db/projectCalls';
import { getProjectFinancialSummary } from '$lib/db/projectFinancialSummary';
import { getProjectActivityLogs } from '$lib/db/activityLogs';
import { getStaff } from '$lib/db/staff';
import type { RequestEvent } from '@sveltejs/kit';

export async function load(event: RequestEvent) {
	const id = event.params.id;
	if (!id)
		return {
			project: null,
			notFound: true,
			projectStaff: [],
			tasks: [],
			expenses: [],
			calls: [],
			financialSummary: null,
			activityLogs: [],
			allStaff: []
		};

	const supabase = createClient(event);
	let project = null;
	try {
		project = await getProjectById(supabase, id);
	} catch (e) {
		console.error(e);
	}
	if (!project)
		return {
			project: null,
			notFound: true,
			projectStaff: [],
			tasks: [],
			expenses: [],
			calls: [],
			financialSummary: null,
			activityLogs: [],
			allStaff: []
		};

	const url = event.url;
	const taskStatus = url.searchParams.get('task_status') as
		| import('$lib/db/types').TaskStatus
		| null;
	const taskAssigned = url.searchParams.get('task_assigned') ?? undefined;
	const expenseCategory = url.searchParams.get('expense_category') ?? undefined;

	let projectStaff: Awaited<ReturnType<typeof getProjectStaff>> = [];
	let tasks: Awaited<ReturnType<typeof getProjectTasks>> = [];
	let expenses: Awaited<ReturnType<typeof getProjectExpenses>> = [];
	let calls: Awaited<ReturnType<typeof getProjectCalls>> = [];
	let financialSummary: Awaited<ReturnType<typeof getProjectFinancialSummary>> = null;
	let activityLogs: Awaited<ReturnType<typeof getProjectActivityLogs>> = [];
	let allStaff: Awaited<ReturnType<typeof getStaff>>['data'] = [];

	try {
		projectStaff = await getProjectStaff(supabase, id);
	} catch (_) {}
	try {
		tasks = await getProjectTasks(supabase, id, {
			status: taskStatus ?? undefined,
			assigned_to: taskAssigned
		});
	} catch (_) {}
	try {
		expenses = await getProjectExpenses(supabase, id, { category: expenseCategory });
	} catch (_) {}
	try {
		calls = await getProjectCalls(supabase, id);
	} catch (_) {}
	try {
		financialSummary = await getProjectFinancialSummary(supabase, id);
	} catch (_) {}
	try {
		activityLogs = await getProjectActivityLogs(supabase, id);
	} catch (_) {}
	try {
		// Assignment dropdown: active-org staff plus legacy untagged rows.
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
			console.error('Failed to resolve project staff scope:', e);
		}
		const res = await getStaff(supabase, { limit: 200, orgId });
		allStaff = res.data;
	} catch (_) {}

	return {
		project,
		notFound: false,
		projectStaff,
		tasks,
		expenses,
		calls,
		financialSummary,
		activityLogs,
		allStaff,
		taskStatus: taskStatus ?? null,
		taskAssigned: taskAssigned ?? null,
		expenseCategory: expenseCategory ?? null
	};
}
