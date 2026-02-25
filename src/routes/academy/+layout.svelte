<script lang="ts">
	import { page, navigating } from '$app/stores';
	import { fly } from 'svelte/transition';
	import { createClient } from '$lib/supabase/client';
	import './academy.css';

	let { data, children } = $props();
	let sidebarOpen = $state(true);
	let mobileMenuOpen = $state(false);
	let userMenuOpen = $state(false);

	const isPublicRegister = $derived($page.url.pathname === '/academy/register');

	const navItems = [
		{ href: '/academy/dashboard', label: 'Dashboard', icon: 'chart' },
		{ href: '/academy/students', label: 'Students', icon: 'users' },
		{ href: '/academy/courses', label: 'Courses', icon: 'book' },
		{ href: '/academy/verify', label: 'Verify QR', icon: 'scan' }
	];

	function isActive(href: string) {
		if (href === '/academy/dashboard') return $page.url.pathname === '/academy/dashboard';
		return $page.url.pathname.startsWith(href);
	}

	async function logout() {
		const supabase = createClient();
		await supabase.auth.signOut();
		// Full redirect so server sees cleared auth cookies
		window.location.href = '/login';
	}
</script>

<svelte:head>
	<link rel="preconnect" href="https://fonts.googleapis.com" />
	<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin="anonymous" />
	<link href="https://fonts.googleapis.com/css2?family=Exo+2:ital,wght@0,400;0,600;0,700;1,400&family=Lato:ital,wght@0,400;0,700;1,400&display=swap" rel="stylesheet" />
</svelte:head>

<div class="academy-theme flex min-h-screen bg-[var(--academy-navy)]">
	{#if isPublicRegister}
		<main class="min-w-0 flex-1 p-4">
			{@render children()}
		</main>
	{:else}
	<aside
		class="fixed inset-y-0 left-0 z-40 flex flex-col transition-all duration-300 ease-out {sidebarOpen ? 'w-64' : 'w-0 overflow-hidden lg:w-20'} {mobileMenuOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}"
		style="background: var(--academy-sidebar); box-shadow: 4px 0 24px rgba(0,0,0,0.3);"
	>
		<div class="flex h-14 shrink-0 items-center justify-between border-b border-white/10 px-3 sm:h-16 sm:px-4" style="padding-left: max(0.75rem, env(safe-area-inset-left));">
			<a href="/academy/dashboard" class="flex items-center overflow-hidden rounded-lg px-2 py-1.5" aria-label="Sophnex Academy – Dashboard">
				<img src="/academy/logo.png" alt="Sophnex Academy" class="h-9 w-auto shrink-0 object-contain object-left" width="140" height="36" />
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
					class="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-200 {isActive(item.href)
						? 'bg-white/15 text-white shadow-lg'
						: 'text-white/80 hover:bg-white/10 hover:text-white'}"
				>
					<span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg {isActive(item.href) ? 'bg-white/20' : 'bg-white/5'} text-white/90">
						{#if item.icon === 'chart'}
							<svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" /></svg>
						{:else if item.icon === 'users'}
							<svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" /></svg>
						{:else if item.icon === 'book'}
							<svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" /></svg>
						{:else}
							<svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v1m6 11h2m-6 0h-2v4m0-11v3m0 0h.01M12 12h4.01M16 20h4M4 12h4m12 0h.01M5 8h2a1 1 0 001-1V5a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1zm12 0h2a1 1 0 001-1V5a1 1 0 00-1-1h-2a1 1 0 00-1 1v2a1 1 0 001 1zM5 20h2a1 1 0 001-1v-2a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1z" /></svg>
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

	<div class="flex min-w-0 flex-1 flex-col lg:ml-64">
		<header
			class="sticky top-0 z-20 flex h-14 min-h-[3.5rem] items-center justify-between gap-2 border-b border-white/10 px-3 sm:h-16 sm:px-4"
			style="background: rgba(16,17,42,0.95); padding-left: max(0.75rem, env(safe-area-inset-left)); padding-right: max(0.75rem, env(safe-area-inset-right));"
		>
			<button
				type="button"
				onclick={() => (mobileMenuOpen = true)}
				class="min-h-[44px] min-w-[44px] rounded-xl p-2.5 text-white/70 hover:bg-white/10 hover:text-white lg:hidden"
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
						class="flex min-h-[44px] items-center gap-2 rounded-xl border border-white/20 bg-white/5 px-2 py-2 transition hover:bg-white/10 sm:px-3"
						aria-expanded={userMenuOpen}
						aria-haspopup="true"
					>
						<div class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--academy-steel)] text-sm font-semibold text-white">
							{(data.user.name || data.user.email || 'A').slice(0, 1).toUpperCase()}
						</div>
						<span class="hidden max-w-[120px] truncate text-sm font-medium text-white/90 sm:inline-block md:max-w-[140px]">{data.user.name || data.user.email}</span>
						<svg class="h-4 w-4 text-white/60 transition-transform {userMenuOpen ? 'rotate-180' : ''}" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7" /></svg>
					</button>
					{#if userMenuOpen}
						<div class="absolute right-0 top-full z-[50] mt-2 w-56 rounded-xl border border-white/20 bg-[#1a1b2e] py-1 shadow-xl">
							<div class="border-b border-white/10 px-4 py-2">
								<p class="truncate text-sm font-medium text-white">{data.user.name || 'Admin'}</p>
								<p class="truncate text-xs text-white/60">{data.user.email}</p>
							</div>
							<button
								type="button"
								onclick={() => { userMenuOpen = false; logout(); }}
								class="flex w-full items-center gap-2 px-4 py-2 text-left text-sm text-[var(--academy-coral)] hover:bg-white/10"
							>
								<svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" /></svg>
								Sign out
							</button>
						</div>
					{/if}
				{/if}
			</div>
		</header>

		<main class="min-w-0 flex-1 p-3 sm:p-4 md:p-6">
			{#if $navigating}
				<div class="flex min-h-[50vh] flex-1 items-center justify-center py-12">
					<div class="h-10 w-10 animate-spin rounded-full border-2 border-[var(--academy-steel)] border-t-transparent"></div>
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
	{/if}
</div>

{#if userMenuOpen && !isPublicRegister}
	<button
		type="button"
		class="fixed inset-0 z-[45]"
		aria-label="Close user menu"
		onclick={() => (userMenuOpen = false)}
	></button>
{/if}
