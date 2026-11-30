<script lang="ts">
	import { enhance } from '$app/forms';

	let { data, form } = $props();
	let sales = $derived(data.sales ?? []);
	let branches = $derived(data.branches ?? []);
	let busy = $state<string | null>(null);

	function fmt(n: number) {
		return '₦' + Number(n || 0).toLocaleString();
	}
</script>

<svelte:head>
	<title>Sales – Dashboard</title>
</svelte:head>

<div class="mx-auto max-w-5xl" data-tour="page-intro">
	<h1 class="text-2xl font-bold text-[var(--text-primary)]">Sales</h1>
	<p class="mt-1 text-sm text-[var(--text-muted)]">Record sales per shop and keep every order linked to its branch.</p>

	{#if form?.error}
		<div class="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{form.error}</div>
	{/if}
	{#if form?.success}
		<div class="mt-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{form.success}</div>
	{/if}

	<div class="mt-6 grid gap-4 sm:grid-cols-2">
		<div class="rounded-2xl border border-[var(--border)] bg-white p-5">
			<p class="text-xs font-medium text-[var(--text-muted)]">Sales today</p>
			<p class="mt-1 text-3xl font-bold text-[var(--text-primary)]">{fmt(data.todayTotal ?? 0)}</p>
			<p class="mt-0.5 text-xs text-[var(--text-muted)]">{data.todayCount ?? 0} transaction{(data.todayCount ?? 0) === 1 ? '' : 's'}</p>
		</div>
		<div class="rounded-2xl border border-[var(--border)] bg-white p-5">
			<p class="text-xs font-medium text-[var(--text-muted)]">Shops selling</p>
			<p class="mt-1 text-3xl font-bold text-[var(--text-primary)]">{branches.length}</p>
			<p class="mt-0.5 text-xs text-[var(--text-muted)]">branches configured</p>
		</div>
	</div>

	<div class="mt-6 rounded-2xl border border-[var(--border)] bg-white p-6" data-tour="record-form">
		<h2 class="mb-4 text-sm font-semibold text-[var(--text-primary)]">Record sale</h2>
		<form
			method="POST"
			action="?/record"
			use:enhance={() => {
				busy = 'record';
				return async ({ update }) => {
					await update();
					busy = null;
				};
			}}
			class="grid gap-3 sm:grid-cols-2 lg:grid-cols-6"
		>
			<select name="branch_id" disabled={busy === 'record'} class="rounded-xl border border-[var(--border)] bg-white px-3 py-2.5 text-sm disabled:opacity-60 lg:col-span-2">
				<option value="">No specific shop</option>
				{#each branches as b}
					<option value={b.id}>{b.name}</option>
				{/each}
			</select>
			<input name="total" type="number" step="0.01" min="0.01" required placeholder="Amount" disabled={busy === 'record'} class="rounded-xl border border-[var(--border)] bg-white px-3 py-2.5 text-sm disabled:opacity-60" />
			<select name="payment_method" disabled={busy === 'record'} class="rounded-xl border border-[var(--border)] bg-white px-3 py-2.5 text-sm disabled:opacity-60">
				<option value="cash">Cash</option>
				<option value="card">Card</option>
				<option value="transfer">Transfer</option>
			</select>
			<input name="cashier_name" placeholder="Cashier (optional)" disabled={busy === 'record'} class="rounded-xl border border-[var(--border)] bg-white px-3 py-2.5 text-sm disabled:opacity-60" />
			<button type="submit" disabled={busy === 'record'} class="rounded-xl bg-[var(--brand)] px-4 py-2.5 text-sm font-semibold text-white hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-60">
				{busy === 'record' ? 'Saving…' : 'Record'}
			</button>
		</form>
	</div>

	<div class="mt-6 overflow-hidden rounded-2xl border border-[var(--border)] bg-white">
		<div class="overflow-x-auto">
			<table class="w-full text-left text-sm">
				<thead>
					<tr class="border-b border-[var(--border)] bg-[var(--surface)]">
						<th class="px-4 py-3 font-medium text-[var(--text-secondary)]">When</th>
						<th class="px-4 py-3 font-medium text-[var(--text-secondary)]">Shop</th>
						<th class="px-4 py-3 font-medium text-[var(--text-secondary)]">Cashier</th>
						<th class="px-4 py-3 font-medium text-[var(--text-secondary)]">Method</th>
						<th class="px-4 py-3 font-medium text-[var(--text-secondary)]">Status</th>
						<th class="px-4 py-3 text-right font-medium text-[var(--text-secondary)]">Amount</th>
						<th class="px-4 py-3 font-medium text-[var(--text-secondary)]"></th>
					</tr>
				</thead>
				<tbody>
					{#each sales as s}
						{@const busyKey = `void-${s.id}`}
						<tr class="border-b border-[var(--border)] last:border-0">
							<td class="px-4 py-3 text-xs text-[var(--text-muted)]">{s.sold_at ? new Date(s.sold_at).toLocaleString() : '—'}</td>
							<td class="px-4 py-3 font-medium text-[var(--text-primary)]">{s.branch_name}</td>
							<td class="px-4 py-3 text-[var(--text-secondary)]">{s.cashier_name ?? '—'}</td>
							<td class="px-4 py-3 capitalize text-[var(--text-secondary)]">{s.payment_method}</td>
							<td class="px-4 py-3"><span class="rounded-full px-2 py-0.5 text-xs font-medium {s.status === 'completed' ? 'bg-emerald-100 text-emerald-700' : s.status === 'pending' ? 'bg-amber-100 text-amber-700' : 'bg-slate-200 text-slate-600'}">{s.status}</span></td>
							<td class="px-4 py-3 text-right font-semibold text-[var(--text-primary)]">{fmt(s.total)}</td>
							<td class="px-4 py-3 text-right">
								<form
									method="POST"
									action="?/void"
									use:enhance={() => {
										busy = busyKey;
										return async ({ update }) => {
											await update();
											busy = null;
										};
									}}
									onsubmit={(e) => {
										if (!confirm('Void this sale?')) e.preventDefault();
									}}
								>
									<input type="hidden" name="id" value={s.id} />
									<button type="submit" disabled={busy === busyKey} class="rounded-lg border border-red-200 px-2.5 py-1 text-xs font-medium text-red-600 hover:bg-red-50 disabled:opacity-60">
										{busy === busyKey ? 'Voiding…' : 'Void'}
									</button>
								</form>
							</td>
						</tr>
					{:else}
						<tr><td colspan="7" class="px-4 py-8 text-center text-sm text-[var(--text-muted)]">No sales recorded yet.</td></tr>
					{/each}
				</tbody>
			</table>
		</div>
	</div>
</div>
