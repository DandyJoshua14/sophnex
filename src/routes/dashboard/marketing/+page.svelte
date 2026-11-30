<script lang="ts">
	import { enhance } from '$app/forms';
	import { page } from '$app/stores';
	import LeadsTab from './LeadsTab.svelte';

	let { data, form } = $props();

	type TabId = 'leads' | 'emails' | 'contacts' | 'providers';
	const TAB_IDS: TabId[] = ['leads', 'emails', 'contacts', 'providers'];
	let activeTab = $state<TabId>('leads');

	// Keep the active tab in sync with sidebar deep-links (?tab=...).
	$effect(() => {
		const t = $page.url.searchParams.get('tab') as TabId | null;
		if (t && TAB_IDS.includes(t)) activeTab = t;
	});

	const providers = [
		{ id: 'mailchimp', name: 'Mailchimp', desc: 'Email campaigns and audience lists.' },
		{ id: 'brevo', name: 'Brevo', desc: 'Email + SMS marketing automation.' },
		{ id: 'make', name: 'Make', desc: 'No-code automations across your stack.' },
		{ id: 'resend', name: 'Resend', desc: 'Transactional email (already used for event emails).' }
	];
</script>

<svelte:head>
	<title>Marketing – Dashboard</title>
</svelte:head>

<div class="mx-auto max-w-5xl">
	<h1 class="text-2xl font-bold text-[var(--text-primary)]">Marketing</h1>
	<p class="mt-1 text-sm text-[var(--text-muted)]">
		Leads captured by the extension, plus your connected marketing platforms.
	</p>

	{#if form?.error}
		<div class="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{form.error}</div>
	{/if}
	{#if form?.success}
		<div class="mt-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
			{form.success}
		</div>
	{/if}

	<!-- Tabs -->
	<div
		data-tour="marketing-tabs"
		class="mt-6 flex gap-1 overflow-x-auto rounded-xl border border-[var(--border)] bg-white p-1"
	>
		{#each [{ id: 'leads', label: `Leads (${(data.leads ?? []).length})` }, { id: 'emails', label: 'Emails' }, { id: 'contacts', label: 'Contacts' }, { id: 'providers', label: 'Providers' }] as tab}
			<button
				type="button"
				onclick={() => (activeTab = tab.id as typeof activeTab)}
				class="flex-1 rounded-lg px-4 py-2 text-sm font-medium whitespace-nowrap transition-all {activeTab ===
				tab.id
					? 'bg-[var(--brand)] text-white shadow-sm'
					: 'text-[var(--text-secondary)] hover:bg-[var(--surface)]'}"
			>
				{tab.label}
			</button>
		{/each}
	</div>

	{#if activeTab === 'leads'}
		<div class="mt-6" data-tour="leads-panel">
			{#if data.leadsError}
				<div
					class="rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm text-amber-800"
				>
					{data.leadsError}
				</div>
			{:else}
				<LeadsTab leads={data.leads ?? []} canTrack={!!data.canTrack} orgId={data.orgId ?? null} />
			{/if}
			<p class="mt-4 text-xs text-[var(--text-muted)]">
				Leads are captured by the lead collector extension into your shared lead list. The dashboard
				only updates outreach tracking — contact details stay exactly as collected.
			</p>
		</div>
	{:else if activeTab === 'emails'}
		<div
			class="mt-6 rounded-2xl border border-dashed border-[var(--border)] bg-white px-6 py-12 text-center"
		>
			<p class="text-sm font-semibold text-[var(--text-primary)]">Email outreach is coming soon</p>
			<p class="mx-auto mt-2 max-w-md text-sm text-[var(--text-muted)]">
				Research a lead, generate a personalised draft, review and approve it — and only then send
				it. Nothing is ever sent automatically.
			</p>
		</div>
	{:else if activeTab === 'contacts'}
		<div
			class="mt-6 rounded-2xl border border-dashed border-[var(--border)] bg-white px-6 py-12 text-center"
		>
			<p class="text-sm font-semibold text-[var(--text-primary)]">Contacts are coming soon</p>
			<p class="mx-auto mt-2 max-w-md text-sm text-[var(--text-muted)]">
				Keep track of the people you've called, emailed and met, with follow-ups per contact. For
				now, log outreach directly on any lead in the Leads tab.
			</p>
		</div>
	{:else}
		<p class="mt-6 text-sm text-[var(--text-muted)]">
			Connect your marketing platforms. v1 tracks connection status — real OAuth / API-key flows
			plug into each card next.
		</p>
		<div class="mt-4 grid gap-4 sm:grid-cols-2">
			{#each providers as p}
				{@const status = data.connections?.[p.id] ?? 'disconnected'}
				{@const connected = status === 'connected'}
				<div class="rounded-2xl border border-[var(--border)] bg-white p-6">
					<div class="flex items-start justify-between gap-3">
						<div class="flex items-center gap-3">
							<div
								class="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--brand-muted)] text-base font-bold text-[var(--brand)]"
							>
								{p.name.slice(0, 1)}
							</div>
							<div>
								<p class="text-sm font-semibold text-[var(--text-primary)]">{p.name}</p>
								<p class="text-xs text-[var(--text-muted)]">{p.desc}</p>
							</div>
						</div>
						<span
							class="rounded-full px-2 py-0.5 text-[11px] font-medium {connected
								? 'bg-emerald-100 text-emerald-700'
								: 'bg-slate-100 text-slate-600'}"
						>
							{connected ? 'Connected' : 'Not connected'}
						</span>
					</div>
					<form method="POST" action="?/toggle" use:enhance class="mt-4">
						<input type="hidden" name="provider" value={p.id} />
						<button
							type="submit"
							class="w-full rounded-xl px-4 py-2.5 text-sm font-semibold transition-[var(--transition)] {connected
								? 'border border-[var(--border)] text-[var(--text-secondary)] hover:bg-[var(--surface)]'
								: 'text-white hover:opacity-95'}"
							style={connected
								? ''
								: 'background: linear-gradient(135deg, var(--brand) 0%, var(--brand-light) 100%);'}
						>
							{connected ? 'Disconnect' : 'Connect'}
						</button>
					</form>
					<p class="mt-2 text-[11px] text-[var(--text-muted)]">
						TODO: implement {p.name} OAuth / API-key connection.
					</p>
				</div>
			{/each}
		</div>
	{/if}
</div>
