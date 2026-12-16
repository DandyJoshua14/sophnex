<script lang="ts">
	// Dark mode toggle. Theme is applied pre-paint by the inline script in
	// app.html (localStorage `bizone-theme`, else prefers-color-scheme);
	// this button flips it and persists the choice.
	let dark = $state(
		typeof document !== 'undefined' && document.documentElement.dataset.theme === 'dark'
	);

	function toggle() {
		dark = !dark;
		const root = document.documentElement;
		if (dark) root.dataset.theme = 'dark';
		else delete root.dataset.theme;
		try {
			localStorage.setItem('bizone-theme', dark ? 'dark' : 'light');
		} catch {
			/* private mode — theme still applies for this session */
		}
	}
</script>

<button
	type="button"
	onclick={toggle}
	aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
	title={dark ? 'Switch to light mode' : 'Switch to dark mode'}
	class="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--text-secondary)] shadow-[var(--shadow-sm)] transition-[var(--transition)] hover:text-[var(--brand)]"
>
	{#if dark}
		<svg class="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"
			><path
				stroke-linecap="round"
				stroke-linejoin="round"
				stroke-width="2"
				d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z"
			/></svg
		>
	{:else}
		<svg class="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"
			><path
				stroke-linecap="round"
				stroke-linejoin="round"
				stroke-width="2"
				d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z"
			/></svg
		>
	{/if}
</button>
