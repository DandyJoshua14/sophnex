<script lang="ts">
	import { enhance } from '$app/forms';
	import { invalidateAll } from '$app/navigation';
	import { onMount } from 'svelte';
	import { createClient } from '$lib/supabase/client';
	import {
		CONTACT_CHANNELS,
		CONTACT_STATUSES,
		channelLabel,
		contactStatusColor,
		displayName,
		formatLeadDate,
		leadInitials,
		locationLabel,
		type LeadRecord
	} from '$lib/marketing/leads';

	let {
		leads: initialLeads = [],
		canTrack = false,
		orgId = null as string | null
	}: { leads: LeadRecord[]; canTrack: boolean; orgId: string | null } = $props();

	let leads = $state<LeadRecord[]>([...initialLeads]);
	let live = $state(false);
	let liveError = $state<string | null>(null);
	let copiedOrgId = $state(false);
	let search = $state('');
	let statusFilter = $state('All');
	let platformFilter = $state('All');
	let leadStatusFilter = $state('All');
	let sortBy = $state<'newest' | 'oldest' | 'name'>('newest');
	let selected = $state<LeadRecord | null>(null);
	let busy = $state<string | null>(null);

	// Dashboard lead generator (no-extension alternative, Geoapify-powered).
	// Category list must stay in sync with LEAD_CATEGORIES in
	// src/lib/marketing/geoapify.ts.
	const GEN_CATEGORIES = [
		{ value: 'all', label: 'All businesses' },
		{ value: 'catering.restaurant', label: 'Restaurants' },
		{ value: 'catering.cafe', label: 'Cafes' },
		{ value: 'catering.fast_food', label: 'Fast food' },
		{ value: 'catering.bar', label: 'Bars & pubs' },
		{ value: 'accommodation.hotel', label: 'Hotels' },
		{ value: 'commercial.supermarket', label: 'Supermarkets' },
		{ value: 'healthcare.pharmacy', label: 'Pharmacies' },
		{ value: 'healthcare.dentist', label: 'Dentists' }
	];
	let genOpen = $state(false);
	let genLocation = $state('');
	let genCategory = $state('all');
	let genRadius = $state(10);
	let genBusy = $state(false);
	let genResult = $state<string | null>(null);
	let genError = $state<string | null>(null);

	function openGenerate() {
		genOpen = true;
		genResult = null;
		genError = null;
	}

	function closeGenerate() {
		genOpen = false;
		genBusy = false;
	}

	async function submitGenerate(e: SubmitEvent) {
		e.preventDefault();
		if (!genLocation.trim() || genBusy) return;
		genBusy = true;
		genResult = null;
		genError = null;
		try {
			const res = await fetch('/api/marketing/leads/discover', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					location: genLocation.trim(),
					category: genCategory,
					radiusKm: genRadius
				})
			});
			const body = await res.json().catch(() => ({}));
			if (!res.ok) throw new Error(body.error || 'Lead generation failed.');
			genResult = `Found ${body.total ?? 0} places near ${body.searched ?? genLocation}: added ${body.added ?? 0}, skipped ${body.skipped ?? 0} duplicates.`;
			await invalidateAll();
		} catch (err) {
			genError = err instanceof Error ? err.message : 'Lead generation failed.';
		} finally {
			genBusy = false;
		}
	}

	// Live updates from the extension (AGENTS.md §3/§8: postgres_changes on
	// INSERT and UPDATE, never polling). Falls back to manual refresh.
	onMount(() => {
		let channel: ReturnType<ReturnType<typeof createClient>['channel']> | null = null;
		try {
			const supabase = createClient();
			channel = supabase
				.channel('marketing-list')
				.on(
					'postgres_changes',
					{ event: '*', schema: 'public', table: 'marketing_list' },
					// eslint-disable-next-line @typescript-eslint/no-explicit-any
					(payload: any) => {
						if (payload.eventType === 'INSERT' && payload.new) {
							const row = payload.new as LeadRecord;
							// Only this organisation's leads (AGENTS.md §3 tags every
							// insert with created_by = org UUID).
							if (orgId && row.created_by !== orgId) return;
							leads = [row, ...leads.filter((l) => l.id !== row.id)];
							if (selected?.id === row.id) selected = row;
						} else if (payload.eventType === 'UPDATE' && payload.new) {
							const row = payload.new as LeadRecord;
							if (orgId && row.created_by !== orgId) {
								leads = leads.filter((l) => l.id !== row.id);
								if (selected?.id === row.id) selected = null;
								return;
							}
							leads = leads.map((l) => (l.id === row.id ? { ...l, ...row } : l));
							if (selected?.id === row.id) selected = { ...selected, ...row };
						} else if (payload.eventType === 'DELETE' && payload.old?.id) {
							const id = payload.old.id;
							leads = leads.filter((l) => l.id !== id);
							if (selected?.id === id) selected = null;
						}
					}
				)
				.subscribe((status: string) => {
					live = status === 'SUBSCRIBED';
				});
		} catch (e) {
			console.error('Realtime subscription failed:', e);
			liveError = 'Live updates unavailable — use Refresh.';
		}
		return () => {
			try {
				if (channel) createClient().removeChannel(channel);
			} catch {
				/* noop */
			}
		};
	});

	async function refresh() {
		await invalidateAll();
		leads = [...initialLeads];
	}

	$effect(() => {
		// Keep local list in sync when server data reloads (e.g. after refresh).
		// Server already scopes to this org; filter again defensively.
		leads = [...initialLeads].filter((l) => !orgId || l.created_by === orgId);
		if (selected) {
			const fresh = initialLeads.find((l) => l.id === selected!.id);
			if (fresh) selected = fresh;
		}
	});

	async function copyOrgId() {
		if (!orgId) return;
		try {
			await navigator.clipboard.writeText(orgId);
			copiedOrgId = true;
			setTimeout(() => (copiedOrgId = false), 2000);
		} catch {
			copiedOrgId = false;
		}
	}

	let platforms = $derived(
		Array.from(new Set(leads.map((l) => l.source_platform).filter(Boolean) as string[])).sort()
	);
	let leadStatuses = $derived(
		Array.from(new Set(leads.map((l) => l.lead_status).filter(Boolean) as string[])).sort()
	);

	let filtered = $derived.by(() => {
		const q = search.trim().toLowerCase();
		let rows = leads.filter((l) => {
			if (statusFilter !== 'All' && (l.contact_status ?? 'Not Contacted') !== statusFilter)
				return false;
			if (platformFilter !== 'All' && (l.source_platform ?? '') !== platformFilter) return false;
			if (leadStatusFilter !== 'All' && (l.lead_status ?? '') !== leadStatusFilter) return false;
			if (!q) return true;
			return [
				l.business_name,
				l.email,
				l.website_url,
				l.phone_number,
				l.city,
				l.country,
				l.business_category
			]
				.filter(Boolean)
				.some((v) => String(v).toLowerCase().includes(q));
		});
		if (sortBy === 'name')
			rows = [...rows].sort((a, b) => displayName(a).localeCompare(displayName(b)));
		else if (sortBy === 'oldest')
			rows = [...rows].sort((a, b) =>
				String(a.created_at ?? '').localeCompare(String(b.created_at ?? ''))
			);
		else
			rows = [...rows].sort((a, b) =>
				String(b.created_at ?? '').localeCompare(String(a.created_at ?? ''))
			);
		return rows;
	});

	let counts = $derived({
		total: leads.length,
		untouched: leads.filter((l) => (l.contact_status ?? 'Not Contacted') !== 'Contacted').length,
		contacted: leads.filter((l) => l.contact_status === 'Contacted').length,
		week: leads.filter((l) => {
			if (!l.created_at) return false;
			return Date.now() - new Date(l.created_at).getTime() < 7 * 24 * 60 * 60 * 1000;
		}).length
	});

	function openLead(lead: LeadRecord) {
		selected = lead;
	}
	function closeModal() {
		selected = null;
		busy = null;
	}

	let dialogEl: HTMLDivElement | null = $state(null);

	function handleWindowKeydown(e: KeyboardEvent) {
		if (e.key === 'Escape' && selected) closeModal();
		if (e.key === 'Escape' && genOpen) closeGenerate();
	}

	// Focus the dialog on open (so keyboard users land inside it) and lock
	// background scroll while it is shown.
	$effect(() => {
		if (selected) {
			document.body.style.overflow = 'hidden';
			// Wait a tick for the {#if} block to mount.
			const t = setTimeout(() => dialogEl?.focus({ preventScroll: true }), 0);
			return () => {
				clearTimeout(t);
				document.body.style.overflow = '';
			};
		}
	});
