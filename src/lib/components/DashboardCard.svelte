<script lang="ts">
	interface Props {
		title: string;
		value?: string | number;
		subtitle?: string;
		href?: string;
		loading?: boolean;
	}

	let { title, value = '—', subtitle, href, loading = false }: Props = $props();
</script>

{#if href}
	<a
		href={href}
		class="dashboard-card group block min-w-0 overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)] transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[var(--shadow-lg)]"
		style="box-shadow: var(--shadow);"
	>
		<div class="relative p-4 sm:p-6">
			<div
				class="absolute inset-0 opacity-[0.03] transition-opacity group-hover:opacity-[0.06]"
				style="background: linear-gradient(135deg, var(--brand) 0%, var(--brand-light) 100%);"
			></div>
			<div class="relative min-w-0">
				<p class="text-xs font-medium uppercase tracking-wider text-[var(--text-muted)] sm:text-sm">{title}</p>
				{#if loading}
					<div class="mt-2 h-9 w-28 animate-pulse rounded-lg bg-[var(--brand-muted)]"></div>
				{:else}
					<p class="mt-2 truncate text-xl font-bold tracking-tight text-[var(--text-primary)] tabular-nums sm:text-2xl">{value}</p>
				{/if}
				{#if subtitle}
					<p class="mt-1 text-xs text-[var(--text-muted)]">{subtitle}</p>
				{/if}
				<span class="mt-2 inline-flex items-center text-sm font-medium text-[var(--brand)] opacity-0 transition-opacity group-hover:opacity-100">
					View
					<svg class="ml-1 h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7" /></svg>
				</span>
			</div>
		</div>
	</a>
{:else}
	<div
		class="dashboard-card group block min-w-0 overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)]"
		style="box-shadow: var(--shadow);"
	>
		<div class="relative p-4 sm:p-6">
			<div
				class="absolute inset-0 opacity-[0.03] transition-opacity group-hover:opacity-[0.06]"
				style="background: linear-gradient(135deg, var(--brand) 0%, var(--brand-light) 100%);"
			></div>
			<div class="relative min-w-0">
				<p class="text-xs font-medium uppercase tracking-wider text-[var(--text-muted)] sm:text-sm">{title}</p>
				{#if loading}
					<div class="mt-2 h-9 w-28 animate-pulse rounded-lg bg-[var(--brand-muted)]"></div>
				{:else}
					<p class="mt-2 truncate text-xl font-bold tracking-tight text-[var(--text-primary)] tabular-nums sm:text-2xl">{value}</p>
				{/if}
				{#if subtitle}
					<p class="mt-1 text-xs text-[var(--text-muted)]">{subtitle}</p>
				{/if}
			</div>
		</div>
	</div>
{/if}
