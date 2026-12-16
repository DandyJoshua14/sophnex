<script lang="ts">
	import { navigating } from '$app/stores';
	import { onMount } from 'svelte';
	import './layout.css';

	let { children } = $props();

	// Boot splash: branded overlay shown briefly on first load, then fades.
	// (Root layout mounts once per full load — client navigations skip it.)
	let splashVisible = $state(true);
	let splashFade = $state(false);
	onMount(() => {
		const t1 = setTimeout(() => (splashFade = true), 750);
		const t2 = setTimeout(() => (splashVisible = false), 1250);
		if (import.meta.env.PROD && 'serviceWorker' in navigator) {
			navigator.serviceWorker.register('/sw.js').catch(() => {});
		}
		return () => {
			clearTimeout(t1);
			clearTimeout(t2);
		};
	});
</script>

<svelte:head>
	<link rel="preconnect" href="https://fonts.googleapis.com" />
	<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin="anonymous" />
	<link
		href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Space+Grotesk:wght@500;600;700&display=swap"
		rel="stylesheet"
	/>
</svelte:head>

{#if splashVisible}
	<div class="splash" class:splash-hide={splashFade} aria-hidden="true">
		<img src="/logo.svg" alt="" class="splash-logo" width="96" height="96" />
		<p class="splash-name">Biz<span>One</span></p>
		<div class="splash-bar"></div>
	</div>
{/if}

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
