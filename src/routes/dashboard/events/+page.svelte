<script lang="ts">
	import { page } from '$app/stores';

	let { data } = $props();
	let searchQuery = $state('');

	function handleSearch(e: Event) {
		e.preventDefault();
		const url = new URL($page.url);
		if (searchQuery) url.searchParams.set('search', searchQuery);
		else url.searchParams.delete('search');
		window.location.href = url.toString();
	}

	function statusColor(status: string) {
		if (status === 'published') return 'bg-emerald-100 text-emerald-700';
		if (status === 'draft') return 'bg-amber-100 text-amber-700';
		if (status === 'cancelled') return 'bg-red-100 text-red-700';
		return 'bg-slate-100 text-slate-600';
	}

	function formatDate(d: string) {
		return new Date(d + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
	}
</script>

<svelte:head>
	<title>Events – Dashboard</title>
</svelte:head>

<div class="mx-auto max-w-6xl">
	<div class="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between" data-tour="page-intro">
		<div>
			<h1 class="text-2xl font-bold text-[var(--text-primary)]">Events</h1>
			<p class="mt-1 text-sm text-[var(--text-muted)]">Create and manage your events</p>
		</div>
		<a
			href="/dashboard/events/new"
			data-tour="primary-action"
			class="inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:opacity-95"
			style="background: linear-gradient(135deg, var(--brand) 0%, var(--brand-light) 100%);"
		>
			<svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" /></svg>
			New Event
		</a>
	</div>

	<!-- Metrics -->
	<div class="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4" data-tour="metrics">
		<div class="rounded-2xl border border-[var(--border)] bg-white p-5 shadow-[var(--shadow-sm)]">
			<div class="flex items-center gap-3">
				<div class="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--brand)]/10">
					<svg class="h-5 w-5 text-[var(--brand)]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
				</div>
				<div>
					<p class="text-xs font-medium text-[var(--text-muted)]">Total Events</p>
					<p class="text-2xl font-bold text-[var(--text-primary)]">{data.metrics.totalEvents}</p>
				</div>
			</div>
		</div>
		<div class="rounded-2xl border border-[var(--border)] bg-white p-5 shadow-[var(--shadow-sm)]">
			<div class="flex items-center gap-3">
				<div class="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50">
					<svg class="h-5 w-5 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
				</div>
				<div>
					<p class="text-xs font-medium text-[var(--text-muted)]">Published</p>
					<p class="text-2xl font-bold text-emerald-600">{data.metrics.publishedEvents}</p>
				</div>
			</div>
		</div>
		<div class="rounded-2xl border border-[var(--border)] bg-white p-5 shadow-[var(--shadow-sm)]">
			<div class="flex items-center gap-3">
				<div class="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50">
					<svg class="h-5 w-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
				</div>
				<div>
					<p class="text-xs font-medium text-[var(--text-muted)]">Registrations</p>
					<p class="text-2xl font-bold text-blue-600">{data.metrics.totalRegistrations}</p>
				</div>
			</div>
		</div>
		<div class="rounded-2xl border border-[var(--border)] bg-white p-5 shadow-[var(--shadow-sm)]">
			<div class="flex items-center gap-3">
				<div class="flex h-10 w-10 items-center justify-center rounded-xl bg-purple-50">
					<svg class="h-5 w-5 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" /></svg>
				</div>
				<div>
					<p class="text-xs font-medium text-[var(--text-muted)]">Checked In</p>
					<p class="text-2xl font-bold text-purple-600">{data.metrics.totalCheckins}</p>
				</div>
			</div>
		</div>
	</div>

	<!-- Filters -->
	<div class="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center">
		<form onsubmit={handleSearch} class="flex flex-1 gap-2">
			<input
				type="text"
				bind:value={searchQuery}
				placeholder="Search events..."
				class="flex-1 rounded-xl border border-[var(--border)] bg-white px-4 py-2.5 text-sm text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:border-[var(--brand)] focus:outline-none focus:ring-1 focus:ring-[var(--brand)]"
			/>
			<button type="submit" class="rounded-xl border border-[var(--border)] bg-white px-4 py-2.5 text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--surface)]">Search</button>
		</form>
		<div class="flex gap-1">
			{#each ['all', 'published', 'draft', 'cancelled'] as s}
				<a
					href={s === 'all' ? '/dashboard/events' : `/dashboard/events?status=${s}`}
					class="rounded-lg px-3 py-2 text-xs font-medium transition-colors {($page.url.searchParams.get('status') ?? 'all') === s ? 'bg-[var(--brand)] text-white' : 'bg-white text-[var(--text-secondary)] hover:bg-[var(--surface)]'}"
				>
					{s.charAt(0).toUpperCase() + s.slice(1)}
				</a>
			{/each}
		</div>
	</div>

	<!-- Events grid -->
	{#if data.events.length === 0}
		<div class="rounded-2xl border border-[var(--border)] bg-white py-16 text-center">
			<svg class="mx-auto h-12 w-12 text-[var(--text-muted)]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
			<p class="mt-3 text-sm font-medium text-[var(--text-primary)]">No events yet</p>
			<p class="mt-1 text-sm text-[var(--text-muted)]">Create your first event to get started</p>
			<a href="/dashboard/events/new" class="mt-4 inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white" style="background: var(--brand);">
				Create Event
			</a>
		</div>
	{:else}
		<div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
			{#each data.events as event}
				<a
					href="/dashboard/events/{event.id}"
					class="group rounded-2xl border border-[var(--border)] bg-white p-5 shadow-[var(--shadow-sm)] transition-all hover:shadow-[var(--shadow)] hover:border-[var(--brand)]/20"
				>
					{#if event.flyer_url}
						<img src={event.flyer_url} alt={event.title} class="mb-3 h-36 w-full rounded-xl object-cover" />
					{:else}
						<div class="mb-3 flex h-36 w-full items-center justify-center rounded-xl" style="background: {event.theme_colour}15;">
							<svg class="h-10 w-10" style="color: {event.theme_colour};" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
						</div>
					{/if}
					<div class="flex items-start justify-between gap-2">
						<h3 class="text-sm font-semibold text-[var(--text-primary)] group-hover:text-[var(--brand)]">{event.title}</h3>
						<span class="shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium {statusColor(event.status)}">{event.status}</span>
					</div>
					<p class="mt-1 text-xs text-[var(--text-muted)]">{formatDate(event.event_date)}{event.venue_name ? ` · ${event.venue_name}` : ''}</p>
					<div class="mt-3 flex items-center gap-3 text-xs text-[var(--text-secondary)]">
						<span class="flex items-center gap-1">
							<svg class="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
							{event.registration_count}
						</span>
						{#if event.capacity}
							<span>· {event.capacity} max</span>
						{/if}
					</div>
				</a>
			{/each}
		</div>
	{/if}
</div>
