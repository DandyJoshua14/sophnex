<script lang="ts">
	import { navigating } from '$app/stores';
	import './layout.css';
	import favicon from '$lib/assets/favicon.svg';

	let { children } = $props();
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
	<link rel="preconnect" href="https://fonts.googleapis.com" />
	<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin="anonymous" />
	<link
		href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Space+Grotesk:wght@500;600;700&display=swap"
		rel="stylesheet"
	/>
</svelte:head>

{#if $navigating}
	<div
		class="fixed top-0 right-0 left-0 z-[100] h-0.5 overflow-hidden bg-[var(--brand-muted)]"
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
