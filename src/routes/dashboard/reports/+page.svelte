<script lang="ts">
	let { data } = $props();
	let sales = $derived((data.sales ?? []).filter((s: any) => s.status === 'completed'));
	let branches = $derived(data.branches ?? []);

	let total = $derived(sales.reduce((a: number, s: any) => a + s.total, 0));
	let count = $derived(sales.length);
	let avgTicket = $derived(count > 0 ? total / count : 0);

	let daily = $derived.by(() => {
		const map = new Map<string, number>();
		for (let i = 13; i >= 0; i--) {
			const d = new Date();
			d.setDate(d.getDate() - i);
			map.set(d.toISOString().slice(0, 10), 0);
		}
		for (const s of sales) {
			const day = String(s.sold_at ?? '').slice(0, 10);
			if (map.has(day)) map.set(day, (map.get(day) ?? 0) + s.total);
		}
		const entries = [...map.entries()];
		const max = Math.max(1, ...entries.map(([, v]) => v));
		return { entries, max };
	});

	let methods = $derived.by(() => {
		const totals: Record<string, number> = { cash: 0, card: 0, transfer: 0 };
		for (const s of sales) {
			if (s.payment_method in totals) totals[s.payment_method] += s.total;
		}
		const sum = Object.values(totals).reduce((a, v) => a + v, 0) || 1;
		let acc = 0;
		const colors: Record<string, string> = { cash: '#10b981', card: '#3b82f6', transfer: '#f59e0b' };
		const segs = Object.entries(totals).map(([name, amount]) => {
			const start = (acc / sum) * 360;
			acc += amount;
			const end = (acc / sum) * 360;
			return `${colors[name]} ${start}deg ${end}deg`;
		});
		return { totals, sum, gradient: `conic-gradient(${segs.join(', ')})`, colors };
	});

	let byBranch = $derived.by(() => {
		const totals = new Map<string, number>();
		for (const s of sales) totals.set(s.branch_name, (totals.get(s.branch_name) ?? 0) + s.total);
		const entries = [...totals.entries()].sort((a, b) => b[1] - a[1]);
		const max = Math.max(1, ...entries.map(([, v]) => v));
		return { entries, max };
	});

	function fmt(n: number) {
		return '₦' + Math.round(n).toLocaleString();
	}
</script>

<svelte:head>
	<title>Reports – Dashboard</title>
</svelte:head>

<div class="mx-auto max-w-5xl" data-tour="page-intro">
	<h1 class="text-2xl font-bold text-[var(--text-primary)]">Reports</h1>
	<p class="mt-1 text-sm text-[var(--text-muted)]">Centralised analytics — sales, shops and payment mix (last 60 days).</p>

	<div class="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4" data-tour="kpi-cards">
		<div class="rounded-2xl border border-[var(--border)] bg-white p-5">
			<p class="text-xs font-medium text-[var(--text-muted)]">Total sales</p>
			<p class="mt-1 text-3xl font-bold text-[var(--text-primary)]">{fmt(total)}</p>
		</div>
		<div class="rounded-2xl border border-[var(--border)] bg-white p-5">
			<p class="text-xs font-medium text-[var(--text-muted)]">Transactions</p>
			<p class="mt-1 text-3xl font-bold text-[var(--text-primary)]">{count}</p>
		</div>
		<div class="rounded-2xl border border-[var(--border)] bg-white p-5">
			<p class="text-xs font-medium text-[var(--text-muted)]">Average ticket</p>
			<p class="mt-1 text-3xl font-bold text-[var(--text-primary)]">{fmt(avgTicket)}</p>
		</div>
		<div class="rounded-2xl border border-[var(--border)] bg-white p-5">
			<p class="text-xs font-medium text-[var(--text-muted)]">Shops selling</p>
			<p class="mt-1 text-3xl font-bold text-[var(--text-primary)]">{branches.length}</p>
		</div>
	</div>

	<div class="mt-6 rounded-2xl border border-[var(--border)] bg-white p-6">
		<h3 class="mb-4 text-sm font-semibold text-[var(--text-primary)]">Sales — last 14 days</h3>
		{#if sales.length === 0}
			<p class="py-6 text-center text-sm text-[var(--text-muted)]">No completed sales yet.</p>
		{:else}
			<div class="flex items-end gap-1" style="height: 160px;">
				{#each daily.entries as [date, amount]}
					{@const pct = (amount / daily.max) * 100}
					<div class="group relative flex h-full flex-1 flex-col items-center justify-end">
						<div class="absolute -top-6 z-10 hidden group-hover:block">
							<span class="whitespace-nowrap rounded-lg bg-gray-900 px-2 py-1 text-[10px] text-white">{fmt(amount)}</span>
						</div>
						<div class="w-full rounded-t-md transition-all" style="height: {Math.max(pct, 2)}%; background: var(--brand); opacity: {amount > 0 ? 1 : 0.25};"></div>
						<span class="mt-1.5 hidden text-[9px] text-[var(--text-muted)] sm:block">{date.slice(5)}</span>
					</div>
				{/each}
			</div>
		{/if}
	</div>

	<div class="mt-6 grid gap-6 lg:grid-cols-2">
		<div class="rounded-2xl border border-[var(--border)] bg-white p-6">
			<h3 class="mb-5 text-sm font-semibold text-[var(--text-primary)]">Payment mix</h3>
			{#if sales.length === 0}
				<p class="text-sm text-[var(--text-muted)]">No data yet.</p>
			{:else}
				<div class="flex items-center gap-6">
					<div class="relative shrink-0">
						<div class="h-[120px] w-[120px] rounded-full transition-transform hover:scale-105" style="background: {methods.gradient};"></div>
						<div class="absolute inset-0 flex items-center justify-center">
							<div class="flex h-16 w-16 items-center justify-center rounded-full bg-white">
								<span class="text-sm font-bold text-[var(--text-primary)]">{count}</span>
							</div>
						</div>
					</div>
					<div class="flex-1 space-y-2.5">
						{#each Object.entries(methods.totals) as [name, amount]}
							{@const pct = Math.round((amount / methods.sum) * 100)}
							<div class="flex items-center justify-between">
								<div class="flex items-center gap-2">
									<div class="h-2.5 w-2.5 rounded-full" style="background: {methods.colors[name]};"></div>
									<span class="text-xs font-medium capitalize text-[var(--text-secondary)]">{name}</span>
								</div>
								<div class="flex items-center gap-2">
									<span class="text-xs text-[var(--text-muted)]">{fmt(amount)}</span>
									<span class="text-xs font-semibold text-[var(--text-primary)]">{pct}%</span>
								</div>
							</div>
						{/each}
					</div>
				</div>
			{/if}
		</div>

		<div class="rounded-2xl border border-[var(--border)] bg-white p-6">
			<h3 class="mb-4 text-sm font-semibold text-[var(--text-primary)]">Sales by shop</h3>
			{#each byBranch.entries as [name, amount]}
				{@const pct = (amount / byBranch.max) * 100}
				<div class="mb-3 last:mb-0">
					<div class="mb-1 flex items-center justify-between">
						<span class="text-xs font-medium text-[var(--text-secondary)]">{name}</span>
						<span class="text-xs font-semibold text-[var(--text-primary)]">{fmt(amount)}</span>
					</div>
					<div class="h-2 w-full overflow-hidden rounded-full bg-gray-100">
						<div class="h-full rounded-full transition-all duration-500" style="width: {pct}%; background: var(--brand);"></div>
					</div>
				</div>
			{:else}
				<p class="text-sm text-[var(--text-muted)]">No data yet.</p>
			{/each}
		</div>
	</div>
</div>
