<script lang="ts">
	import { page } from '$app/stores';
	import { invalidateAll, goto } from '$app/navigation';
	import StatusBadge from '$lib/components/StatusBadge.svelte';
	import EmptyState from '$lib/components/EmptyState.svelte';
	import Modal from '$lib/components/Modal.svelte';
	import ConfirmDialog from '$lib/components/ConfirmDialog.svelte';
	import ProjectTabs from './ProjectTabs.svelte';
	import { formatCurrency } from '$lib/invoice/currency';
	import { buildWhatsAppUrl, formatCallReminderMessage } from '$lib/utils/whatsapp';
	import { toast } from '$lib/stores/toast';
	import type { TaskStatus } from '$lib/db/types';
	import type { ProjectStaffWithStaff } from '$lib/db/projectStaff';
	import type { TaskWithAssignee } from '$lib/db/tasks';
	import type { ProjectExpenseRecord } from '$lib/db/types';
	import type { ProjectCallRecord } from '$lib/db/types';
	import type { ActivityLogRecord } from '$lib/db/types';

	let { data } = $props();

	const tab = $derived(($page.url.searchParams.get('tab') || 'overview') as string);
	const project = $derived(data.project);
	const projectStaff = $derived(data.projectStaff ?? []);
	const tasks = $derived(data.tasks ?? []);
	const expenses = $derived(data.expenses ?? []);
	const calls = $derived(data.calls ?? []);
	const financialSummary = $derived(data.financialSummary);
	const activityLogs = $derived(data.activityLogs ?? []);
	const allStaff = $derived(data.allStaff ?? []);

	const progress = $derived(
		project?.budget != null && project.budget > 0 && project.amount_spent != null
			? Math.min(100, (project.amount_spent / project.budget) * 100)
			: 0
	);

	// Team: add modal
	let teamModalOpen = $state(false);
	let addStaffId = $state('');
	let addRole = $state('');
	let addHourlyRate = $state('');
	let teamSubmitting = $state(false);
	const assignedStaffIds = $derived(projectStaff.map((p) => p.staff_id));
	const availableStaff = $derived(allStaff.filter((s) => !assignedStaffIds.includes(s.id)));

	async function addTeamMember() {
		if (!project?.id || !addStaffId) return;
		teamSubmitting = true;
		try {
			const res = await fetch(`/dashboard/projects/${project.id}/staff/add`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					staff_id: addStaffId,
					role: addRole || undefined,
					hourly_rate: addHourlyRate ? Number(addHourlyRate) : undefined
				})
			});
			const j = await res.json();
			if (!res.ok) throw new Error(j.error || 'Failed');
			toast.success('Staff assigned');
			teamModalOpen = false;
			addStaffId = addRole = addHourlyRate = '';
			await invalidateAll();
		} catch (e) {
			toast.error(e instanceof Error ? e.message : 'Failed to add');
		} finally {
			teamSubmitting = false;
		}
	}

	async function updateTeamMember(assignmentId: string, payload: { role?: string; hourly_rate?: number }) {
		if (!project?.id) return;
		try {
			const res = await fetch(`/dashboard/projects/${project.id}/staff/${assignmentId}`, {
				method: 'PATCH',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify(payload)
			});
			if (!res.ok) throw new Error((await res.json()).error);
			toast.success('Updated');
			await invalidateAll();
		} catch (e) {
			toast.error(e instanceof Error ? e.message : 'Failed');
		}
	}

	let removeStaffId = $state<string | null>(null);
	async function removeTeamMember(assignmentId: string) {
		if (!project?.id) return;
		try {
			const res = await fetch(`/dashboard/projects/${project.id}/staff/${assignmentId}`, { method: 'DELETE' });
			if (!res.ok) throw new Error((await res.json()).error);
			toast.success('Removed from project');
			removeStaffId = null;
			await invalidateAll();
		} catch (e) {
			toast.error(e instanceof Error ? e.message : 'Failed');
		}
	}

	// Tasks: create/edit modal, delete confirm
	let taskModalOpen = $state(false);
	let taskEditId = $state<string | null>(null);
	let taskTitle = $state('');
	let taskDescription = $state('');
	let taskStatus = $state<TaskStatus>('todo');
	let taskAssignedTo = $state('');
	let taskDueDate = $state('');
	let taskSubmitting = $state(false);

	function openNewTask() {
		taskEditId = null;
		taskTitle = taskDescription = taskDueDate = '';
		taskStatus = 'todo';
		taskAssignedTo = '';
		taskModalOpen = true;
	}

	function openEditTask(t: TaskWithAssignee) {
		taskEditId = t.id;
		taskTitle = t.title;
		taskDescription = t.description ?? '';
		taskStatus = (t.status ?? 'todo') as TaskStatus;
		taskAssignedTo = t.assigned_to ?? '';
		taskDueDate = t.due_date ? t.due_date.slice(0, 10) : '';
		taskModalOpen = true;
	}

	async function saveTask() {
		if (!project?.id) return;
		if (!taskTitle.trim()) {
			toast.error('Title required');
			return;
		}
		taskSubmitting = true;
		try {
			if (taskEditId) {
				const res = await fetch(`/dashboard/projects/${project.id}/tasks/${taskEditId}`, {
					method: 'PATCH',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify({
						title: taskTitle.trim(),
						description: taskDescription || undefined,
						status: taskStatus,
						assigned_to: taskAssignedTo || undefined,
						due_date: taskDueDate || undefined
					})
				});
				if (!res.ok) throw new Error((await res.json()).error);
				toast.success('Task updated');
			} else {
				const res = await fetch(`/dashboard/projects/${project.id}/tasks/add`, {
					method: 'POST',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify({
						title: taskTitle.trim(),
						description: taskDescription || undefined,
						status: taskStatus,
						assigned_to: taskAssignedTo || undefined,
						due_date: taskDueDate || undefined
					})
				});
				const j = await res.json();
				if (!res.ok) throw new Error(j.error || 'Failed');
				toast.success('Task created');
			}
			taskModalOpen = false;
			await invalidateAll();
		} catch (e) {
			toast.error(e instanceof Error ? e.message : 'Failed');
		} finally {
			taskSubmitting = false;
		}
	}

	let deleteTaskId = $state<string | null>(null);
	async function deleteTaskConfirm() {
		if (!project?.id || !deleteTaskId) return;
		try {
			const res = await fetch(`/dashboard/projects/${project.id}/tasks/${deleteTaskId}`, { method: 'DELETE' });
			if (!res.ok) throw new Error((await res.json()).error);
			toast.success('Task deleted');
			deleteTaskId = null;
			await invalidateAll();
		} catch (e) {
			toast.error(e instanceof Error ? e.message : 'Failed');
		}
	}

	async function setTaskStatus(taskId: string, status: TaskStatus) {
		if (!project?.id) return;
		try {
			const res = await fetch(`/dashboard/projects/${project.id}/tasks/${taskId}`, {
				method: 'PATCH',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ status })
			});
			if (!res.ok) throw new Error((await res.json()).error);
			await invalidateAll();
		} catch (e) {
			toast.error(e instanceof Error ? e.message : 'Failed');
		}
	}

	const taskStatusCounts = $derived(
		(() => {
			const o: Record<string, number> = { todo: 0, in_progress: 0, review: 0, done: 0 };
			for (const t of tasks) {
				const s = t.status ?? 'todo';
				o[s] = (o[s] ?? 0) + 1;
			}
			return o;
		})()
	);
	const overdueTasks = $derived(
		tasks.filter((t) => t.due_date && new Date(t.due_date) < new Date() && t.status !== 'done')
	);

	// Expenses: add modal, receipt upload, delete confirm
	let expenseModalOpen = $state(false);
	let expenseAmount = $state('');
	let expenseCategory = $state('');
	let expenseDescription = $state('');
	let expenseReceiptUrl = $state('');
	let expenseReceiptFile = $state<File | null>(null);
	let expenseSubmitting = $state(false);

	async function uploadReceipt(): Promise<string | null> {
		if (!project?.id || !expenseReceiptFile) return null;
		const fd = new FormData();
		fd.set('file', expenseReceiptFile);
		const res = await fetch(`/dashboard/projects/${project.id}/expenses/upload-receipt`, {
			method: 'POST',
			body: fd
		});
		const j = await res.json();
		if (!res.ok) return null;
		return j.url;
	}

	async function addExpense() {
		if (!project?.id) return;
		const amount = Number(expenseAmount);
		if (isNaN(amount) || amount <= 0) {
			toast.error('Enter a valid amount');
			return;
		}
		expenseSubmitting = true;
		try {
			let receiptUrl = expenseReceiptUrl;
			if (expenseReceiptFile) {
				const url = await uploadReceipt();
				if (url) receiptUrl = url;
			}
			const res = await fetch(`/dashboard/projects/${project.id}/expenses/add`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					amount,
					category: expenseCategory || undefined,
					description: expenseDescription || undefined,
					receipt_url: receiptUrl || undefined
				})
			});
			const j = await res.json();
			if (!res.ok) throw new Error(j.error || 'Failed');
			toast.success('Expense added');
			expenseModalOpen = false;
			expenseAmount = expenseCategory = expenseDescription = expenseReceiptUrl = '';
			expenseReceiptFile = null;
			await invalidateAll();
		} catch (e) {
			toast.error(e instanceof Error ? e.message : 'Failed');
		} finally {
			expenseSubmitting = false;
		}
	}

	let deleteExpenseId = $state<string | null>(null);
	async function deleteExpenseConfirm() {
		if (!project?.id || !deleteExpenseId) return;
		try {
			const res = await fetch(`/dashboard/projects/${project.id}/expenses/${deleteExpenseId}`, { method: 'DELETE' });
			if (!res.ok) throw new Error((await res.json()).error);
			toast.success('Expense deleted');
			deleteExpenseId = null;
			await invalidateAll();
		} catch (e) {
			toast.error(e instanceof Error ? e.message : 'Failed');
		}
	}

	const expenseCategories = $derived([...new Set(expenses.map((e) => e.category).filter(Boolean))] as string[]);
	const totalExpenses = $derived(expenses.reduce((s, e) => s + Number(e.amount), 0));

	// Calls: add modal
	let callModalOpen = $state(false);
	let callDate = $state('');
	let callTime = $state('');
	let callDurationMinutes = $state(60);
	let callScheduledBy = $state('');
	let callAgenda = $state('');
	let callMeetingLink = $state('');
	let callClientPhone = $state('');
	let callSubmitting = $state(false);

	async function addCall() {
		if (!project?.id) return;
		if (!callDate || !callTime) {
			toast.error('Date and time are required');
			return;
		}
		callSubmitting = true;
		try {
			const res = await fetch(`/dashboard/projects/${project.id}/calls/add`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					call_date: callDate,
					call_time: callTime.length === 5 ? callTime + ':00' : callTime,
					duration_minutes: callDurationMinutes || 60,
					scheduled_by: callScheduledBy || undefined,
					agenda: callAgenda || undefined,
					meeting_link: callMeetingLink || undefined,
					client_phone: callClientPhone || undefined
				})
			});
			const j = await res.json();
			if (!res.ok) throw new Error(j.error || 'Failed');
			toast.success('Call scheduled');
			callModalOpen = false;
			callDate = callTime = callAgenda = callMeetingLink = callClientPhone = '';
			callDurationMinutes = 60;
			callScheduledBy = '';
			await invalidateAll();
		} catch (e) {
			toast.error(e instanceof Error ? e.message : 'Failed');
		} finally {
			callSubmitting = false;
		}
	}

	function getWhatsAppUrl(c: ProjectCallRecord): string {
		const dateStr = c.call_date ? new Date(c.call_date + 'T00:00:00').toLocaleDateString() : '—';
		const timeStr = c.call_time ? c.call_time.slice(0, 5) : '—';
		const message = formatCallReminderMessage({
			clientName: project?.client_name ?? 'Client',
			projectName: project?.name ?? 'Project',
			date: dateStr,
			time: timeStr,
			agenda: c.agenda ?? '—',
			meetingLink: c.meeting_link ?? '—'
		});
		return buildWhatsAppUrl(c.client_phone ?? '', message);
	}

	const taskFilterStatus = $derived($page.url.searchParams.get('task_status') as TaskStatus | null);
	const taskFilterAssigned = $derived($page.url.searchParams.get('task_assigned') ?? '');
	const expenseFilterCategory = $derived($page.url.searchParams.get('expense_category') ?? '');