</script>

<svelte:window onkeydown={handleWindowKeydown} />

<div class="space-y-4">
	<!-- Summary + live status -->
	<div class="flex flex-wrap items-center gap-2">
		<span
			class="rounded-full bg-[var(--brand-muted)] px-3 py-1 text-xs font-semibold text-[var(--brand)]"
			>{counts.total} leads</span
		>
		<span class="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600"
			>{counts.untouched} not contacted</span
		>
		<span class="rounded-full bg-emerald-100 px-3 py-1 text-xs font-medium text-emerald-700"
			>{counts.contacted} contacted</span
		>
		<span
			class="rounded-full border border-[var(--border)] bg-white px-3 py-1 text-xs font-medium text-[var(--text-secondary)]"
			>{counts.week} new this week</span
		>
		<span class="ml-auto inline-flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
			<span class="h-2 w-2 rounded-full {live ? 'bg-emerald-500' : 'bg-slate-300'}"></span>
			{live ? 'Live' : (liveError ?? 'Connecting…')}
		</span>
		<button
			type="button"
			onclick={refresh}
			class="rounded-lg border border-[var(--border)] bg-white px-3 py-1 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--surface)]"
		>
			Refresh
		</button>
		{#if canTrack}
			<button
				type="button"
				data-tour="find-leads"
				onclick={openGenerate}
				class="rounded-lg bg-[var(--brand)] px-3 py-1 text-xs font-semibold text-white hover:opacity-95"
			>
				Find leads
			</button>
		{/if}
	</div>

	<!-- Collector setup: the ID to paste once into the extension popup -->
	{#if orgId}
		<details class="group rounded-2xl border border-[var(--border)] bg-white">
			<summary
				class="cursor-pointer list-none px-5 py-4 text-sm font-semibold text-[var(--text-primary)] [&::-webkit-details-marker]:hidden"
			>
				<span class="inline-flex items-center gap-2">
					<span class="transition-transform group-open:rotate-90" aria-hidden="true">▸</span>
					Collector setup — connect the extension to this organisation
				</span>
			</summary>
			<div class="border-t border-[var(--border)] px-5 py-4 text-sm text-[var(--text-secondary)]">
				<p>
					Paste this organisation ID once into the extension popup. Every saved lead is tagged
					automatically — only this organisation's leads appear here.
				</p>
				<div class="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
					<code
						class="flex-1 rounded-xl bg-[var(--surface)] px-3 py-2 font-mono text-xs break-all text-[var(--text-primary)]"
						>{orgId}</code
					>
					<button
						type="button"
						onclick={copyOrgId}
						class="shrink-0 rounded-xl border border-[var(--border)] bg-white px-4 py-2 text-xs font-semibold hover:bg-[var(--surface)]"
					>
						{copiedOrgId ? 'Copied!' : 'Copy ID'}
					</button>
				</div>
				<ol class="mt-3 list-decimal space-y-1 pl-5 text-xs text-[var(--text-muted)]">
					<li>Open the extension popup and paste the ID above — you only do this once.</li>
					<li>Browse a business site, or press Scan &amp; Save for the open page.</li>
					<li>New leads arrive here live, tagged to this organisation.</li>
				</ol>
			</div>
		</details>
	{/if}

	<!-- Search / filter / sort -->
	<div class="rounded-2xl border border-[var(--border)] bg-white p-4">
		<div class="flex flex-col gap-3 lg:flex-row">
			<input
				type="search"
				bind:value={search}
				placeholder="Search name, email, website, phone, city…"
				class="flex-1 rounded-xl border border-[var(--border)] bg-white px-4 py-2.5 text-sm text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:border-[var(--brand)] focus:ring-1 focus:ring-[var(--brand)] focus:outline-none"
			/>
			<div class="flex flex-wrap gap-2">
				<select
					bind:value={statusFilter}
					aria-label="Filter by contact status"
					class="rounded-xl border border-[var(--border)] bg-white px-3 py-2 text-sm text-[var(--text-secondary)]"
				>
					<option value="All">All contact states</option>
					{#each CONTACT_STATUSES as s}<option value={s}>{s}</option>{/each}
				</select>
				<select
					bind:value={platformFilter}
					aria-label="Filter by source platform"
					class="rounded-xl border border-[var(--border)] bg-white px-3 py-2 text-sm text-[var(--text-secondary)]"
				>
					<option value="All">All platforms</option>
					{#each platforms as p}<option value={p}>{p}</option>{/each}
				</select>
				<select
					bind:value={leadStatusFilter}
					aria-label="Filter by lead status"
					class="rounded-xl border border-[var(--border)] bg-white px-3 py-2 text-sm text-[var(--text-secondary)]"
				>
					<option value="All">All lead states</option>
					{#each leadStatuses as s}<option value={s}>{s}</option>{/each}
				</select>
				<select
					bind:value={sortBy}
					aria-label="Sort leads"
					class="rounded-xl border border-[var(--border)] bg-white px-3 py-2 text-sm text-[var(--text-secondary)]"
				>
					<option value="newest">Newest first</option>
					<option value="oldest">Oldest first</option>
					<option value="name">Name A–Z</option>
				</select>
			</div>
		</div>
	</div>

	<!-- Lead list -->
	<div class="overflow-hidden rounded-2xl border border-[var(--border)] bg-white">
		<div class="overflow-x-auto">
			<table class="w-full text-left text-sm">
				<thead>
					<tr class="border-b border-[var(--border)] bg-[var(--surface)]">
						<th class="px-4 py-3 font-medium text-[var(--text-secondary)]">Business</th>
						<th class="px-4 py-3 font-medium text-[var(--text-secondary)]">Contact</th>
						<th class="px-4 py-3 font-medium text-[var(--text-secondary)]">Location</th>
						<th class="px-4 py-3 font-medium text-[var(--text-secondary)]">Source</th>
						<th class="px-4 py-3 font-medium text-[var(--text-secondary)]">Outreach</th>
						<th class="px-4 py-3 font-medium text-[var(--text-secondary)]">Added</th>
					</tr>
				</thead>
				<tbody>
					{#each filtered as lead (lead.id)}
						<tr
							class="cursor-pointer border-b border-[var(--border)] last:border-0 hover:bg-[var(--surface)]/50"
							onclick={() => openLead(lead)}
							onkeydown={(e) => {
								if (e.key === 'Enter' || e.key === ' ') {
									e.preventDefault();
									openLead(lead);
								}
							}}
							role="button"
							tabindex="0"
						>
							<td class="px-4 py-3">
								<div class="flex items-center gap-3">
									<span
										class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--brand-muted)] text-xs font-bold text-[var(--brand)]"
										>{leadInitials(lead.business_name)}</span
									>
									<div class="min-w-0">
										<p class="truncate font-medium text-[var(--text-primary)]">
											{displayName(lead)}
										</p>
										{#if lead.business_category}<p
												class="truncate text-xs text-[var(--text-muted)]"
											>
												{lead.business_category}
											</p>{/if}
									</div>
								</div>
							</td>
							<td class="px-4 py-3">
								{#if lead.email}<p class="text-[var(--text-primary)]">{lead.email}</p>{/if}
								{#if lead.phone_number}<p class="text-xs text-[var(--text-muted)]">
										{lead.phone_number}
									</p>{/if}
								{#if !lead.email && !lead.phone_number}<span
										class="text-xs text-[var(--text-muted)]">—</span
									>{/if}
							</td>
							<td class="px-4 py-3 text-[var(--text-secondary)]">{locationLabel(lead)}</td>
							<td class="px-4 py-3">
								{#if lead.source_platform}<span
										class="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600"
										>{lead.source_platform}</span
									>{/if}
								{#if lead.source_url}<a
										href={lead.source_url}
										target="_blank"
										rel="noopener noreferrer"
										onclick={(e) => e.stopPropagation()}
										class="mt-1 block max-w-[180px] truncate text-xs text-[var(--brand)] hover:underline"
										title={lead.source_url}>source ↗</a
									>{/if}
							</td>
							<td class="px-4 py-3">
								<span
									class="rounded-full px-2 py-0.5 text-xs font-medium {contactStatusColor(
										lead.contact_status
									)}">{lead.contact_status ?? 'Not Contacted'}</span
								>
								{#if lead.contact_count != null && lead.contact_count > 0}
									<p class="mt-1 text-xs text-[var(--text-muted)]">
										{lead.contact_count}×{lead.last_contact_channel
											? ` · ${channelLabel(lead.last_contact_channel)}`
											: ''}
									</p>
								{/if}
							</td>
							<td class="px-4 py-3 text-xs text-[var(--text-muted)]"
								>{formatLeadDate(lead.created_at)}</td
							>
						</tr>
					{:else}
						<tr
							><td colspan="6" class="px-4 py-8 text-center text-sm text-[var(--text-muted)]"
								>No leads match. New extension captures appear here live.</td
							></tr
						>
					{/each}
				</tbody>
			</table>
		</div>
	</div>
</div>

<!-- Detail modal -->
{#if selected}
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<div
		class="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm"
		onclick={closeModal}
		onkeydown={(e) => {
			if (e.key === 'Escape') closeModal();
		}}
	>
		<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
		<div
			bind:this={dialogEl}
			tabindex="-1"
			class="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-xl focus:outline-none"
			role="dialog"
			aria-modal="true"
			aria-label="Lead details"
			onclick={(e) => e.stopPropagation()}
			onkeydown={(e) => e.stopPropagation()}
		>
			<div class="flex items-start justify-between border-b border-[var(--border)] px-6 py-5">
				<div class="flex items-center gap-3">
					<span
						class="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--brand-muted)] text-sm font-bold text-[var(--brand)]"
						>{leadInitials(selected.business_name)}</span
					>
					<div>
						<h3 class="text-lg font-bold text-[var(--text-primary)]">{displayName(selected)}</h3>
						{#if selected.business_category}<p class="text-sm text-[var(--text-muted)]">
								{selected.business_category}
							</p>{/if}
					</div>
				</div>
				<button
					type="button"
					onclick={closeModal}
					class="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--surface)]"
					aria-label="Close"
				>
					<svg class="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"
						><path
							stroke-linecap="round"
							stroke-linejoin="round"
							stroke-width="2"
							d="M6 18L18 6M6 6l12 12"
						/></svg
					>
				</button>
			</div>

			<div class="space-y-5 px-6 py-5">
				<!-- Contact info (extension-owned, read-only) -->
				<div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
					<div class="rounded-xl bg-[var(--surface)] p-3.5">
						<p class="text-xs font-medium text-[var(--text-muted)]">Email</p>
						<p class="mt-0.5 text-sm font-semibold break-all text-[var(--text-primary)]">
							{selected.email ?? '—'}{#if selected.email_status}
								<span
									class="ml-1 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600"
									>{selected.email_status}</span
								>{/if}
						</p>
					</div>
					<div class="rounded-xl bg-[var(--surface)] p-3.5">
						<p class="text-xs font-medium text-[var(--text-muted)]">Phone</p>
						<p class="mt-0.5 text-sm font-semibold text-[var(--text-primary)]">
							{selected.phone_number ?? '—'}
						</p>
					</div>
					<div class="rounded-xl bg-[var(--surface)] p-3.5">
						<p class="text-xs font-medium text-[var(--text-muted)]">Website</p>
						{#if selected.website_url}
							<a
								href={selected.website_url}
								target="_blank"
								rel="noopener noreferrer"
								class="mt-0.5 block truncate text-sm font-semibold text-[var(--brand)] hover:underline"
								>{selected.website_url}</a
							>
						{:else}<p class="mt-0.5 text-sm font-semibold text-[var(--text-primary)]">—</p>{/if}
					</div>
					<div class="rounded-xl bg-[var(--surface)] p-3.5">
						<p class="text-xs font-medium text-[var(--text-muted)]">Location</p>
						<p class="mt-0.5 text-sm font-semibold text-[var(--text-primary)]">
							{locationLabel(selected)}
						</p>
					</div>
				</div>

				<div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
					<div class="rounded-xl bg-[var(--surface)] p-3.5">
						<p class="text-xs font-medium text-[var(--text-muted)]">Source</p>
						<p class="mt-0.5 text-sm font-semibold text-[var(--text-primary)]">
							{selected.source_platform ?? '—'}{#if selected.collection_method}
								<span class="font-normal text-[var(--text-muted)]"
									>· {selected.collection_method}</span
								>{/if}
						</p>
						{#if selected.source_url}<a
								href={selected.source_url}
								target="_blank"
								rel="noopener noreferrer"
								class="mt-1 block text-xs break-all text-[var(--brand)] hover:underline"
								>{selected.source_url}</a
							>{/if}
					</div>
					<div class="rounded-xl bg-[var(--surface)] p-3.5">
						<p class="text-xs font-medium text-[var(--text-muted)]">Consent</p>
						{#if selected.unsubscribed_at}
							<p class="mt-0.5 text-sm font-semibold text-red-600">Unsubscribed</p>
						{:else if selected.marketing_consent}
							<p class="mt-0.5 text-sm font-semibold text-emerald-600">
								Consented{#if selected.consent_source}
									<span class="font-normal text-[var(--text-muted)]"
										>· {selected.consent_source}</span
									>{/if}
							</p>
						{:else}
							<p class="mt-0.5 text-sm font-semibold text-amber-600">
								No marketing consent — do not bulk-email
							</p>
						{/if}
						{#if selected.lead_status}<p class="mt-1 text-xs text-[var(--text-muted)]">
								Lead: {selected.lead_status}
							</p>{/if}
					</div>
				</div>

				{#if selected.notes}
					<div class="rounded-xl bg-[var(--surface)] p-3.5">
						<p class="text-xs font-medium text-[var(--text-muted)]">Capture notes</p>
						<p class="mt-1 text-sm whitespace-pre-wrap text-[var(--text-secondary)]">
							{selected.notes}
						</p>
					</div>
				{/if}

				<!-- BizOne-owned outreach tracking -->
				<div class="rounded-2xl border border-[var(--border)] p-4">
					<p class="mb-1 text-xs font-semibold tracking-wider text-[var(--text-muted)] uppercase">
						Outreach tracking
					</p>
					<div class="flex flex-wrap items-center gap-2 text-sm">
						<span
							class="rounded-full px-2.5 py-1 text-xs font-medium {contactStatusColor(
								selected.contact_status
							)}">{selected.contact_status ?? 'Not Contacted'}</span
						>
						{#if selected.contact_count != null && selected.contact_count > 0}
							<span class="text-xs text-[var(--text-muted)]"
								>{selected.contact_count} outreach{selected.contact_count === 1
									? ''
									: 'es'}{#if selected.last_contacted_at}
									· last {formatLeadDate(
										selected.last_contacted_at
									)}{/if}{#if selected.last_contact_channel}
									via {channelLabel(selected.last_contact_channel)}{/if}</span
							>
						{:else}
							<span class="text-xs text-[var(--text-muted)]">No outreach logged yet</span>
						{/if}
					</div>
					{#if canTrack}
						<div class="mt-3 flex flex-wrap gap-2">
							{#each CONTACT_CHANNELS as c}
								<form
									method="POST"
									action="?/logContact"
									use:enhance={() => {
										busy = `log-${c.id}`;
										return async ({ update }) => {
											await update();
											busy = null;
										};
									}}
								>
									<input type="hidden" name="id" value={selected.id} />
									<input type="hidden" name="channel" value={c.id} />
									<button
										type="submit"
										disabled={busy !== null}
										class="rounded-xl bg-[var(--brand)] px-4 py-2 text-xs font-semibold text-white hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-60"
									>
										{busy === `log-${c.id}` ? 'Logging…' : `Log ${c.label}`}
									</button>
								</form>
							{/each}
							<form
								method="POST"
								action="?/setContactStatus"
								use:enhance={() => {
									busy = 'status';
									return async ({ update }) => {
										await update();
										busy = null;
									};
								}}
								class="flex items-center gap-2"
							>
								<input type="hidden" name="id" value={selected.id} />
								<select
									name="status"
									disabled={busy !== null}
									class="rounded-xl border border-[var(--border)] bg-white px-3 py-2 text-xs disabled:opacity-60"
									aria-label="Set contact status"
								>
									{#each CONTACT_STATUSES as s}
										<option value={s} selected={(selected.contact_status ?? 'Not Contacted') === s}
											>{s}</option
										>
									{/each}
								</select>
								<button
									type="submit"
									disabled={busy !== null}
									class="rounded-xl border border-[var(--border)] bg-white px-4 py-2 text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--surface)] disabled:cursor-not-allowed disabled:opacity-60"
								>
									{busy === 'status' ? 'Saving…' : 'Set status'}
								</button>
							</form>
						</div>
					{:else}
						<p class="mt-3 text-xs text-[var(--text-muted)]">
							Your role can view leads but not log outreach.
						</p>
					{/if}
				</div>

				<p class="text-xs text-[var(--text-muted)]">
					Captured {formatLeadDate(
						selected.created_at
					)}{#if selected.updated_at && selected.updated_at !== selected.created_at}
						· enriched {formatLeadDate(selected.updated_at)}{/if}
				</p>
			</div>
		</div>
	</div>
{/if}

<!-- Lead generator modal (no-extension alternative, Geoapify-powered) -->
{#if genOpen}
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<div
		class="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm"
		onclick={closeGenerate}
		onkeydown={(e) => {
			if (e.key === 'Escape') closeGenerate();
		}}
	>
		<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
		<div
			tabindex="-1"
			class="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white shadow-xl focus:outline-none"
			role="dialog"
			aria-modal="true"
			aria-label="Find leads"
			onclick={(e) => e.stopPropagation()}
			onkeydown={(e) => e.stopPropagation()}
		>
			<div class="flex items-start justify-between border-b border-[var(--border)] px-6 py-5">
				<div>
					<h3 class="text-lg font-bold text-[var(--text-primary)]">Find leads</h3>
					<p class="mt-1 text-sm text-[var(--text-muted)]">
						Generate business leads by location — no extension needed. Results are tagged to this
						organisation and deduplicated automatically.
					</p>
				</div>
				<button
					type="button"
					onclick={closeGenerate}
					class="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--surface)]"
					aria-label="Close"
				>
					<svg class="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"
						><path
							stroke-linecap="round"
							stroke-linejoin="round"
							stroke-width="2"
							d="M6 18L18 6M6 6l12 12"
						/></svg
					>
				</button>
			</div>
			<form onsubmit={submitGenerate} class="space-y-4 px-6 py-5">
				<div>
					<label
						for="gen-location"
						class="mb-1 block text-sm font-medium text-[var(--text-primary)]">Location</label
					>
					<input
						id="gen-location"
						type="text"
						bind:value={genLocation}
						required
						maxlength="200"
						placeholder="e.g. Ikeja, Lagos"
						class="w-full rounded-xl border border-[var(--border)] px-3 py-2.5 text-sm"
					/>
				</div>
				<div class="grid gap-4 sm:grid-cols-2">
					<div>
						<label
							for="gen-category"
							class="mb-1 block text-sm font-medium text-[var(--text-primary)]">Business type</label
						>
						<select
							id="gen-category"
							bind:value={genCategory}
							class="w-full rounded-xl border border-[var(--border)] px-3 py-2.5 text-sm"
						>
							{#each GEN_CATEGORIES as c}
								<option value={c.value}>{c.label}</option>
							{/each}
						</select>
					</div>
					<div>
						<label
							for="gen-radius"
							class="mb-1 block text-sm font-medium text-[var(--text-primary)]"
							>Radius (km, max 50)</label
						>
						<input
							id="gen-radius"
							type="number"
							bind:value={genRadius}
							min="1"
							max="50"
							class="w-full rounded-xl border border-[var(--border)] px-3 py-2.5 text-sm"
						/>
					</div>
				</div>
				{#if genError}
					<p class="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{genError}</p>
				{/if}
				{#if genResult}
					<p class="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{genResult}</p>
				{/if}
				<div class="flex justify-end gap-2">
					<button
						type="button"
						onclick={closeGenerate}
						class="rounded-xl border border-[var(--border)] px-4 py-2 text-sm font-medium hover:bg-[var(--surface)]"
						>Close</button
					>
					<button
						type="submit"
						disabled={genBusy || !genLocation.trim()}
						class="rounded-xl bg-[var(--brand)] px-4 py-2 text-sm font-semibold text-white hover:opacity-95 disabled:opacity-60"
					>
						{genBusy ? 'Searching…' : 'Generate leads'}
					</button>
				</div>
			</form>
		</div>
	</div>
{/if}
