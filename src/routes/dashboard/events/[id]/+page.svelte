<script lang="ts">
	import { enhance } from '$app/forms';
	import { invalidateAll } from '$app/navigation';
	import { page } from '$app/stores';

	let { data, form } = $props();
	let checkinCode = $state('');
	let checkinLoading = $state(false);
	let reminderLoading = $state(false);
	let copied = $state(false);
	let activeTab = $state<'overview' | 'registrations' | 'checkin'>('overview');

	let event = $derived(data.event);
	let registrations = $derived(data.registrations ?? []);
	let checkins = $derived(data.checkins ?? []);
	let publicUrl = $derived(data.publicUrl);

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
</script>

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
		{#each [{ id: 'overview', label: 'Overview' }, { id: 'registrations', label: `Registrations (${data.regTotal})` }, { id: 'checkin', label: 'Check-in' }] as tab}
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
		<div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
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
							<tr class="border-b border-[var(--border)] last:border-0 hover:bg-[var(--surface)]/50">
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