</script>

<svelte:head>
	<title>{project?.name ?? 'Project'} – Dashboard</title>
</svelte:head>

{#if data.notFound || !project}
	<p class="text-[var(--text-secondary)]">Project not found.</p>
	<a href="/dashboard/projects" class="text-[var(--brand)] underline hover:no-underline">Back to projects</a>
{:else}
	<div class="space-y-8">
		<div class="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
			<div>
				<h1 class="text-2xl font-bold tracking-tight text-[var(--text-primary)]">{project.name ?? '—'}</h1>
				<p class="mt-1.5 text-[var(--text-muted)]">{project.client_name ?? 'No client'}</p>
				<div class="mt-2"><StatusBadge status={project.status ?? 'planning'} variant="project" /></div>
			</div>
			<a
				href="/dashboard/projects/{project.id}/edit"
				class="rounded-xl px-5 py-2.5 text-sm font-semibold text-white shadow-[var(--shadow)] transition-[var(--transition)] hover:opacity-95"
				style="background: linear-gradient(135deg, var(--brand) 0%, var(--brand-light) 100%);"
			>
				Edit project
			</a>
		</div>

		<ProjectTabs active={tab} projectId={project.id} />

		<div class="rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)] p-6 shadow-[var(--shadow)] transition-[var(--transition)]">
			{#if tab === 'overview'}
				{#if project.description}
					<div class="mb-8">
						<h2 class="text-sm font-semibold text-[var(--text-primary)]">Description</h2>
						<p class="mt-2 whitespace-pre-line text-[var(--text-secondary)]">{project.description}</p>
					</div>
				{/if}
				<div class="grid gap-5 sm:grid-cols-3">
					<div class="rounded-xl border border-[var(--border)] bg-white p-5">
						<p class="text-sm text-[var(--text-muted)]">Budget</p>
						<p class="mt-0.5 text-xl font-semibold text-[var(--text-primary)]">{project.budget != null ? formatCurrency(project.budget) : '—'}</p>
					</div>
					<div class="rounded-xl border border-[var(--border)] bg-white p-5">
						<p class="text-sm text-[var(--text-muted)]">Amount spent</p>
						<p class="mt-0.5 text-xl font-semibold text-[var(--text-primary)]">{project.amount_spent != null ? formatCurrency(project.amount_spent) : '—'}</p>
					</div>
					<div class="rounded-xl border border-[var(--border)] bg-white p-5">
						<p class="text-sm text-[var(--text-muted)]">Remaining</p>
						<p class="text-xl font-semibold text-[var(--text-primary)]">
							{project.budget != null && project.amount_spent != null ? formatCurrency(Math.max(0, project.budget - project.amount_spent)) : '—'}
						</p>
					</div>
				</div>
				<div class="mt-6">
					<h2 class="mb-2 text-sm font-semibold text-[var(--text-primary)]">Budget progress</h2>
					<div class="h-3 w-full overflow-hidden rounded-full bg-[var(--border)]">
						<div
							class="h-full rounded-full transition-all duration-300"
							style="width: {progress}%; background: linear-gradient(90deg, var(--brand) 0%, var(--brand-light) 100%);"
						></div>
					</div>
					<p class="mt-1 text-xs text-[var(--text-muted)]">{progress.toFixed(0)}% used</p>
				</div>
				<p class="mt-4 text-sm text-[var(--text-muted)]">
					Start: {project.start_date ? new Date(project.start_date).toLocaleDateString() : '—'} · Due:
					{project.due_date ? new Date(project.due_date).toLocaleDateString() : '—'}
				</p>

				<!-- Activity timeline -->
				<div class="mt-10 border-t border-[var(--border)] pt-8">
					<h2 class="mb-4 text-sm font-semibold text-[var(--text-primary)]">Recent activity</h2>
					{#if activityLogs.length === 0}
						<p class="text-sm text-[var(--text-muted)]">No activity yet.</p>
					{:else}
						<ul class="space-y-3">
							{#each activityLogs.slice(0, 15) as log}
								<li class="flex items-start gap-3 rounded-lg border border-[var(--border)] bg-white/60 px-3 py-2">
									<span
										class="mt-0.5 h-2 w-2 shrink-0 rounded-full"
										style="background: linear-gradient(135deg, var(--brand) 0%, var(--brand-light) 100%);"
									></span>
									<div class="min-w-0 flex-1">
										<span class="text-sm font-medium text-[var(--text-primary)]">{log.action_type}</span>
										<span class="text-[var(--text-muted)]"> {log.entity_type}</span>
										{#if log.details && Object.keys(log.details).length}
											<span class="text-[var(--text-muted)]"> · {JSON.stringify(log.details)}</span>
										{/if}
										<p class="text-xs text-[var(--text-muted)]">
											{log.created_at ? new Date(log.created_at).toLocaleString() : ''}
										</p>
									</div>
								</li>
							{/each}
						</ul>
					{/if}
				</div>
			{:else if tab === 'team'}
				<div class="flex flex-wrap items-center justify-between gap-4">
					<h2 class="text-lg font-semibold text-[var(--text-primary)]">Team · {projectStaff.length} member(s)</h2>
					<button
						type="button"
						onclick={() => (teamModalOpen = true)}
						class="rounded-xl px-4 py-2 text-sm font-semibold text-white shadow-[var(--shadow)] transition-[var(--transition)] hover:opacity-95"
						style="background: linear-gradient(135deg, var(--brand) 0%, var(--brand-light) 100%);"
					>
						Assign staff
					</button>
				</div>
				{#if projectStaff.length === 0}
					<EmptyState
						title="No team members"
						description="Assign staff to this project to track roles and rates."
						icon="users"
					/>
				{:else}
					<div class="mt-4 overflow-x-auto rounded-xl" style="-webkit-overflow-scrolling: touch;">
						<table class="w-full min-w-[500px] text-left text-sm">
							<thead>
								<tr class="border-b border-[var(--border)]">
									<th class="pb-2 font-semibold text-[var(--text-primary)]">Name</th>
									<th class="pb-2 font-semibold text-[var(--text-primary)]">Role</th>
									<th class="pb-2 font-semibold text-[var(--text-primary)]">Hourly rate</th>
									<th class="pb-2 font-semibold text-[var(--text-primary)]">Actions</th>
								</tr>
							</thead>
							<tbody>
								{#each projectStaff as ps}
									<tr class="border-b border-[var(--border)]/60 transition-[var(--transition)] hover:bg-[var(--brand-muted)]/30">
										<td class="py-3">{ps.staff?.full_name ?? '—'}</td>
										<td class="py-3">
											<input
												type="text"
												value={ps.role ?? ''}
												onchange={(e) => updateTeamMember(ps.id, { role: e.currentTarget.value })}
												onblur={(e) => updateTeamMember(ps.id, { role: e.currentTarget.value })}
												class="w-32 rounded-lg border border-[var(--border)] bg-white px-2 py-1 text-[var(--text-primary)]"
												placeholder="Role"
											/>
										</td>
										<td class="py-3">
											<input
												type="number"
												step="0.01"
												value={ps.hourly_rate ?? ''}
												onchange={(e) => {
													const v = e.currentTarget.value;
													updateTeamMember(ps.id, { hourly_rate: v ? Number(v) : undefined });
												}}
												onblur={(e) => {
													const v = e.currentTarget.value;
													updateTeamMember(ps.id, { hourly_rate: v ? Number(v) : undefined });
												}}
												class="w-24 rounded-lg border border-[var(--border)] bg-white px-2 py-1 text-[var(--text-primary)]"
												placeholder="Rate"
											/>
										</td>
										<td class="py-3">
											<button
												type="button"
												onclick={() => (removeStaffId = ps.id)}
												class="text-red-600 hover:underline"
											>
												Remove
											</button>
										</td>
									</tr>
								{/each}
							</tbody>
						</table>
					</div>
				{/if}
			{:else if tab === 'tasks'}
				<div class="flex flex-wrap items-center justify-between gap-4">
					<h2 class="text-lg font-semibold text-[var(--text-primary)]">Tasks</h2>
					<button
						type="button"
						onclick={openNewTask}
						class="rounded-xl px-4 py-2 text-sm font-semibold text-white shadow-[var(--shadow)] transition-[var(--transition)] hover:opacity-95"
						style="background: linear-gradient(135deg, var(--brand) 0%, var(--brand-light) 100%);"
					>
						New task
					</button>
				</div>
				<div class="mt-4 flex flex-wrap gap-2">
					<a
						href="?tab=tasks"
						class="rounded-lg px-3 py-1.5 text-sm {!taskFilterStatus
							? 'bg-[var(--brand)] text-white'
							: 'bg-[var(--brand-muted)] text-[var(--text-primary)] hover:bg-[var(--brand-muted)]'}"
					>All</a>
					{#each ['todo', 'in_progress', 'review', 'done'] as s}
						<a
							href="?tab=tasks&task_status={s}"
							class="rounded-lg px-3 py-1.5 text-sm {taskFilterStatus === s
								? 'bg-[var(--brand)] text-white'
								: 'bg-[var(--brand-muted)] text-[var(--text-primary)] hover:bg-[var(--brand-muted)]'}"
						>{s.replace('_', ' ')}</a>
					{/each}
					<select
						class="rounded-lg border border-[var(--border)] bg-white px-3 py-1.5 text-sm text-[var(--text-primary)]"
						onchange={(e) => {
							const v = e.currentTarget.value;
							const params = new URLSearchParams($page.url.searchParams);
							params.set('tab', 'tasks');
							if (v) params.set('task_assigned', v);
							else params.delete('task_assigned');
							goto('?' + params.toString());
						}}
					>
						<option value="">All assignees</option>
						{#each projectStaff as ps}
							<option value={ps.staff_id} selected={taskFilterAssigned === ps.staff_id}>{ps.staff?.full_name ?? ps.staff_id}</option>
						{/each}
					</select>
				</div>
				{#if overdueTasks.length > 0}
					<p class="mt-2 text-sm text-amber-600">{overdueTasks.length} overdue task(s)</p>
				{/if}
				<div class="mt-2 flex flex-wrap gap-2 text-sm text-[var(--text-muted)]">
					<span>Todo: {taskStatusCounts.todo}</span>
					<span>In progress: {taskStatusCounts.in_progress}</span>
					<span>Review: {taskStatusCounts.review}</span>
					<span>Done: {taskStatusCounts.done}</span>
				</div>
				{#if tasks.length === 0}
					<EmptyState
						title="No tasks"
						description="Create tasks and assign them to team members."
						icon="inbox"
					/>
				{:else}
					<div class="mt-4 overflow-x-auto rounded-xl" style="-webkit-overflow-scrolling: touch;">
						<table class="w-full min-w-[600px] text-left text-sm">
							<thead>
								<tr class="border-b border-[var(--border)]">
									<th class="pb-2 font-semibold text-[var(--text-primary)]">Task</th>
									<th class="pb-2 font-semibold text-[var(--text-primary)]">Status</th>
									<th class="pb-2 font-semibold text-[var(--text-primary)]">Assignee</th>
									<th class="pb-2 font-semibold text-[var(--text-primary)]">Due</th>
									<th class="pb-2 font-semibold text-[var(--text-primary)]">Actions</th>
								</tr>
							</thead>
							<tbody>
								{#each tasks as t}
									{@const isOverdue = t.due_date && new Date(t.due_date) < new Date() && t.status !== 'done'}
									<tr
										class="border-b border-[var(--border)]/60 transition-[var(--transition)] hover:bg-[var(--brand-muted)]/30 {isOverdue
											? 'bg-amber-50'
											: ''}"
									>
										<td class="py-3">
											<span class="font-medium text-[var(--text-primary)]">{t.title}</span>
											{#if t.description}
												<p class="text-xs text-[var(--text-muted)]">{t.description}</p>
											{/if}
										</td>
										<td class="py-3">
											<select
												class="rounded-lg border border-[var(--border)] bg-white px-2 py-1 text-sm text-[var(--text-primary)]"
												value={t.status ?? 'todo'}
												onchange={(e) => setTaskStatus(t.id, (e.currentTarget.value as TaskStatus))}
											>
												<option value="todo">Todo</option>
												<option value="in_progress">In progress</option>
												<option value="review">Review</option>
												<option value="done">Done</option>
											</select>
										</td>
										<td class="py-3 text-[var(--text-secondary)]">{t.assignee?.full_name ?? '—'}</td>
										<td class="py-3 text-[var(--text-secondary)]">
											{t.due_date ? new Date(t.due_date).toLocaleDateString() : '—'}
											{#if isOverdue}
												<span class="text-amber-600">(overdue)</span>
											{/if}
										</td>
										<td class="py-3">
											<button
												type="button"
												onclick={() => openEditTask(t)}
												class="text-[var(--brand)] hover:underline"
											>Edit</button>
											<button
												type="button"
												onclick={() => (deleteTaskId = t.id)}
												class="ml-2 text-red-600 hover:underline"
											>Delete</button>
										</td>
									</tr>
								{/each}
							</tbody>
						</table>
					</div>
				{/if}
			{:else if tab === 'expenses'}
				<div class="flex flex-wrap items-center justify-between gap-4">
					<h2 class="text-lg font-semibold text-[var(--text-primary)]">Expenses · Total: {formatCurrency(totalExpenses)}</h2>
					<button
						type="button"
						onclick={() => (expenseModalOpen = true)}
						class="rounded-xl px-4 py-2 text-sm font-semibold text-white shadow-[var(--shadow)] transition-[var(--transition)] hover:opacity-95"
						style="background: linear-gradient(135deg, var(--brand) 0%, var(--brand-light) 100%);"
					>
						Add expense
					</button>
				</div>
				{#if expenseCategories.length > 0}
					<div class="mt-4 flex flex-wrap gap-2">
						<a
							href="?tab=expenses"
							class="rounded-lg px-3 py-1.5 text-sm {!expenseFilterCategory
								? 'bg-[var(--brand)] text-white'
								: 'bg-[var(--brand-muted)] text-[var(--text-primary)]'}"
						>All</a>
						{#each expenseCategories as cat}
							<a
								href="?tab=expenses&expense_category={encodeURIComponent(cat)}"
								class="rounded-lg px-3 py-1.5 text-sm {expenseFilterCategory === cat
									? 'bg-[var(--brand)] text-white'
									: 'bg-[var(--brand-muted)] text-[var(--text-primary)]'}"
							>{cat}</a>
						{/each}
					</div>
				{/if}
				{#if expenses.length === 0}
					<EmptyState
						title="No expenses"
						description="Add expenses and optionally attach receipts."
						icon="payment"
					/>
				{:else}
					<div class="mt-4 overflow-x-auto rounded-xl" style="-webkit-overflow-scrolling: touch;">
						<table class="w-full min-w-[500px] text-left text-sm">
							<thead>
								<tr class="border-b border-[var(--border)]">
									<th class="pb-2 font-semibold text-[var(--text-primary)]">Amount</th>
									<th class="pb-2 font-semibold text-[var(--text-primary)]">Category</th>
									<th class="pb-2 font-semibold text-[var(--text-primary)]">Description</th>
									<th class="pb-2 font-semibold text-[var(--text-primary)]">Receipt</th>
									<th class="pb-2 font-semibold text-[var(--text-primary)]">Actions</th>
								</tr>
							</thead>
							<tbody>
								{#each expenses as ex}
									<tr class="border-b border-[var(--border)]/60 transition-[var(--transition)] hover:bg-[var(--brand-muted)]/30">
										<td class="py-3 font-medium text-[var(--text-primary)]">{formatCurrency(Number(ex.amount))}</td>
										<td class="py-3 text-[var(--text-secondary)]">{ex.category ?? '—'}</td>
										<td class="py-3 text-[var(--text-secondary)]">{ex.description ?? '—'}</td>
										<td class="py-3">
											{#if ex.receipt_url}
												<a
													href={ex.receipt_url}
													target="_blank"
													rel="noopener noreferrer"
													class="text-[var(--brand)] hover:underline"
												>Preview</a>
											{:else}
												—
											{/if}
										</td>
										<td class="py-3">
											<button
												type="button"
												onclick={() => (deleteExpenseId = ex.id)}
												class="text-red-600 hover:underline"
											>Delete</button>
										</td>
									</tr>
								{/each}
							</tbody>
						</table>
					</div>
				{/if}
			{:else if tab === 'calls'}
				<div class="flex flex-wrap items-center justify-between gap-4">
					<h2 class="text-lg font-semibold text-[var(--text-primary)]">Scheduled calls</h2>
					<button
						type="button"
						onclick={() => (callModalOpen = true)}
						class="rounded-xl px-4 py-2 text-sm font-semibold text-white shadow-[var(--shadow)] transition-[var(--transition)] hover:opacity-95"
						style="background: linear-gradient(135deg, var(--brand) 0%, var(--brand-light) 100%);"
					>
						Schedule call
					</button>
				</div>
				{#if calls.length === 0}
					<EmptyState
						title="No scheduled calls"
						description="Schedule client calls and send WhatsApp reminders."
						icon="inbox"
					/>
				{:else}
					<div class="mt-4 space-y-3">
						{#each calls as c}
							<div
								class="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[var(--border)] bg-white p-4 shadow-[var(--shadow-sm)] transition-[var(--transition)] hover:shadow-[var(--shadow)]"
							>
								<div>
									<p class="font-medium text-[var(--text-primary)]">
										{c.call_date ? new Date(c.call_date + 'T00:00:00').toLocaleDateString() : '—'}
										{c.call_time ? ' at ' + (c.call_time.slice(0, 5)) : ''}
										{#if c.duration_minutes}({c.duration_minutes} min){/if}
									</p>
									{#if c.agenda}
										<p class="mt-1 text-sm text-[var(--text-secondary)]">{c.agenda}</p>
									{/if}
									{#if c.meeting_link}
										<a
											href={c.meeting_link}
											target="_blank"
											rel="noopener noreferrer"
											class="mt-1 inline-block text-sm text-[var(--brand)] hover:underline"
										>{c.meeting_link}</a>
									{/if}
								</div>
								{#if c.client_phone}
									<a
										href={getWhatsAppUrl(c)}
										target="_blank"
										rel="noopener noreferrer"
										class="inline-flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[#25D366] px-4 py-2 text-sm font-semibold text-white shadow-[var(--shadow-sm)] hover:opacity-95"
									>
										Open in WhatsApp
									</a>
								{:else}
									<span class="text-sm text-[var(--text-muted)]">No client phone</span>
								{/if}
							</div>
						{/each}
					</div>
				{/if}
			{:else if tab === 'financials'}
				{#if !financialSummary}
					<EmptyState
						title="No financial summary"
						description="The project financial summary will appear when invoices and expenses are linked."
						icon="payment"
					/>
				{:else}
					<div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
						<div class="rounded-xl border border-[var(--border)] bg-white p-4 shadow-[var(--shadow-sm)]">
							<p class="text-sm text-[var(--text-muted)]">Total invoiced</p>
							<p class="text-xl font-semibold text-[var(--text-primary)]">
								{formatCurrency(Number(financialSummary.total_invoiced ?? 0))}
							</p>
						</div>
						<div class="rounded-xl border border-[var(--border)] bg-white p-4 shadow-[var(--shadow-sm)]">
							<p class="text-sm text-[var(--text-muted)]">Total received</p>
							<p class="text-xl font-semibold text-[var(--text-primary)]">
								{formatCurrency(Number(financialSummary.total_received ?? 0))}
							</p>
						</div>
						<div class="rounded-xl border border-[var(--border)] bg-white p-4 shadow-[var(--shadow-sm)]">
							<p class="text-sm text-[var(--text-muted)]">Total expenses</p>
							<p class="text-xl font-semibold text-[var(--text-primary)]">
								{formatCurrency(Number(financialSummary.total_expenses ?? 0))}
							</p>
						</div>
						<div class="rounded-xl border border-[var(--border)] bg-white p-4 shadow-[var(--shadow-sm)]">
							<p class="text-sm text-[var(--text-muted)]">Net profit</p>
							<p class="text-xl font-semibold text-[var(--text-primary)]">
								{formatCurrency(Number(financialSummary.net_profit ?? 0))}
							</p>
						</div>
					</div>
					{#if financialSummary.budget != null && Number(financialSummary.budget) > 0}
						{@const budgetVal = Number(financialSummary.budget)}
						{@const spentVal = Number(financialSummary.total_expenses ?? 0)}
						{@const pctVal = Math.min(100, budgetVal > 0 ? (spentVal / budgetVal) * 100 : 0)}
						<div class="mt-6">
							<h3 class="mb-2 text-sm font-semibold text-[var(--text-primary)]">Budget vs spent</h3>
							<div class="h-4 w-full overflow-hidden rounded-full bg-[var(--border)]">
								<div
									class="h-full rounded-full transition-all duration-300"
									style="width: {pctVal}%; background: linear-gradient(90deg, var(--brand) 0%, var(--brand-light) 100%);"
								></div>
							</div>
							<p class="mt-1 text-xs text-[var(--text-muted)]">{pctVal.toFixed(0)}% of budget (expenses)</p>
						</div>
					{/if}
				{/if}
			{/if}
		</div>
	</div>

	<!-- Modals and dialogs -->
	<Modal open={teamModalOpen} title="Assign staff" onclose={() => (teamModalOpen = false)}>
		<form
			onsubmit={(e) => {
				e.preventDefault();
				addTeamMember();
			}}
			class="space-y-4"
		>
			<div>
				<label class="block text-sm font-medium text-[var(--text-primary)]">Staff</label>
				<select
					bind:value={addStaffId}
					class="mt-1 w-full rounded-lg border border-[var(--border)] bg-white px-3 py-2 text-[var(--text-primary)]"
					required
				>
					<option value="">Select...</option>
					{#each availableStaff as s}
						<option value={s.id}>{s.full_name ?? s.email ?? s.id}</option>
					{/each}
				</select>
			</div>
			<div>
				<label class="block text-sm font-medium text-[var(--text-primary)]">Role</label>
				<input
					type="text"
					bind:value={addRole}
					class="mt-1 w-full rounded-lg border border-[var(--border)] bg-white px-3 py-2 text-[var(--text-primary)]"
					placeholder="e.g. Developer"
				/>
			</div>
			<div>
				<label class="block text-sm font-medium text-[var(--text-primary)]">Hourly rate</label>
				<input
					type="number"
					step="0.01"
					bind:value={addHourlyRate}
					class="mt-1 w-full rounded-lg border border-[var(--border)] bg-white px-3 py-2 text-[var(--text-primary)]"
					placeholder="0.00"
				/>
			</div>
			<div class="flex justify-end gap-2">
				<button
					type="button"
					onclick={() => (teamModalOpen = false)}
					class="rounded-xl border border-[var(--border)] px-4 py-2 text-sm font-medium text-[var(--text-primary)]"
				>Cancel</button>
				<button
					type="submit"
					disabled={teamSubmitting}
					class="rounded-xl px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
					style="background: linear-gradient(135deg, var(--brand) 0%, var(--brand-light) 100%);"
				>Assign</button>
			</div>
		</form>
	</Modal>

	<Modal open={taskModalOpen} title={taskEditId ? 'Edit task' : 'New task'} onclose={() => (taskModalOpen = false)}>
		<form
			onsubmit={(e) => {
				e.preventDefault();
				saveTask();
			}}
			class="space-y-4"
		>
			<div>
				<label class="block text-sm font-medium text-[var(--text-primary)]">Title</label>
				<input
					type="text"
					bind:value={taskTitle}
					class="mt-1 w-full rounded-lg border border-[var(--border)] bg-white px-3 py-2 text-[var(--text-primary)]"
					required
				/>
			</div>
			<div>
				<label class="block text-sm font-medium text-[var(--text-primary)]">Description</label>
				<textarea
					bind:value={taskDescription}
					rows="2"
					class="mt-1 w-full rounded-lg border border-[var(--border)] bg-white px-3 py-2 text-[var(--text-primary)]"
				></textarea>
			</div>
			<div>
				<label class="block text-sm font-medium text-[var(--text-primary)]">Status</label>
				<select
					bind:value={taskStatus}
					class="mt-1 w-full rounded-lg border border-[var(--border)] bg-white px-3 py-2 text-[var(--text-primary)]"
				>
					<option value="todo">Todo</option>
					<option value="in_progress">In progress</option>
					<option value="review">Review</option>
					<option value="done">Done</option>
				</select>
			</div>
			<div>
				<label class="block text-sm font-medium text-[var(--text-primary)]">Assign to</label>
				<select
					bind:value={taskAssignedTo}
					class="mt-1 w-full rounded-lg border border-[var(--border)] bg-white px-3 py-2 text-[var(--text-primary)]"
				>
					<option value="">Unassigned</option>
					{#each projectStaff as ps}
						<option value={ps.staff_id}>{ps.staff?.full_name ?? ps.staff_id}</option>
					{/each}
				</select>
			</div>
			<div>
				<label class="block text-sm font-medium text-[var(--text-primary)]">Due date</label>
				<input
					type="date"
					bind:value={taskDueDate}
					class="mt-1 w-full rounded-lg border border-[var(--border)] bg-white px-3 py-2 text-[var(--text-primary)]"
				/>
			</div>
			<div class="flex justify-end gap-2">
				<button
					type="button"
					onclick={() => (taskModalOpen = false)}
					class="rounded-xl border border-[var(--border)] px-4 py-2 text-sm font-medium text-[var(--text-primary)]"
				>Cancel</button>
				<button
					type="submit"
					disabled={taskSubmitting}
					class="rounded-xl px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
					style="background: linear-gradient(135deg, var(--brand) 0%, var(--brand-light) 100%);"
				>Save</button>
			</div>
		</form>
	</Modal>

	<Modal open={expenseModalOpen} title="Add expense" onclose={() => (expenseModalOpen = false)}>
		<form
			onsubmit={(e) => {
				e.preventDefault();
				addExpense();
			}}
			class="space-y-4"
		>
			<div>
				<label class="block text-sm font-medium text-[var(--text-primary)]">Amount</label>
				<input
					type="number"
					step="0.01"
					bind:value={expenseAmount}
					class="mt-1 w-full rounded-lg border border-[var(--border)] bg-white px-3 py-2 text-[var(--text-primary)]"
					required
				/>
			</div>
			<div>
				<label class="block text-sm font-medium text-[var(--text-primary)]">Category</label>
				<input
					type="text"
					bind:value={expenseCategory}
					class="mt-1 w-full rounded-lg border border-[var(--border)] bg-white px-3 py-2 text-[var(--text-primary)]"
					placeholder="e.g. Travel, Software"
				/>
			</div>
			<div>
				<label class="block text-sm font-medium text-[var(--text-primary)]">Description</label>
				<input
					type="text"
					bind:value={expenseDescription}
					class="mt-1 w-full rounded-lg border border-[var(--border)] bg-white px-3 py-2 text-[var(--text-primary)]"
				/>
			</div>
			<div>
				<label class="block text-sm font-medium text-[var(--text-primary)]">Receipt (upload)</label>
				<input
					type="file"
					accept="image/*,.pdf"
					onchange={(e) => (expenseReceiptFile = e.currentTarget.files?.[0] ?? null)}
					class="mt-1 w-full rounded-lg border border-[var(--border)] bg-white px-3 py-2 text-sm text-[var(--text-primary)]"
				/>
			</div>
			<div class="flex justify-end gap-2">
				<button
					type="button"
					onclick={() => (expenseModalOpen = false)}
					class="rounded-xl border border-[var(--border)] px-4 py-2 text-sm font-medium text-[var(--text-primary)]"
				>Cancel</button>
				<button
					type="submit"
					disabled={expenseSubmitting}
					class="rounded-xl px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
					style="background: linear-gradient(135deg, var(--brand) 0%, var(--brand-light) 100%);"
				>Add expense</button>
			</div>
		</form>
	</Modal>

	<Modal open={callModalOpen} title="Schedule call" onclose={() => (callModalOpen = false)}>
		<form
			onsubmit={(e) => {
				e.preventDefault();
				addCall();
			}}
			class="space-y-4"
		>
			<div>
				<label for="call-date" class="block text-sm font-medium text-[var(--text-primary)]">Date</label>
				<input
					id="call-date"
					type="date"
					bind:value={callDate}
					class="mt-1 w-full rounded-lg border border-[var(--border)] bg-white px-3 py-2 text-[var(--text-primary)]"
					required
				/>
			</div>
			<div>
				<label for="call-time" class="block text-sm font-medium text-[var(--text-primary)]">Time</label>
				<input
					id="call-time"
					type="time"
					bind:value={callTime}
					class="mt-1 w-full rounded-lg border border-[var(--border)] bg-white px-3 py-2 text-[var(--text-primary)]"
					required
				/>
			</div>
			<div>
				<label for="call-duration" class="block text-sm font-medium text-[var(--text-primary)]">Duration (minutes)</label>
				<input
					id="call-duration"
					type="number"
					min="1"
					bind:value={callDurationMinutes}
					class="mt-1 w-full rounded-lg border border-[var(--border)] bg-white px-3 py-2 text-[var(--text-primary)]"
				/>
			</div>
			<div>
				<label for="call-scheduled-by" class="block text-sm font-medium text-[var(--text-primary)]">Scheduled by (staff)</label>
				<select
					id="call-scheduled-by"
					bind:value={callScheduledBy}
					class="mt-1 w-full rounded-lg border border-[var(--border)] bg-white px-3 py-2 text-[var(--text-primary)]"
				>
					<option value="">—</option>
					{#each projectStaff as ps}
						<option value={ps.staff_id}>{ps.staff?.full_name ?? ps.staff_id}</option>
					{/each}
				</select>
			</div>
			<div>
				<label for="call-client-phone" class="block text-sm font-medium text-[var(--text-primary)]">Client phone (for WhatsApp)</label>
				<input
					id="call-client-phone"
					type="text"
					bind:value={callClientPhone}
					class="mt-1 w-full rounded-lg border border-[var(--border)] bg-white px-3 py-2 text-[var(--text-primary)]"
					placeholder="e.g. 08012345678 or +2348012345678"
				/>
			</div>
			<div>
				<label for="call-agenda" class="block text-sm font-medium text-[var(--text-primary)]">Agenda</label>
				<textarea
					id="call-agenda"
					bind:value={callAgenda}
					rows="3"
					class="mt-1 w-full rounded-lg border border-[var(--border)] bg-white px-3 py-2 text-[var(--text-primary)]"
					placeholder="Meeting agenda..."
				></textarea>
			</div>
			<div>
				<label for="call-meeting-link" class="block text-sm font-medium text-[var(--text-primary)]">Meeting link</label>
				<input
					id="call-meeting-link"
					type="url"
					bind:value={callMeetingLink}
					class="mt-1 w-full rounded-lg border border-[var(--border)] bg-white px-3 py-2 text-[var(--text-primary)]"
					placeholder="https://..."
				/>
			</div>
			<div class="flex justify-end gap-2">
				<button
					type="button"
					onclick={() => (callModalOpen = false)}
					class="rounded-xl border border-[var(--border)] px-4 py-2 text-sm font-medium text-[var(--text-primary)]"
				>Cancel</button>
				<button
					type="submit"
					disabled={callSubmitting}
					class="rounded-xl px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
					style="background: linear-gradient(135deg, var(--brand) 0%, var(--brand-light) 100%);"
				>Schedule</button>
			</div>
		</form>
	</Modal>

	<ConfirmDialog
		open={removeStaffId !== null}
		title="Remove from project"
		message="This staff member will be removed from the project. Continue?"
		confirmLabel="Remove"
		danger
		onconfirm={() => removeStaffId && removeTeamMember(removeStaffId)}
		oncancel={() => (removeStaffId = null)}
	/>

	<ConfirmDialog
		open={deleteTaskId !== null}
		title="Delete task"
		message="This task will be permanently deleted."
		confirmLabel="Delete"
		danger
		onconfirm={deleteTaskConfirm}
		oncancel={() => (deleteTaskId = null)}
	/>

	<ConfirmDialog
		open={deleteExpenseId !== null}
		title="Delete expense"
		message="This expense and its receipt link will be removed."
		confirmLabel="Delete"
		danger
		onconfirm={deleteExpenseConfirm}
		oncancel={() => (deleteExpenseId = null)}
	/>
{/if}
