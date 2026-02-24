<script lang="ts">
	interface Props {
		active: string;
		projectId: string;
	}
	let { active, projectId }: Props = $props();
	const tabs = [
		{ id: 'overview', label: 'Overview', icon: 'chart' },
		{ id: 'team', label: 'Team', icon: 'users' },
		{ id: 'tasks', label: 'Tasks', icon: 'check' },
		{ id: 'expenses', label: 'Expenses', icon: 'receipt' },
		{ id: 'calls', label: 'Calls', icon: 'phone' },
		{ id: 'financials', label: 'Financials', icon: 'currency' }
	];
</script>

<nav class="flex flex-wrap gap-1 border-b border-[var(--border)] bg-[var(--surface-elevated)]/80 px-1" aria-label="Project tabs">
	{#each tabs as tab}
		<a
			href="?tab={tab.id}"
			class="rounded-t-lg px-4 py-3 text-sm font-medium transition-[var(--transition)] {active === tab.id
				? 'border-b-2 border-[var(--brand)] text-[var(--brand)]'
				: 'text-[var(--text-muted)] hover:bg-[var(--brand-muted)] hover:text-[var(--text-primary)]'}"
		>
			{#if tab.icon === 'chart'}
				<svg class="mr-1.5 inline-block h-4 w-4 align-middle" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2h-2m-4-1v8" /></svg>
			{:else if tab.icon === 'users'}
				<svg class="mr-1.5 inline-block h-4 w-4 align-middle" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" /></svg>
			{:else if tab.icon === 'check'}
				<svg class="mr-1.5 inline-block h-4 w-4 align-middle" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" /></svg>
			{:else if tab.icon === 'receipt'}
				<svg class="mr-1.5 inline-block h-4 w-4 align-middle" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 14l6-6m-5.5.5h.01m4.99 5h.01M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16l3.5-2 3.5 2 3.5-2 3.5 2z" /></svg>
			{:else if tab.icon === 'phone'}
				<svg class="mr-1.5 inline-block h-4 w-4 align-middle" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" /></svg>
			{:else if tab.icon === 'currency'}
				<svg class="mr-1.5 inline-block h-4 w-4 align-middle" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
			{/if}
			{tab.label}
		</a>
	{/each}
</nav>
