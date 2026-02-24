<script lang="ts">
	interface Props {
		title: string;
		description?: string;
		actionLabel?: string;
		actionHref?: string;
		icon?: 'inbox' | 'doc' | 'payment' | 'folder' | 'users';
	}

	let { title, description = 'Get started by creating your first item.', actionLabel, actionHref, icon = 'inbox' }: Props = $props();
</script>

<div class="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface)]/50 py-16 px-6 text-center">
	<div
		class="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl opacity-90"
		style="background: linear-gradient(135deg, var(--brand-muted) 0%, rgba(9,1,56,0.04) 100%);"
	>
		{#if icon === 'doc'}
			<svg class="h-8 w-8 text-[var(--brand)]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
		{:else if icon === 'payment'}
			<svg class="h-8 w-8 text-[var(--brand)]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2h-2m-4-1v8" /></svg>
		{:else if icon === 'folder'}
			<svg class="h-8 w-8 text-[var(--brand)]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" /></svg>
		{:else if icon === 'users'}
			<svg class="h-8 w-8 text-[var(--brand)]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" /></svg>
		{:else}
			<svg class="h-8 w-8 text-[var(--brand)]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4" /></svg>
		{/if}
	</div>
	<h3 class="text-lg font-semibold text-[var(--text-primary)]">{title}</h3>
	<p class="mt-1 max-w-sm text-sm text-[var(--text-muted)]">{description}</p>
	{#if actionLabel && actionHref}
		<a
			href={actionHref}
			class="mt-4 inline-flex items-center rounded-xl px-4 py-2.5 text-sm font-semibold text-white shadow-[var(--shadow)] transition-[var(--transition)] hover:opacity-95"
			style="background: linear-gradient(135deg, var(--brand) 0%, var(--brand-light) 100%);"
		>
			{actionLabel}
		</a>
	{/if}
</div>
