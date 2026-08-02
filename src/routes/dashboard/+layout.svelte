<script lang="ts">
	import { page, navigating } from '$app/stores';
	import { fly } from 'svelte/transition';
	import Toast from '$lib/components/Toast.svelte';
	import PageLoader from '$lib/components/PageLoader.svelte';

	let { data, children } = $props();
	let sidebarOpen = $state(true);
	let mobileMenuOpen = $state(false);
	let userMenuOpen = $state(false);

	const navItems = [
		{ href: '/dashboard', label: 'Overview', icon: 'chart' },
		{ href: '/dashboard/invoices', label: 'Invoices', icon: 'file' },
		{ href: '/dashboard/payments', label: 'Payments', icon: 'payment' },
		{ href: '/dashboard/projects', label: 'Projects', icon: 'folder' },
		{ href: '/dashboard/staff', label: 'Staff', icon: 'users' },
		{ href: '/dashboard/events', label: 'Events', icon: 'calendar' }
	];

	function isActive(href: string) {
		if (href === '/dashboard') return $page.url.pathname === '/dashboard';
		return $page.url.pathname.startsWith(href);
	}

</script>

<div class="flex min-h-screen bg-[var(--surface)]">
	<!-- Sidebar - fixed, does not scroll with page -->
	<aside
		class="dashboard-sidebar fixed inset-y-0 left-0 z-40 flex flex-col transition-all duration-300 ease-out {sidebarOpen ? 'w-64' : 'w-0 overflow-hidden lg:w-20'} {mobileMenuOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}"
		style="background: linear-gradient(180deg, var(--brand-dark) 0%, var(--brand) 40%, var(--brand-light) 100%); box-shadow: 4px 0 24px rgb(9 1 56 / 0.15);"
	>
		<!-- Logo header: light background so dark logo is visible -->
		<div class="flex h-14 shrink-0 items-center justify-between border-b border-white/10 px-3 sm:h-16 sm:px-4" style="padding-left: max(0.75rem, env(safe-area-inset-left));">
			<a href="/dashboard" class="flex items-center overflow-hidden rounded-lg bg-white/95 px-2 py-1.5" aria-label="Sophnex Solutions – Dashboard">
				<img src="/logo.png" alt="Sophnex Solutions" class="h-8 w-auto shrink-0 object-contain object-left" width="120" height="32" />
			</a>
			<button
				type="button"
				onclick={() => (mobileMenuOpen = false)}
				class="rounded-lg p-2 text-white/70 hover:bg-white/10 hover:text-white lg:hidden"
				aria-label="Close menu"
			>
				<svg class="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" /></svg>
			</button>
		</div>

		<nav class="flex-1 space-y-0.5 overflow-y-auto p-3">
			{#each navItems as item}
				<a
					href={item.href}
					class="dashboard-nav-item flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-200 {isActive(item.href)
						? 'bg-white/15 text-white shadow-lg'
						: 'text-white/80 hover:bg-white/10 hover:text-white'}"
				>
					<span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg {isActive(item.href) ? 'bg-white/20' : 'bg-white/5'} text-white/90">
						{#if item.icon === 'chart'}
							<svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" /></svg>
						{:else if item.icon === 'file'}
							<svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
						{:else if item.icon === 'payment'}
							<svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2h-2m-4-1v8" /></svg>
						{:else if item.icon === 'folder'}
							<svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" /></svg>
						{:else if item.icon === 'users'}
							<svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" /></svg>
						{:else}
							<svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
						{/if}
					</span>
					{#if sidebarOpen}
						<span class="truncate">{item.label}</span>
					{/if}
				</a>
			{/each}
		</nav>
	</aside>

	{#if mobileMenuOpen}
		<button
			type="button"
			class="fixed inset-0 z-30 bg-black/40 backdrop-blur-sm lg:hidden"
			aria-label="Close menu"
			onclick={() => (mobileMenuOpen = false)}
		></button>
	{/if}

	<!-- Main content: margin-left so it sits beside fixed sidebar on desktop. When user menu is open, raise stacking context so dropdown is above overlay -->
	<div class="flex min-w-0 flex-1 flex-col lg:ml-64 {userMenuOpen ? 'relative z-[50]' : ''}">
		<!-- Header with user dropdown -->
		<header
			class="sticky top-0 z-20 flex h-14 min-h-[3.5rem] items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface-elevated)] px-3 shadow-[var(--shadow-sm)] sm:h-16 sm:px-4"
			style="background: linear-gradient(90deg, var(--surface-elevated) 0%, rgba(248,250,252,0.98) 100%); padding-left: max(0.75rem, env(safe-area-inset-left)); padding-right: max(0.75rem, env(safe-area-inset-right));"
		>
			<button
				type="button"
				onclick={() => (mobileMenuOpen = true)}
				class="min-h-[44px] min-w-[44px] rounded-xl p-2.5 text-[var(--text-secondary)] transition-[var(--transition)] hover:bg-[var(--brand-muted)] hover:text-[var(--brand)] lg:hidden"
				aria-label="Open menu"
			>
				<svg class="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 6h16M4 12h16M4 18h16" /></svg>
			</button>
			<div class="min-w-0 flex-1 lg:flex-none"></div>

			<div class="relative flex min-w-0 shrink-0 items-center gap-2 sm:gap-3">
				{#if data.user}
					<button
						type="button"
						onclick={() => (userMenuOpen = !userMenuOpen)}
						class="flex min-h-[44px] items-center gap-2 rounded-xl border border-[var(--border)] bg-white px-2 py-2 shadow-[var(--shadow-sm)] transition-[var(--transition)] hover:border-[var(--brand)]/30 hover:shadow-[var(--shadow)] sm:px-3"
						aria-expanded={userMenuOpen}
						aria-haspopup="true"
					>
						<div class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-sm font-semibold text-white" style="background: linear-gradient(135deg, var(--brand) 0%, var(--brand-light) 100%);">
							{(data.user.name || data.user.email || 'U').slice(0, 1).toUpperCase()}
						</div>
						<span class="hidden max-w-[120px] truncate text-sm font-medium text-[var(--text-primary)] sm:inline-block md:max-w-[140px]">{data.user.name || data.user.email}</span>
						<svg class="h-4 w-4 text-[var(--text-muted)] transition-transform {userMenuOpen ? 'rotate-180' : ''}" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7" /></svg>
					</button>
					{#if userMenuOpen}
						<div class="absolute right-0 top-full z-[50] mt-2 w-56 rounded-xl border border-[var(--border)] bg-white py-1 shadow-[var(--shadow-lg)]">
							<div class="border-b border-[var(--border)] px-4 py-2">
								<p class="truncate text-sm font-medium text-[var(--text-primary)]">{data.user.name || 'User'}</p>
								<p class="truncate text-xs text-[var(--text-muted)]">{data.user.email}</p>
							</div>
							<a
								href="/logout"
								class="flex w-full items-center gap-2 px-4 py-2 text-left text-sm text-red-600 transition-[var(--transition)] hover:bg-red-50"
							>
								<svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" /></svg>
								Sign out
							</a>
						</div>
					{/if}
				{:else}
					<div class="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--brand-muted)]">
						<div class="h-4 w-4 animate-spin rounded-full border-2 border-[var(--brand)] border-t-transparent"></div>
					</div>
				{/if}
			</div>
		</header>

		<main class="min-w-0 flex-1 p-3 sm:p-4 md:p-6">
			{#if $navigating}
				<div class="flex min-h-[50vh] flex-1 items-center justify-center py-12" role="region" aria-label="Loading">
					<PageLoader message="Loading…" size="lg" />
				</div>
			{:else}
				{#key $page.url.pathname}
					<div in:fly={{ duration: 200, y: 6 }} out:fly={{ duration: 150, y: -4 }} class="min-h-0">
						{@render children()}
					</div>
				{/key}
			{/if}
		</main>
	</div>
</div>

<!-- Close user menu on outside click (above header so clicking anywhere closes it) -->
{#if userMenuOpen}
	<button
		type="button"
		class="fixed inset-0 z-[45]"
		aria-label="Close user menu"
		onclick={() => (userMenuOpen = false)}
	></button>
{/if}

<Toast />
