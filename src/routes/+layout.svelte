<script lang="ts">
	import { navigating } from '$app/stores';
	import './layout.css';
	import favicon from '$lib/assets/favicon.svg';

	let { children } = $props();
</script>

<svelte:head><link rel="icon" href={favicon} /></svelte:head>

{#if $navigating}
	<div
		class="fixed left-0 right-0 top-0 z-[100] h-0.5 overflow-hidden bg-[var(--brand-muted)]"
		role="progressbar"
		aria-label="Page loading"
		aria-valuetext="Loading"
	>
		<div
			class="h-full w-1/3 bg-[var(--brand)]"
			style="animation: nav-progress 1.2s ease-in-out infinite;"
		></div>
	</div>
{/if}

{@render children()}
