<script lang="ts">
	import { enhance } from '$app/forms';
	import { invalidateAll } from '$app/navigation';
	import { page } from '$app/stores';

	let { data, form } = $props();
	let checkinCode = $state('');
	let checkinLoading = $state(false);
	let reminderLoading = $state(false);
	let copied = $state(false);
	let activeTab = $state<'overview' | 'metrics' | 'registrations' | 'checkin'>('overview');

	// Modal state
	let showModal = $state(false);
	let selectedReg = $state<any>(null);
	let modalLoading = $state(false);
	let modalFeedback = $state<{ type: 'success' | 'error'; message: string } | null>(null);
	type DiscountSummaryRow = {
		id: string;
		code: string;
		active: boolean;
		discount_type: string;
		discount_value: number;
		max_uses: number | null;
		applied_count: number;
		reserved_count: number;
		remaining_uses: number | null;
	};
	let discountFilter = $state<'all' | 'active' | 'inactive'>('all');
	let discountSort = $state<'usage_desc' | 'usage_asc' | 'code_asc'>('usage_desc');

	let event = $derived(data.event);
	let registrations = $derived(data.registrations ?? []);
	let checkins = $derived(data.checkins ?? []);
	let publicUrl = $derived(data.publicUrl);
	let discountSummary = $derived((data.discountSummary ?? []) as DiscountSummaryRow[]);
	let topDiscountCode = $derived(
		discountSummary.length > 0
			? [...discountSummary].sort((a, b) => (b.applied_count - a.applied_count) || (b.reserved_count - a.reserved_count))[0]
			: null
	);

	// Metrics computed data
	// Pie chart color palette
	const PIE_COLORS = ['#10b981', '#3b82f6', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#06b6d4', '#84cc16'];

	let metricsData = $derived.by(() => {
		const regs = registrations as any[];
		const chks = checkins as any[];
		const now = new Date();

		// Registrations by day (last 14 days)
		const dailyRegs: Record<string, number> = {};
		for (let i = 13; i >= 0; i--) {
			const d = new Date(now);
			d.setDate(d.getDate() - i);
			const key = d.toISOString().slice(0, 10);
			dailyRegs[key] = 0;
		}
		regs.forEach((r: any) => {
			const day = (r.created_at ?? '').slice(0, 10);
			if (day in dailyRegs) dailyRegs[day]++;
		});
		const dailyRegEntries = Object.entries(dailyRegs);
		const maxDailyRegs = Math.max(1, ...dailyRegEntries.map(([, v]) => v));

		// Registrations by status
		const statusCounts: Record<string, number> = { confirmed: 0, waitlisted: 0, cancelled: 0, pending: 0 };
		regs.forEach((r: any) => {
			const s = r.status ?? 'pending';
			statusCounts[s] = (statusCounts[s] || 0) + 1;
		});

		// Status pie chart conic gradient
		const statusColors: Record<string, string> = { confirmed: '#10b981', cancelled: '#ef4444', waitlisted: '#f59e0b', pending: '#94a3b8' };
		const statusEntries = Object.entries(statusCounts).filter(([, v]) => v > 0);
		const totalForStatus = statusEntries.reduce((sum, [, v]) => sum + v, 0);
		let statusGradient = '';
		if (totalForStatus > 0) {
			let cumulative = 0;
			const segments = statusEntries.map(([status, count]) => {
				const start = (cumulative / totalForStatus) * 360;
				cumulative += count;
				const end = (cumulative / totalForStatus) * 360;
				return `${statusColors[status] || '#94a3b8'} ${start}deg ${end}deg`;
			});
			statusGradient = `conic-gradient(${segments.join(', ')})`;
		}

		// Revenue by ticket type
		const revenueByTicket: Record<string, number> = {};
		regs.forEach((r: any) => {
			const tt = r.event_ticket_types;
			const name = Array.isArray(tt) ? (tt[0]?.name ?? 'Unknown') : (tt?.name ?? 'Unknown');
			const amt = Number(r.payment_amount ?? r.final_amount ?? 0);
			revenueByTicket[name] = (revenueByTicket[name] || 0) + amt;
		});
		const revenueEntries = Object.entries(revenueByTicket).sort((a, b) => b[1] - a[1]);
		const maxRevenue = Math.max(1, ...revenueEntries.map(([, v]) => v));
		const totalRevenueCalc = revenueEntries.reduce((sum, [, v]) => sum + v, 0);

		// Revenue pie chart conic gradient
		let revenueGradient = '';
		if (totalRevenueCalc > 0) {
			let cumulative = 0;
			const segments = revenueEntries.map(([, amount]) => {
				const start = (cumulative / totalRevenueCalc) * 360;
				cumulative += amount;
				const end = (cumulative / totalRevenueCalc) * 360;
				return `${event.theme_colour}${Math.round((1 - (cumulative / totalRevenueCalc) * 0.4) * 255).toString(16).padStart(2, '0')} ${start}deg ${end}deg`;
			});
			revenueGradient = `conic-gradient(${segments.join(', ')})`;
		}

		// Check-in rate by ticket type
		const checkinByTicket: Record<string, { total: number; checkedIn: number }> = {};
		regs.forEach((r: any) => {
			const tt = r.event_ticket_types;
			const name = Array.isArray(tt) ? (tt[0]?.name ?? 'Unknown') : (tt?.name ?? 'Unknown');
			if (!checkinByTicket[name]) checkinByTicket[name] = { total: 0, checkedIn: 0 };
			checkinByTicket[name].total++;
		});
		chks.forEach((c: any) => {
			const reg = regs.find((r: any) => r.id === c.registration_id);
			if (reg) {
				const tt = reg.event_ticket_types;
				const name = Array.isArray(tt) ? (tt[0]?.name ?? 'Unknown') : (tt?.name ?? 'Unknown');
				if (checkinByTicket[name]) checkinByTicket[name].checkedIn++;
			}
		});

		// Peak registration hour
		const hourCounts: Record<number, number> = {};
		regs.forEach((r: any) => {
			const h = new Date(r.created_at ?? '').getHours();
			hourCounts[h] = (hourCounts[h] || 0) + 1;
		});
		const peakHour = Object.entries(hourCounts).sort((a, b) => b[1] - a[1])[0];

		const uniqueDays = dailyRegEntries.filter(([, v]) => v > 0).length;
		const avgPerDay = uniqueDays > 0 ? (regs.length / 14).toFixed(1) : '0';

		return {
			dailyRegEntries,
			maxDailyRegs,
			statusCounts,
			statusGradient,
			statusColors,
			statusEntries,
			totalForStatus,
			revenueEntries,
			maxRevenue,
			totalRevenueCalc,
			revenueGradient,
			checkinByTicket,
			peakHour: peakHour ? { hour: Number(peakHour[0]), count: peakHour[1] } : null,
			avgPerDay,
			totalRegs: regs.length,
			totalCheckins: chks.length,
			totalRevenue: data.revenue ?? 0
		};
	});
	let visibleDiscountSummary = $derived(
		[...discountSummary]
			.filter((row) => {
				if (discountFilter === 'active') return row.active;
				if (discountFilter === 'inactive') return !row.active;
				return true;
			})
			.sort((a, b) => {
				if (discountSort === 'code_asc') return a.code.localeCompare(b.code);
				const aLive = a.applied_count + a.reserved_count;
				const bLive = b.applied_count + b.reserved_count;
				if (discountSort === 'usage_asc') return aLive - bLive;
				return bLive - aLive;
			})
	);

	function copyLink() {
		const url = `${$page.url.origin}${publicUrl}`;
		navigator.clipboard.writeText(url);
		copied = true;
		setTimeout(() => copied = false, 2000);
	}

	function formatDate(d: string) {
		return new Date(d + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
	}

	function formatTime(t: string) {
		const [h, m] = t.split(':').map(Number);
		const period = h >= 12 ? 'PM' : 'AM';
		return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${period}`;
	}

	function statusColor(s: string) {
		if (s === 'confirmed') return 'bg-emerald-100 text-emerald-700';
		if (s === 'cancelled') return 'bg-red-100 text-red-700';
		if (s === 'waitlisted') return 'bg-amber-100 text-amber-700';
		return 'bg-slate-100 text-slate-600';
	}

	function eventStatusColor(s: string) {
		if (s === 'published') return 'bg-emerald-100 text-emerald-700';
		if (s === 'draft') return 'bg-amber-100 text-amber-700';
		if (s === 'cancelled') return 'bg-red-100 text-red-700';
		return 'bg-slate-100 text-slate-600';
	}

	function discountLabel(type: string, value: number) {
		return type === 'percentage' ? `${value}% off` : `N${value.toLocaleString()} off`;
	}

	function isAlreadyCheckedIn(regId: string) {
		return checkins.some((c: any) => c.registration_id === regId);
	}

	function openModal(reg: any) {
		selectedReg = reg;
		showModal = true;
		modalFeedback = null;
	}

	function closeModal() {
		showModal = false;
		selectedReg = null;
		modalFeedback = null;
	}

	$effect(() => {
		if (form?.modalSuccess || form?.modalError) {
			modalFeedback = form.modalSuccess
				? { type: 'success', message: form.modalSuccess }
				: { type: 'error', message: String(form.modalError ?? 'Action failed') };
			modalLoading = false;
		}
	});

	function handleKeydown(e: KeyboardEvent) {
		if (e.key === 'Escape') closeModal();
	}
</script>

<svelte:window on:keydown={handleKeydown} />

<svelte:head>
	<title>{event.title} – Events</title>
</svelte:head>

<div class="mx-auto max-w-6xl">
	<div class="mb-6">
		<a href="/dashboard/events" class="inline-flex items-center gap-1.5 text-sm text-[var(--text-muted)] hover:text-[var(--brand)]">
			<svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7" /></svg>
			Back to Events
		</a>
	</div>

	<!-- Header -->
	<div class="mb-6 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
		<div class="flex items-start gap-4">
			{#if event.flyer_url}
				<img src={event.flyer_url} alt={event.title} class="h-16 w-16 rounded-xl object-cover" />
			{:else}
				<div class="flex h-16 w-16 items-center justify-center rounded-xl" style="background: {event.theme_colour}20;">
					<svg class="h-7 w-7" style="color: {event.theme_colour};" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
				</div>
			{/if}
			<div>
				<div class="flex items-center gap-2">
					<h1 class="text-2xl font-bold text-[var(--text-primary)]">{event.title}</h1>
					<span class="rounded-full px-2.5 py-0.5 text-xs font-medium {eventStatusColor(event.status)}">{event.status}</span>
				</div>
				<p class="mt-1 text-sm text-[var(--text-muted)]">{formatDate(event.event_date)} at {formatTime(event.event_time)}{event.venue_name ? ` · ${event.venue_name}` : ''}</p>
			</div>
		</div>
		<div class="flex gap-2">
			<button type="button" onclick={copyLink} class="inline-flex items-center gap-2 rounded-xl border border-[var(--border)] bg-white px-4 py-2.5 text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--surface)]">
				<svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101" /><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10.172 13.828a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" /></svg>
				{copied ? 'Copied!' : 'Copy Link'}
			</button>
			<a href="/dashboard/events/{event.id}/edit" class="inline-flex items-center gap-2 rounded-xl border border-[var(--border)] bg-white px-4 py-2.5 text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--surface)]">
				<svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>
				Edit
			</a>
		</div>
	</div>

	<!-- Tabs -->
	<div class="mb-6 flex gap-1 rounded-xl border border-[var(--border)] bg-white p-1">
		{#each [{ id: 'overview', label: 'Overview' }, { id: 'metrics', label: 'Metrics' }, { id: 'registrations', label: `Registrations (${data.regTotal})` }, { id: 'checkin', label: 'Check-in' }] as tab}
			<button
				type="button"
				onclick={() => activeTab = tab.id as typeof activeTab}
				class="flex-1 rounded-lg px-4 py-2 text-sm font-medium transition-all {activeTab === tab.id ? 'bg-[var(--brand)] text-white shadow-sm' : 'text-[var(--text-secondary)] hover:bg-[var(--surface)]'}"
			>
				{tab.label}
			</button>
		{/each}
	</div>

	{#if form?.checkinSuccess}
		<div class="mb-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-600">Checked in successfully!</div>
	{/if}
	{#if form?.checkinError}
		<div class="mb-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-600">{form.checkinError}</div>
	{/if}
	{#if form?.reminderSuccess}
		<div class="mb-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-600">{form.reminderSuccess}</div>
	{/if}
	{#if form?.reminderError}
		<div class="mb-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-600">{form.reminderError}</div>
	{/if}

	<!-- Overview Tab -->
	{#if activeTab === 'overview'}
		<div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
			<div class="rounded-2xl border border-[var(--border)] bg-white p-5">
				<p class="text-xs font-medium text-[var(--text-muted)]">Registrations</p>
				<p class="mt-1 text-2xl font-bold" style="color: {event.theme_colour};">{data.regTotal}</p>
				<p class="mt-0.5 text-xs text-[var(--text-muted)]">{event.capacity ? `${Math.round((data.regTotal / event.capacity) * 100)}% of capacity` : 'No limit'}</p>
			</div>
			<div class="rounded-2xl border border-[var(--border)] bg-white p-5">
				<p class="text-xs font-medium text-[var(--text-muted)]">Checked In</p>
				<p class="mt-1 text-2xl font-bold text-emerald-600">{data.checkins?.length ?? 0}</p>
				<p class="mt-0.5 text-xs text-[var(--text-muted)]">{data.regTotal > 0 ? `${Math.round(((data.checkins?.length ?? 0) / data.regTotal) * 100)}% attendance` : 'No registrations'}</p>
			</div>
			<div class="rounded-2xl border border-[var(--border)] bg-white p-5">
				<p class="text-xs font-medium text-[var(--text-muted)]">Revenue</p>
				<p class="mt-1 text-2xl font-bold text-[var(--text-primary)]">₦{(data.revenue ?? 0).toLocaleString()}</p>
				<p class="mt-0.5 text-xs text-[var(--text-muted)]">{event.ticket_types?.length ?? 0} ticket type(s)</p>
			</div>
			<div class="rounded-2xl border border-[var(--border)] bg-white p-5">
				<p class="text-xs font-medium text-[var(--text-muted)]">Capacity</p>
				<p class="mt-1 text-2xl font-bold text-[var(--text-primary)]">{event.capacity ?? '∞'}</p>
				<p class="mt-0.5 text-xs text-[var(--text-muted)]">{event.waitlist_enabled ? 'Waitlist enabled' : 'No waitlist'}</p>
			</div>
			<div class="rounded-2xl border border-[var(--border)] bg-white p-5">
				<p class="text-xs font-medium text-[var(--text-muted)]">Top Discount Code</p>
				<p class="mt-1 truncate font-mono text-lg font-bold text-[var(--text-primary)]">{topDiscountCode?.code ?? '—'}</p>
				<p class="mt-0.5 text-xs text-[var(--text-muted)]">{topDiscountCode ? `${topDiscountCode.applied_count} applied` : 'No discount usage yet'}</p>
			</div>
		</div>

		{#if event.description}
			<div class="mt-6 rounded-2xl border border-[var(--border)] bg-white p-6">
				<h3 class="mb-2 text-sm font-semibold text-[var(--text-primary)]">Description</h3>
				<p class="text-sm text-[var(--text-secondary)] whitespace-pre-wrap">{event.description}</p>
			</div>
		{/if}

		<!-- Ticket Breakdown -->
		<div class="mt-6 rounded-2xl border border-[var(--border)] bg-white p-6">
			<h3 class="mb-4 text-sm font-semibold text-[var(--text-primary)]">Ticket Breakdown</h3>
			<div class="space-y-3">
				{#each data.ticketBreakdown ?? [] as tt}
					{@const pct = tt.capacity ? Math.round((tt.sold_count / tt.capacity) * 100) : null}
					<div class="rounded-xl bg-[var(--surface)] p-4">
						<div class="flex items-center justify-between">
							<div>
								<p class="text-sm font-medium text-[var(--text-primary)]">{tt.name}</p>
								<p class="text-xs text-[var(--text-muted)]">{tt.sold_count} sold{tt.capacity ? ` / ${tt.capacity} max` : ''}</p>
							</div>
							<div class="text-right">
								<p class="text-sm font-semibold" style="color: {event.theme_colour};">{tt.price > 0 ? `₦${tt.price.toLocaleString()}` : 'Free'}</p>
								{#if pct !== null}
									<p class="text-xs text-[var(--text-muted)]">{pct}% filled</p>
								{/if}
							</div>
						</div>
						{#if pct !== null}
							<div class="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-gray-200">
								<div class="h-full rounded-full transition-all" style="width: {pct}%; background: {event.theme_colour};"></div>
							</div>
						{/if}
						{#if tt.remaining !== null && tt.remaining <= 10 && tt.remaining >= 0}
							<p class="mt-1 text-xs text-amber-600">Only {tt.remaining} spot(s) left</p>
						{:else if tt.waitlisted_count > 0}
							<p class="mt-1 text-xs text-amber-600">{tt.waitlisted_count} on waitlist</p>
						{/if}
					</div>
				{/each}
			</div>
		</div>

		<!-- Discount Codes -->
		<div class="mt-6 rounded-2xl border border-[var(--border)] bg-white p-6">
			<div class="mb-4 flex flex-wrap items-center justify-between gap-3">
				<h3 class="text-sm font-semibold text-[var(--text-primary)]">Discount Codes</h3>
				<div class="flex items-center gap-2">
					<span class="text-xs text-[var(--text-muted)]">{discountSummary.length} code(s)</span>
					<select bind:value={discountFilter} class="rounded-lg border border-[var(--border)] bg-white px-2.5 py-1.5 text-xs text-[var(--text-secondary)]">
						<option value="all">All</option>
						<option value="active">Active</option>
						<option value="inactive">Inactive</option>
					</select>
					<select bind:value={discountSort} class="rounded-lg border border-[var(--border)] bg-white px-2.5 py-1.5 text-xs text-[var(--text-secondary)]">
						<option value="usage_desc">Usage high-low</option>
						<option value="usage_asc">Usage low-high</option>
						<option value="code_asc">Code A-Z</option>
					</select>
				</div>
			</div>
			{#if discountSummary.length === 0}
				<p class="rounded-xl border border-dashed border-[var(--border)] px-4 py-6 text-center text-sm text-[var(--text-muted)]">No discount codes configured yet.</p>
			{:else if visibleDiscountSummary.length === 0}
				<p class="rounded-xl border border-dashed border-[var(--border)] px-4 py-6 text-center text-sm text-[var(--text-muted)]">No discount codes match this filter.</p>
			{:else}
				<div class="space-y-3">
					{#each visibleDiscountSummary as code}
						<div class="rounded-xl bg-[var(--surface)] p-4">
							<div class="flex items-start justify-between gap-3">
								<div>
									<div class="flex items-center gap-2">
										<p class="font-mono text-sm font-semibold text-[var(--text-primary)]">{code.code}</p>
										<span class="rounded-full px-2 py-0.5 text-[11px] font-medium {code.active ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'}">{code.active ? 'active' : 'inactive'}</span>
									</div>
									<p class="mt-1 text-xs text-[var(--text-muted)]">{discountLabel(code.discount_type, code.discount_value)}</p>
								</div>
								<div class="text-right">
									<p class="text-xs text-[var(--text-muted)]">Applied: <span class="font-semibold text-[var(--text-primary)]">{code.applied_count}</span></p>
									<p class="text-xs text-[var(--text-muted)]">Reserved: <span class="font-semibold text-[var(--text-primary)]">{code.reserved_count}</span></p>
									<p class="text-xs text-[var(--text-muted)]">Remaining: <span class="font-semibold text-[var(--text-primary)]">{code.remaining_uses ?? 'Unlimited'}</span></p>
								</div>
							</div>
						</div>
					{/each}
				</div>
			{/if}
		</div>

		<!-- Actions -->
		<div class="mt-6 flex flex-wrap gap-2">
			{#if event.status !== 'published'}
				<form method="POST" action="?/toggleStatus" use:enhance>
					<input type="hidden" name="status" value="published" />
					<button type="submit" class="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700">Publish</button>
				</form>
			{/if}
			{#if event.status !== 'cancelled'}
				<form method="POST" action="?/toggleStatus" use:enhance>
					<input type="hidden" name="status" value="cancelled" />
					<button type="submit" class="rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700">Cancel Event</button>
				</form>
			{/if}
			<form method="POST" action="?/sendReminders" use:enhance={() => {
				reminderLoading = true;
				return async ({ update }) => {
					await update();
					reminderLoading = false;
				};
			}}>
				<button type="submit" disabled={reminderLoading} class="inline-flex items-center gap-2 rounded-xl border border-[var(--border)] bg-white px-4 py-2 text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--surface)] disabled:opacity-50 disabled:cursor-not-allowed">
					{#if reminderLoading}
						<svg class="h-4 w-4 animate-spin" fill="none" viewBox="0 0 24 24"><circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" /><path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" /></svg>
						Sending...
					{:else}
						Send Reminders
					{/if}
				</button>
			</form>
			<form method="POST" action="?/delete" use:enhance onsubmit={(e) => { if (!confirm('Delete this event? This cannot be undone.')) e.preventDefault(); }}>
				<button type="submit" class="rounded-xl border border-red-200 bg-white px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50">Delete</button>
			</form>
		</div>
	{/if}

	<!-- Metrics Tab -->
	{#if activeTab === 'metrics'}
		<!-- Summary Cards -->
		<div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
			<div class="rounded-2xl border border-[var(--border)] bg-white p-5">
				<p class="text-xs font-medium text-[var(--text-muted)]">Total Registrations</p>
				<p class="mt-1 text-3xl font-bold" style="color: {event.theme_colour};">{metricsData.totalRegs}</p>
				<p class="mt-0.5 text-xs text-[var(--text-muted)]">{metricsData.avgPerDay}/day avg (14d)</p>
			</div>
			<div class="rounded-2xl border border-[var(--border)] bg-white p-5">
				<p class="text-xs font-medium text-[var(--text-muted)]">Check-in Rate</p>
				<p class="mt-1 text-3xl font-bold text-emerald-600">{metricsData.totalRegs > 0 ? Math.round((metricsData.totalCheckins / metricsData.totalRegs) * 100) : 0}%</p>
				<p class="mt-0.5 text-xs text-[var(--text-muted)]">{metricsData.totalCheckins} of {metricsData.totalRegs} checked in</p>
			</div>
			<div class="rounded-2xl border border-[var(--border)] bg-white p-5">
				<p class="text-xs font-medium text-[var(--text-muted)]">Total Revenue</p>
				<p class="mt-1 text-3xl font-bold text-[var(--text-primary)]">₦{metricsData.totalRevenue.toLocaleString()}</p>
				<p class="mt-0.5 text-xs text-[var(--text-muted)]">{metricsData.revenueEntries.length} ticket type(s)</p>
			</div>
			<div class="rounded-2xl border border-[var(--border)] bg-white p-5">
				<p class="text-xs font-medium text-[var(--text-muted)]">Peak Hour</p>
				<p class="mt-1 text-3xl font-bold text-[var(--text-primary)]">{metricsData.peakHour ? `${metricsData.peakHour.hour % 12 || 12}${metricsData.peakHour.hour >= 12 ? 'PM' : 'AM'}` : '—'}</p>
				<p class="mt-0.5 text-xs text-[var(--text-muted)]">{metricsData.peakHour ? `${metricsData.peakHour.count} registrations` : 'No data'}</p>
			</div>
		</div>

		<!-- Registrations Over Time Chart -->
		<div class="mt-6 rounded-2xl border border-[var(--border)] bg-white p-6">
			<h3 class="mb-4 text-sm font-semibold text-[var(--text-primary)]">Registrations Over Time (Last 14 Days)</h3>
			<div class="flex items-end gap-1" style="height: 160px;">
				{#each metricsData.dailyRegEntries as [date, count]}
					{@const pct = metricsData.maxDailyRegs > 0 ? (count / metricsData.maxDailyRegs) * 100 : 0}
					<div class="group relative flex-1 flex flex-col items-center justify-end" style="height: 100%;">
						<div class="absolute -top-6 hidden group-hover:block z-10">
							<span class="rounded-lg bg-gray-900 px-2 py-1 text-[10px] text-white whitespace-nowrap">{count} reg{count !== 1 ? 's' : ''}</span>
						</div>
						<div
							class="w-full rounded-t-md transition-all duration-300 cursor-pointer"
							style="height: {Math.max(pct, 2)}%; background: {event.theme_colour}{pct > 0 ? '' : '30'};"
						></div>
						{#if metricsData.dailyRegEntries.length <= 14}
							<span class="mt-1.5 text-[9px] text-[var(--text-muted)] hidden sm:block">{date.slice(5)}</span>
						{/if}
					</div>
				{/each}
			</div>
		</div>

		<div class="mt-6 grid gap-6 lg:grid-cols-2">
			<!-- Registration Status Pie Chart -->
			<div class="rounded-2xl border border-[var(--border)] bg-white p-6">
				<h3 class="mb-5 text-sm font-semibold text-[var(--text-primary)]">Registration Status</h3>
				{#if metricsData.totalForStatus > 0}
					<div class="flex items-center gap-6">
						<div class="relative shrink-0">
							<div class="pie-chart" style="background: {metricsData.statusGradient};"></div>
							<div class="absolute inset-0 flex items-center justify-center">
								<div class="flex h-16 w-16 items-center justify-center rounded-full bg-white">
									<span class="text-lg font-bold text-[var(--text-primary)]">{metricsData.totalForStatus}</span>
								</div>
							</div>
						</div>
						<div class="flex-1 space-y-2.5">
							{#each metricsData.statusEntries as [status, count]}
								{@const pct = Math.round((count / metricsData.totalForStatus) * 100)}
								<div class="flex items-center justify-between">
									<div class="flex items-center gap-2">
										<div class="h-2.5 w-2.5 rounded-full" style="background: {metricsData.statusColors[status]};"></div>
										<span class="text-xs font-medium capitalize text-[var(--text-secondary)]">{status}</span>
									</div>
									<div class="flex items-center gap-2">
										<span class="text-xs text-[var(--text-muted)]">{count}</span>
										<span class="text-xs font-semibold text-[var(--text-primary)]">{pct}%</span>
									</div>
								</div>
							{/each}
						</div>
					</div>
				{:else}
					<p class="text-sm text-[var(--text-muted)]">No registrations yet.</p>
				{/if}
			</div>

			<!-- Revenue Pie Chart -->
			<div class="rounded-2xl border border-[var(--border)] bg-white p-6">
				<h3 class="mb-5 text-sm font-semibold text-[var(--text-primary)]">Revenue by Ticket Type</h3>
				{#if metricsData.totalRevenueCalc > 0}
					<div class="flex items-center gap-6">
						<div class="relative shrink-0">
							<div class="pie-chart" style="background: {metricsData.revenueGradient};"></div>
							<div class="absolute inset-0 flex items-center justify-center">
								<div class="flex h-16 w-16 items-center justify-center rounded-full bg-white">
									<span class="text-sm font-bold text-[var(--text-primary)]">₦{metricsData.totalRevenueCalc >= 1000 ? `${(metricsData.totalRevenueCalc / 1000).toFixed(0)}k` : metricsData.totalRevenueCalc.toLocaleString()}</span>
								</div>
							</div>
						</div>
						<div class="flex-1 space-y-2.5">
							{#each metricsData.revenueEntries as [name, amount], i}
								{@const pct = Math.round((amount / metricsData.totalRevenueCalc) * 100)}
								<div class="flex items-center justify-between">
									<div class="flex items-center gap-2">
										<div class="h-2.5 w-2.5 rounded-full" style="background: {event.theme_colour}{Math.round((1 - (i / Math.max(metricsData.revenueEntries.length, 1)) * 0.5) * 255).toString(16).padStart(2, '0')};"></div>
										<span class="text-xs font-medium text-[var(--text-secondary)]">{name}</span>
									</div>
									<div class="flex items-center gap-2">
										<span class="text-xs text-[var(--text-muted)]">₦{amount.toLocaleString()}</span>
										<span class="text-xs font-semibold" style="color: {event.theme_colour};">{pct}%</span>
									</div>
								</div>
							{/each}
						</div>
					</div>
				{:else}
					<p class="text-sm text-[var(--text-muted)]">No revenue data.</p>
				{/if}
			</div>
		</div>

		<!-- Check-in Rate Donut Charts -->
		<div class="mt-6 rounded-2xl border border-[var(--border)] bg-white p-6">
			<h3 class="mb-5 text-sm font-semibold text-[var(--text-primary)]">Check-in Rate by Ticket Type</h3>
			<div class="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
				{#each Object.entries(metricsData.checkinByTicket) as [name, { total, checkedIn }]}
					{@const rate = total > 0 ? Math.round((checkedIn / total) * 100) : 0}
					{@const uncheckIn = 100 - rate}
					<div class="flex flex-col items-center">
						<div class="relative">
							<div class="donut-chart" style="background: conic-gradient({event.theme_colour} 0% {rate}%, #e5e7eb {rate}% 100%);"></div>
							<div class="absolute inset-0 flex items-center justify-center">
								<div class="flex h-14 w-14 items-center justify-center rounded-full bg-white">
									<span class="text-base font-bold" style="color: {event.theme_colour};">{rate}%</span>
								</div>
							</div>
						</div>
						<p class="mt-3 text-sm font-medium text-[var(--text-primary)]">{name}</p>
						<p class="text-xs text-[var(--text-muted)]">{checkedIn} of {total} checked in</p>
					</div>
				{:else}
					<p class="text-sm text-[var(--text-muted)]">No ticket data available.</p>
				{/each}
			</div>
		</div>
	{/if}

	<!-- Registrations Tab -->
	{#if activeTab === 'registrations'}
		<div class="rounded-2xl border border-[var(--border)] bg-white">
			<div class="overflow-x-auto">
				<table class="w-full text-left text-sm">
					<thead>
						<tr class="border-b border-[var(--border)] bg-[var(--surface)]">
							<th class="px-4 py-3 font-medium text-[var(--text-secondary)]">Name</th>
							<th class="px-4 py-3 font-medium text-[var(--text-secondary)]">Email</th>
							<th class="px-4 py-3 font-medium text-[var(--text-secondary)]">Ticket</th>
							<th class="px-4 py-3 font-medium text-[var(--text-secondary)]">Status</th>
							<th class="px-4 py-3 font-medium text-[var(--text-secondary)]">Code</th>
							<th class="px-4 py-3 font-medium text-[var(--text-secondary)]">Date</th>
						</tr>
					</thead>
					<tbody>
						{#each registrations as reg}
							<tr
								class="border-b border-[var(--border)] last:border-0 hover:bg-[var(--surface)]/50 cursor-pointer transition-colors"
								onclick={() => openModal(reg)}
								role="button"
								tabindex="0"
								onkeydown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openModal(reg); } }}
							>
								<td class="px-4 py-3 font-medium text-[var(--text-primary)]">{reg.full_name}</td>
								<td class="px-4 py-3 text-[var(--text-secondary)]">{reg.email}</td>
								<td class="px-4 py-3 text-[var(--text-secondary)]">{reg.event_ticket_types?.name ?? '-'}</td>
								<td class="px-4 py-3"><span class="rounded-full px-2 py-0.5 text-xs font-medium {statusColor(reg.status)}">{reg.status}</span></td>
								<td class="px-4 py-3 font-mono text-xs text-[var(--text-muted)]">{reg.check_in_code}</td>
								<td class="px-4 py-3 text-xs text-[var(--text-muted)]">{reg.created_at ? new Date(reg.created_at).toLocaleDateString() : '-'}</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
			{#if registrations.length === 0}
				<p class="py-8 text-center text-sm text-[var(--text-muted)]">No registrations yet</p>
			{/if}
		</div>
	{/if}

	<!-- Check-in Tab -->
	{#if activeTab === 'checkin'}
		<div class="grid gap-6 lg:grid-cols-2">
			<div class="rounded-2xl border border-[var(--border)] bg-white p-6">
				<h3 class="mb-4 text-sm font-semibold text-[var(--text-primary)]">Manual Check-in</h3>
				<form method="POST" action="?/checkin" use:enhance={() => {
					checkinLoading = true;
					return async ({ update }) => {
						await update();
						checkinLoading = false;
						checkinCode = '';
					};
				}} class="flex gap-2">
					<input
						type="text"
						name="code"
						bind:value={checkinCode}
						placeholder="Enter 8-digit code"
						disabled={checkinLoading}
						class="flex-1 rounded-xl border border-[var(--border)] bg-white px-4 py-2.5 font-mono text-sm uppercase tracking-wider text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:border-[var(--brand)] focus:outline-none focus:ring-1 focus:ring-[var(--brand)] disabled:opacity-50"
						maxlength="8"
					/>
					<button type="submit" disabled={checkinLoading || checkinCode.length < 1} class="rounded-xl px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50 disabled:cursor-not-allowed" style="background: {event.theme_colour};">
						{#if checkinLoading}
							<svg class="h-4 w-4 animate-spin" fill="none" viewBox="0 0 24 24"><circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" /><path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" /></svg>
						{:else}
							Check In
						{/if}
					</button>
				</form>
			</div>

			<div class="rounded-2xl border border-[var(--border)] bg-white p-6">
				<h3 class="mb-4 text-sm font-semibold text-[var(--text-primary)]">Recent Check-ins</h3>
				{#if checkins.length === 0}
					<p class="py-4 text-center text-sm text-[var(--text-muted)]">No check-ins yet</p>
				{:else}
					<div class="space-y-2 max-h-80 overflow-y-auto">
						{#each checkins.slice(0, 20) as ci}
							<div class="flex items-center justify-between rounded-lg bg-emerald-50 px-3 py-2">
								<div>
									<p class="text-sm font-medium text-[var(--text-primary)]">{ci.event_registrations?.full_name}</p>
									<p class="text-xs text-[var(--text-muted)]">{ci.event_registrations?.email}</p>
								</div>
								<span class="text-xs text-emerald-600">{ci.checked_in_at ? new Date(ci.checked_in_at).toLocaleTimeString() : ''}</span>
							</div>
						{/each}
					</div>
				{/if}
			</div>
		</div>
	{/if}
</div>

<!-- ═══ Registration Modal ═══ -->
{#if showModal && selectedReg}
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<div class="modal-backdrop" onclick={closeModal} onkeydown={handleKeydown}>
		<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
		<div class="modal-panel" onclick={(e) => e.stopPropagation()} onkeydown={handleKeydown} role="dialog" aria-modal="true" aria-label="Registration details">
			<!-- Header -->
			<div class="flex items-start justify-between border-b border-[var(--border)] px-6 py-5">
				<div class="flex items-center gap-3">
					<div class="flex h-11 w-11 items-center justify-center rounded-full font-bold text-white" style="background: {event.theme_colour};">
						{selectedReg.full_name?.charAt(0)?.toUpperCase() ?? '?'}
					</div>
					<div>
						<h3 class="text-lg font-bold text-[var(--text-primary)]">{selectedReg.full_name}</h3>
						<p class="text-sm text-[var(--text-muted)]">{selectedReg.email}</p>
					</div>
				</div>
				<button type="button" onclick={closeModal} class="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--surface)] hover:text-[var(--text-primary)] transition-colors">
					<svg class="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" /></svg>
				</button>
			</div>

			<!-- Body -->
			<div class="px-6 py-5 space-y-5">
				{#if modalFeedback}
					<div class="rounded-xl px-4 py-3 text-sm font-medium {modalFeedback.type === 'success' ? 'bg-emerald-50 text-emerald-600' : 'bg-red-50 text-red-600'}">
						{modalFeedback.message}
					</div>
				{/if}

				<!-- Details grid -->
				<div class="grid grid-cols-2 gap-4">
					<div class="rounded-xl bg-[var(--surface)] p-3.5">
						<p class="text-xs font-medium text-[var(--text-muted)]">Ticket</p>
						<p class="mt-0.5 text-sm font-semibold text-[var(--text-primary)]">{selectedReg.event_ticket_types?.name ?? '-'}</p>
					</div>
					<div class="rounded-xl bg-[var(--surface)] p-3.5">
						<p class="text-xs font-medium text-[var(--text-muted)]">Status</p>
						<p class="mt-0.5"><span class="rounded-full px-2 py-0.5 text-xs font-medium {statusColor(selectedReg.status)}">{selectedReg.status}</span></p>
					</div>
					<div class="rounded-xl bg-[var(--surface)] p-3.5">
						<p class="text-xs font-medium text-[var(--text-muted)]">Phone</p>
						<p class="mt-0.5 text-sm font-semibold text-[var(--text-primary)]">{selectedReg.phone || '—'}</p>
					</div>
					<div class="rounded-xl bg-[var(--surface)] p-3.5">
						<p class="text-xs font-medium text-[var(--text-muted)]">Check-in Code</p>
						<p class="mt-0.5 font-mono text-sm font-bold tracking-wider" style="color: {event.theme_colour};">{selectedReg.check_in_code}</p>
					</div>
					<div class="col-span-2 rounded-xl bg-[var(--surface)] p-3.5">
						<p class="text-xs font-medium text-[var(--text-muted)]">Registered</p>
						<p class="mt-0.5 text-sm text-[var(--text-primary)]">{selectedReg.created_at ? new Date(selectedReg.created_at).toLocaleString() : '—'}</p>
					</div>
				</div>

				{#if selectedReg.custom_fields_data && Object.keys(selectedReg.custom_fields_data).length > 0}
					<div>
						<p class="mb-2 text-xs font-medium text-[var(--text-muted)]">Custom Fields</p>
						<div class="space-y-1.5">
							{#each Object.entries(selectedReg.custom_fields_data) as [key, val]}
								<div class="flex items-center justify-between rounded-lg bg-[var(--surface)] px-3 py-2">
									<span class="text-xs text-[var(--text-muted)]">{key}</span>
									<span class="text-sm font-medium text-[var(--text-primary)]">{val}</span>
								</div>
							{/each}
						</div>
					</div>
				{/if}
			</div>

			<!-- Actions -->
			<div class="border-t border-[var(--border)] px-6 py-4">
				<p class="mb-3 text-xs font-medium text-[var(--text-muted)] uppercase tracking-wider">Actions</p>
				<div class="flex flex-wrap gap-2">
					{#if selectedReg.status !== 'cancelled' && !isAlreadyCheckedIn(selectedReg.id)}
						<form method="POST" action="?/checkinById" use:enhance={() => {
							modalLoading = true;
							return async ({ update }) => {
								await update();
								modalLoading = false;
								await invalidateAll();
							};
						}}>
							<input type="hidden" name="reg_id" value={selectedReg.id} />
							<button type="submit" disabled={modalLoading} class="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white transition-all hover:shadow-lg disabled:opacity-50" style="background: {event.theme_colour};">
								{#if modalLoading}
									<svg class="h-4 w-4 animate-spin" fill="none" viewBox="0 0 24 24"><circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" /><path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" /></svg>
									Checking in...
								{:else}
									<svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7" /></svg>
									Check In
								{/if}
							</button>
						</form>
					{:else if isAlreadyCheckedIn(selectedReg.id)}
						<span class="inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-600">
							<svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7" /></svg>
							Already checked in
						</span>
					{/if}

					{#if selectedReg.status !== 'cancelled'}
						<form method="POST" action="?/sendConfirmation" use:enhance={() => {
							modalLoading = true;
							return async ({ update }) => {
								await update();
								modalLoading = false;
							};
						}}>
							<input type="hidden" name="reg_id" value={selectedReg.id} />
							<button type="submit" disabled={modalLoading} class="inline-flex items-center gap-2 rounded-xl border border-[var(--border)] bg-white px-4 py-2.5 text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--surface)] disabled:opacity-50">
								<svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" /></svg>
								Resend Confirmation
							</button>
						</form>
					{/if}

					{#if selectedReg.status !== 'cancelled'}
						<form method="POST" action="?/cancelRegistration" use:enhance={() => {
							modalLoading = true;
							return async ({ update }) => {
								await update();
								modalLoading = false;
								await invalidateAll();
							};
						}} onsubmit={(e) => { if (!confirm('Cancel this registration?')) e.preventDefault(); }}>
							<input type="hidden" name="reg_id" value={selectedReg.id} />
							<button type="submit" disabled={modalLoading} class="inline-flex items-center gap-2 rounded-xl border border-red-200 bg-white px-4 py-2.5 text-sm font-medium text-red-600 hover:bg-red-50 disabled:opacity-50">
								<svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" /></svg>
								Cancel Registration
							</button>
						</form>
					{/if}
				</div>
			</div>
		</div>
	</div>
{/if}

<style>
	.modal-backdrop {
		position: fixed;
		inset: 0;
		z-index: 100;
		display: flex;
		align-items: center;
		justify-content: center;
		background: rgba(0, 0, 0, 0.4);
		backdrop-filter: blur(4px);
		animation: fadeIn 0.15s ease-out;
		padding: 1rem;
	}
	.modal-panel {
		width: 100%;
		max-width: 32rem;
		max-height: 90vh;
		overflow-y: auto;
		border-radius: 1.5rem;
		background: white;
		box-shadow: 0 25px 60px rgba(0, 0, 0, 0.2);
		animation: slideUpModal 0.2s ease-out;
	}
	@keyframes fadeIn {
		from { opacity: 0; }
		to { opacity: 1; }
	}
	@keyframes slideUpModal {
		from { opacity: 0; transform: translateY(20px) scale(0.97); }
		to { opacity: 1; transform: translateY(0) scale(1); }
	}
	@media (prefers-reduced-motion: reduce) {
		.modal-backdrop, .modal-panel {
			animation: none;
		}
	}

	/* Pie & Donut charts */
	.pie-chart {
		width: 120px;
		height: 120px;
		border-radius: 50%;
		transition: transform 0.2s ease;
	}
	.pie-chart:hover {
		transform: scale(1.05);
	}
	.donut-chart {
		width: 100px;
		height: 100px;
		border-radius: 50%;
		transition: transform 0.2s ease;
	}
	.donut-chart:hover {
		transform: scale(1.05);
	}
</style>
