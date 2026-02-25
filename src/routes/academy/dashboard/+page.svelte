<script lang="ts">
	import { formatCurrency } from '$lib/invoice/currency';

	let { data } = $props();
</script>

<svelte:head>
	<title>Dashboard – Sophnex Academy</title>
</svelte:head>

<div class="min-w-0 space-y-6 sm:space-y-8">
	<div class="min-w-0">
		<h1 class="text-xl font-bold tracking-tight text-white sm:text-2xl" style="font-family: var(--academy-font-heading);">Dashboard</h1>
		<p class="mt-1 text-sm text-white/70">Academy overview and analytics</p>
	</div>

	<div class="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-4">
		<div class="academy-card-hover relative overflow-hidden rounded-2xl border border-white/10 p-5" style="background: var(--academy-card);">
			<p class="text-sm font-medium text-white/70">Total Students</p>
			<p class="academy-stat-value mt-1 text-2xl font-bold tabular-nums text-white">{data.totalStudents ?? 0}</p>
		</div>
		<div class="academy-card-hover relative overflow-hidden rounded-2xl border border-white/10 p-5" style="background: var(--academy-card);">
			<p class="text-sm font-medium text-white/70">Active Students</p>
			<p class="academy-stat-value mt-1 text-2xl font-bold tabular-nums text-[var(--academy-aqua)]">{data.activeStudents ?? 0}</p>
		</div>
		<div class="academy-card-hover relative overflow-hidden rounded-2xl border border-white/10 p-5" style="background: var(--academy-card);">
			<p class="text-sm font-medium text-white/70">Total Revenue</p>
			<p class="academy-stat-value mt-1 text-2xl font-bold tabular-nums text-white">{formatCurrency(data.totalRevenue ?? 0)}</p>
		</div>
		<div class="academy-card-hover relative overflow-hidden rounded-2xl border border-white/10 p-5" style="background: var(--academy-card);">
			<p class="text-sm font-medium text-white/70">Recent (7d)</p>
			<p class="academy-stat-value mt-1 text-2xl font-bold tabular-nums text-white">{(data.paymentTrends ?? []).length} payments</p>
		</div>
	</div>

	<div class="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-2">
		<div class="academy-card-hover overflow-hidden rounded-2xl border border-white/10" style="background: var(--academy-card);">
			<div class="border-b border-white/10 px-4 py-3 sm:px-5 sm:py-4">
				<h2 class="text-base font-semibold text-white sm:text-lg" style="font-family: var(--academy-font-heading);">Revenue by Course</h2>
			</div>
			<div class="p-4 sm:p-5">
				{#if (data.revenuePerCourse?.length ?? 0) === 0}
					<p class="rounded-xl bg-white/5 py-8 text-center text-sm text-white/50">No payment data yet. Revenue will appear here as students pay.</p>
				{:else}
					<ul class="space-y-2">
						{#each (data.revenuePerCourse ?? []) as item}
							<li class="flex items-center justify-between rounded-lg bg-white/5 px-3 py-2.5 transition-colors hover:bg-white/10">
								<span class="text-white/90">{item.course_name}</span>
								<span class="font-semibold tabular-nums text-[var(--academy-aqua)]">{formatCurrency(item.total)}</span>
							</li>
						{/each}
					</ul>
				{/if}
			</div>
		</div>
		<div class="academy-card-hover overflow-hidden rounded-2xl border border-white/10" style="background: var(--academy-card);">
			<div class="border-b border-white/10 px-4 py-3 sm:px-5 sm:py-4">
				<h2 class="text-base font-semibold text-white sm:text-lg" style="font-family: var(--academy-font-heading);">Recent Registrations</h2>
			</div>
			<div class="p-4 sm:p-5">
				{#if (data.recentRegistrations?.length ?? 0) === 0}
					<p class="rounded-xl bg-white/5 py-8 text-center text-sm text-white/50">No students yet. Add students or share the registration link.</p>
				{:else}
					<ul class="divide-y divide-white/10">
						{#each (data.recentRegistrations ?? []) as s}
							<li class="flex items-center justify-between py-3 first:pt-0 transition-colors hover:bg-white/5">
								<div>
									<a href="/academy/students/{s.id}" class="font-medium text-white transition-colors hover:text-[var(--academy-steel)]">{s.full_name}</a>
									<p class="text-xs text-white/60">{s.student_id} · {s.email}</p>
								</div>
								<span class="text-xs tabular-nums text-white/50">{(s.registered_at ?? s.created_at) ? new Date(s.registered_at ?? s.created_at ?? '').toLocaleDateString() : ''}</span>
							</li>
						{/each}
					</ul>
				{/if}
				<a href="/academy/students" class="academy-btn-secondary mt-4 inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-sm font-medium text-[var(--academy-coral)]">View all students →</a>
			</div>
		</div>
	</div>
</div>
