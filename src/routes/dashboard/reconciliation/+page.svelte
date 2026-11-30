<script lang="ts">
	import { enhance } from '$app/forms';
	import { goto } from '$app/navigation';
	import { page } from '$app/stores';

	let { data, form } = $props();
	let branches = $derived(data.branches ?? []);
	let closures = $derived((data.closures ?? []) as any[]);
	let summary = $derived(data.summary);
	let closure = $derived(data.closure as any | null);
	let closing = $state(false);

	function fmt(n: number) {
		return '₦' + Number(n || 0).toLocaleString();
	}
	function variance() {
		if (!closure) return null;
		return Number(closure.counted_cash ?? 0) - Number(closure.expected_cash ?? 0);
	}
	function pick(branch_id: string, date: string) {
		const params = new URLSearchParams($page.url.searchParams);
		params.set('branch', branch_id);
		params.set('date', date);
		goto(`?${params.toString()}`, { keepFocus: true, noScroll: true });
	}
</script>

<svelte:head>
	<title>Reconciliation – Dashboard</title>
</svelte:head>

<div class="mx-auto max-w-5xl" data-tour="page-intro">
	<h1 class="text-2xl font-bold text-[var(--text-primary)]">Cash Reconciliation</h1>
	<p class="mt-1 text-sm text-[var(--text-muted)]">Match cash activity per shop per day, then close the day.</p>

	{#if form?.error}
		<div class="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{form.error}</div>
	{/if}
	{#if form?.success}
		<div class="mt-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{form.success}</div>
	{/if}

	<div class="mt-6 rounded-2xl border border-[var(--border)] bg-white p-6" data-tour="reconcile-panel">
		<div class="flex flex-wrap gap-3">
			<label class="flex flex-col gap-1 text-xs font-medium text-[var(--text-secondary)]">
				Shop
				<select
					value={data.filters.branch_id}
					onchange={(e) => pick(e.currentTarget.value, data.filters.date)}
					class="rounded-xl border border-[var(--border)] bg-white px-3 py-2 text-sm"
				>
					{#each branches as b}
						<option value={b.id}>{b.name}</option>
					{/each}
				</select>
			</label>
			<label class="flex flex-col gap-1 text-xs font-medium text-[var(--text-secondary)]">
				Business date
				<input
					type="date"
					value={data.filters.date}
					onchange={(e) => pick(data.filters.branch_id, e.currentTarget.value)}
					class="rounded-xl border border-[var(--border)] bg-white px-3 py-2 text-sm"
				/>
			</label>
		</div>

		{#if summary}
			<div class="mt-5 grid gap-4 sm:grid-cols-4">
				<div class="rounded-xl bg-[var(--surface)] p-4">
					<p class="text-xs text-[var(--text-muted)]">Expected cash</p>
					<p class="mt-1 text-xl font-bold text-[var(--text-primary)]">{fmt(summary.cash)}</p>
					<p class="text-xs text-[var(--text-muted)]">{summary.count} completed sale{summary.count === 1 ? '' : 's'}</p>
				</div>
				<div class="rounded-xl bg-[var(--surface)] p-4">
					<p class="text-xs text-[var(--text-muted)]">Card</p>
					<p class="mt-1 text-xl font-bold text-[var(--text-primary)]">{fmt(summary.card)}</p>
				</div>
				<div class="rounded-xl bg-[var(--surface)] p-4">
					<p class="text-xs text-[var(--text-muted)]">Transfer</p>
					<p class="mt-1 text-xl font-bold text-[var(--text-primary)]">{fmt(summary.transfer)}</p>
				</div>
				<div class="rounded-xl bg-[var(--surface)] p-4">
					<p class="text-xs text-[var(--text-muted)]">Variance</p>
					{#if closure}
						{@const v = variance() ?? 0}
						<p class="mt-1 text-xl font-bold {v === 0 ? 'text-emerald-600' : v > 0 ? 'text-sky-600' : 'text-red-600'}">{v > 0 ? '+' : ''}{fmt(v)}</p>
					{:else}
						<p class="mt-1 text-xl font-bold text-[var(--text-muted)]">—</p>
					{/if}
				</div>
			</div>

			<form
				method="POST"
				action="?/close"
				use:enhance={() => {
					closing = true;
					return async ({ update }) => {
						await update();
						closing = false;
					};
				}}
				class="mt-5 grid gap-3 sm:grid-cols-3"
			>
				<input type="hidden" name="branch_id" value={data.filters.branch_id} />
				<input type="hidden" name="business_date" value={data.filters.date} />
				<div>
					<label for="counted_cash" class="mb-1 block text-xs font-medium text-[var(--text-secondary)]">Counted cash</label>
					<input id="counted_cash" name="counted_cash" type="number" step="0.01" min="0" required value={closure?.counted_cash ?? ''} disabled={closing} placeholder="0.00" class="w-full rounded-xl border border-[var(--border)] bg-white px-3 py-2 text-sm disabled:opacity-60" />
				</div>
				<div>
					<label for="note" class="mb-1 block text-xs font-medium text-[var(--text-secondary)]">Note (optional)</label>
					<input id="note" name="note" type="text" value={closure?.note ?? ''} disabled={closing} placeholder="e.g. shortage explained" class="w-full rounded-xl border border-[var(--border)] bg-white px-3 py-2 text-sm disabled:opacity-60" />
				</div>
				<div class="flex items-end">
					<button type="submit" disabled={closing} class="w-full rounded-xl bg-[var(--brand)] px-4 py-2 text-sm font-semibold text-white hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-60">
						{closing ? 'Closing…' : closure ? 'Update close' : 'Close day'}
					</button>
				</div>
			</form>
		{:else}
			<p class="mt-5 rounded-xl bg-[var(--surface)] px-4 py-6 text-center text-sm text-[var(--text-muted)]">Add a branch first, then pick a shop and date to reconcile.</p>
		{/if}
	</div>

	<div class="mt-6 overflow-hidden rounded-2xl border border-[var(--border)] bg-white">
		<div class="overflow-x-auto">
			<table class="w-full text-left text-sm">
				<thead>
					<tr class="border-b border-[var(--border)] bg-[var(--surface)]">
						<th class="px-4 py-3 font-medium text-[var(--text-secondary)]">Date</th>
						<th class="px-4 py-3 font-medium text-[var(--text-secondary)]">Expected</th>
						<th class="px-4 py-3 font-medium text-[var(--text-secondary)]">Counted</th>
						<th class="px-4 py-3 font-medium text-[var(--text-secondary)]">Variance</th>
					</tr>
				</thead>
				<tbody>
					{#each closures as c}
						{@const v = Number(c.counted_cash ?? 0) - Number(c.expected_cash ?? 0)}
						<tr class="border-b border-[var(--border)] last:border-0">
							<td class="px-4 py-3 text-[var(--text-secondary)]">{String(c.business_date).slice(0, 10)}</td>
							<td class="px-4 py-3 text-[var(--text-secondary)]">{fmt(c.expected_cash)}</td>
							<td class="px-4 py-3 font-semibold text-[var(--text-primary)]">{fmt(c.counted_cash)}</td>
							<td class="px-4 py-3 font-semibold {v === 0 ? 'text-emerald-600' : v > 0 ? 'text-sky-600' : 'text-red-600'}">{v > 0 ? '+' : ''}{fmt(v)}</td>
						</tr>
					{:else}
						<tr><td colspan="4" class="px-4 py-8 text-center text-sm text-[var(--text-muted)]">No closures yet.</td></tr>
					{/each}
				</tbody>
			</table>
		</div>
	</div>
</div>
