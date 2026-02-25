<script lang="ts">
	import { formatCurrency } from '$lib/invoice/currency';
	import type { AcademyStudent, AcademyEnrollment, AcademyPayment } from '$lib/academy/types';

	let { data } = $props();
	const student = $derived(data.student as AcademyStudent);
	const enrollments = $derived((data.enrollments ?? []) as (AcademyEnrollment & { academy_courses?: { name: string } | null })[]);
	const payments = $derived((data.payments ?? []) as AcademyPayment[]);
</script>

<svelte:head>
	<title>{student?.full_name} – Sophnex Academy</title>
</svelte:head>

<div class="min-w-0 space-y-6">
	<div class="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
		<div>
			<h1 class="text-xl font-bold tracking-tight text-white sm:text-2xl" style="font-family: var(--academy-font-heading);">{student?.full_name}</h1>
			<p class="mt-1 font-mono text-sm text-white/70">{student?.student_id}</p>
		</div>
		<span class="rounded-full px-3 py-1 text-sm font-medium {student?.status === 'active' ? 'bg-[var(--academy-aqua)]/20 text-[var(--academy-aqua)]' : student?.status === 'graduated' ? 'bg-white/20 text-white/80' : 'bg-[var(--academy-coral)]/20 text-[var(--academy-coral)]'}">{student?.status}</span>
	</div>

	<div class="grid gap-6 lg:grid-cols-3">
		<div class="lg:col-span-2 space-y-6">
			<div class="rounded-2xl border border-white/10 overflow-hidden" style="background: var(--academy-card);">
				<div class="border-b border-white/10 px-4 py-3 sm:px-5">
					<h2 class="text-base font-semibold text-white" style="font-family: var(--academy-font-heading);">Profile</h2>
				</div>
				<div class="p-4 sm:p-5 flex flex-wrap gap-6">
					{#if data.profileImageUrl}
						<img src={data.profileImageUrl} alt="Profile" class="h-24 w-24 rounded-xl object-cover border border-white/20" />
					{/if}
					<div class="grid gap-2 text-sm">
						<p><span class="text-white/60">Email</span> <span class="text-white">{student?.email}</span></p>
						{#if student?.phone}<p><span class="text-white/60">Phone</span> <span class="text-white">{student.phone}</span></p>{/if}
						<p><span class="text-white/60">Registered</span> <span class="text-white">{student?.created_at ? new Date(student.created_at).toLocaleDateString() : '—'}</span></p>
					</div>
				</div>
			</div>

			<div class="rounded-2xl border border-white/10 overflow-hidden" style="background: var(--academy-card);">
				<div class="border-b border-white/10 px-4 py-3 sm:px-5">
					<h2 class="text-base font-semibold text-white" style="font-family: var(--academy-font-heading);">Enrollments</h2>
				</div>
				<div class="p-4 sm:p-5">
					{#if enrollments.length === 0}
						<p class="text-sm text-white/60">No enrollments yet.</p>
					{:else}
						<ul class="space-y-3">
							{#each enrollments as enr}
								<li class="flex flex-wrap items-center justify-between rounded-lg bg-white/5 px-3 py-2">
									<span class="text-white font-medium">{(enr.academy_courses ?? {}).name ?? 'Course'}</span>
									<span class="text-xs text-white/60">{enr.start_date ? new Date(enr.start_date).toLocaleDateString() : '—'} – {enr.end_date ? new Date(enr.end_date).toLocaleDateString() : '—'}</span>
									<span class="rounded-full px-2 py-0.5 text-xs {enr.enrollment_status === 'active' ? 'bg-[var(--academy-aqua)]/20 text-[var(--academy-aqua)]' : 'bg-white/10 text-white/70'}">{enr.enrollment_status}</span>
									<span class="rounded-full px-2 py-0.5 text-xs {enr.payment_status === 'paid' ? 'bg-[var(--academy-aqua)]/20 text-[var(--academy-aqua)]' : 'bg-white/10 text-white/70'}">{enr.payment_status}</span>
								</li>
							{/each}
						</ul>
					{/if}
				</div>
			</div>

			<div class="rounded-2xl border border-white/10 overflow-hidden" style="background: var(--academy-card);">
				<div class="border-b border-white/10 px-4 py-3 sm:px-5">
					<h2 class="text-base font-semibold text-white" style="font-family: var(--academy-font-heading);">Payment History</h2>
				</div>
				<div class="p-4 sm:p-5">
					{#if payments.length === 0}
						<p class="text-sm text-white/60">No payments yet.</p>
					{:else}
						<ul class="space-y-2">
							{#each payments as pay}
								<li class="flex items-center justify-between text-sm">
									<span class="text-white/80">{formatCurrency(pay.amount)} · {pay.source}</span>
									<span class="text-white/50">{pay.created_at ? new Date(pay.created_at).toLocaleString() : ''}</span>
								</li>
							{/each}
						</ul>
					{/if}
				</div>
			</div>
		</div>

		<div class="space-y-6">
			<div class="rounded-2xl border border-white/10 overflow-hidden p-4" style="background: var(--academy-card);">
				<p class="text-sm font-medium text-white/80 mb-3">QR Code</p>
				{#if data.qrDataUrl}
					<img src={data.qrDataUrl} alt="Student QR" class="rounded-xl border border-white/20 bg-white" width="200" height="200" />
				{/if}
			</div>

			<div class="rounded-2xl border-2 border-[var(--academy-steel)] overflow-hidden" style="background: linear-gradient(135deg, rgba(52,105,178,0.2) 0%, rgba(82,84,163,0.25) 100%);">
				<div class="p-4 border-b border-white/20 flex items-center gap-3">
					{#if data.profileImageUrl}
						<img src={data.profileImageUrl} alt="" class="h-12 w-12 rounded-lg object-cover border border-white/30" />
					{:else}
						<div class="h-12 w-12 rounded-lg bg-white/20 flex items-center justify-center text-lg font-bold text-white">{(student?.full_name ?? '?').slice(0,1)}</div>
					{/if}
					<div>
						<p class="font-semibold text-white text-sm" style="font-family: var(--academy-font-heading);">Sophnex Academy</p>
						<p class="text-xs text-white/70">Student ID Card</p>
					</div>
				</div>
				<div class="p-4 space-y-1">
					<p class="text-lg font-bold text-white" style="font-family: var(--academy-font-heading);">{student?.full_name}</p>
					<p class="font-mono text-sm text-[var(--academy-aqua)]">{student?.student_id}</p>
					<p class="text-xs text-white/70">{student?.email}</p>
				</div>
				<div class="p-2 bg-[var(--academy-navy)]/50 flex justify-center">
					{#if data.qrDataUrl}
						<img src={data.qrDataUrl} alt="" class="h-16 w-16 rounded border border-white/20 bg-white" width="64" height="64" />
					{/if}
				</div>
			</div>
		</div>
	</div>
</div>
