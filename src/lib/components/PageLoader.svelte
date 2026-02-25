<script lang="ts">
	interface Props {
		/** Optional message below the spinner */
		message?: string;
		/** Size: 'sm' | 'md' | 'lg' */
		size?: 'sm' | 'md' | 'lg';
	}

	let { message = 'Loading…', size = 'md' }: Props = $props();

	const sizeClasses = $derived({
		sm: 'h-6 w-6 border-2',
		md: 'h-10 w-10 border-2',
		lg: 'h-14 w-14 border-[3px]'
	}[size]);
</script>

<div class="flex flex-col items-center justify-center gap-4" role="status" aria-live="polite" aria-label="Loading">
	<div
		class="animate-spin rounded-full border-[var(--border)] border-t-[var(--brand)] {sizeClasses}"
		style="animation-duration: 0.8s;"
	></div>
	{#if message}
		<p class="text-sm font-medium text-[var(--text-muted)]">{message}</p>
	{/if}
</div>
