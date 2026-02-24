<script lang="ts">
	interface Props {
		lines?: number;
	}

	let { lines = 3 }: Props = $props();
</script>

<div class="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)] p-6 shadow-[var(--shadow)]">
	<div class="h-4 w-24 animate-pulse rounded-lg bg-[var(--brand-muted)]"></div>
	<div class="mt-3 h-8 w-32 animate-pulse rounded-lg bg-[var(--brand-muted)]" style="animation-delay: 50ms;"></div>
	{#each Array(Math.max(0, lines - 2)) as _, i}
		<div class="mt-2 h-3 w-full max-w-[200px] animate-pulse rounded bg-[var(--brand-muted)]" style="animation-delay: {100 + 50 * i}ms;"></div>
	{/each}
</div>
