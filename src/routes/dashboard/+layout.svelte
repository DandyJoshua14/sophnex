<script lang="ts">
	import { page, navigating } from '$app/stores';
	import { goto } from '$app/navigation';
	import { enhance } from '$app/forms';
	import { fly } from 'svelte/transition';
	import Toast from '$lib/components/Toast.svelte';
	import ThemeToggle from '$lib/components/ThemeToggle.svelte';
	import Modal from '$lib/components/Modal.svelte';
	import PageLoader from '$lib/components/PageLoader.svelte';
	import TourGuide from '$lib/onboarding/TourGuide.svelte';
	import { canWrite } from '$lib/organisations/roles';

	let { data, children } = $props();
	let sidebarOpen = $state(true);
	let mobileMenuOpen = $state(false);
	let userMenuOpen = $state(false);
	let createOrgError = $state<string | null>(null);
	let creatingOrg = $state(false);
	let finishSetupOpen = $state(false);
	let resendingVerification = $state(false);
	let verificationNotice = $state<string | null>(null);

	type NavChild = { href: string; label: string };
	type NavEntry =
		| { kind: 'link'; href: string; label: string; icon: string }
		| { kind: 'group'; label: string; icon: string; children: NavChild[] };

	const navItems: NavEntry[] = [
		{ kind: 'link', href: '/dashboard', label: 'Overview', icon: 'chart' },
		{ kind: 'link', href: '/dashboard/brand-kit', label: 'Brand Starter Kit', icon: 'star' },
		{ kind: 'link', href: '/dashboard/plugins', label: 'Plugins', icon: 'grid' },
		{
			kind: 'group',
			label: 'Marketing',
			icon: 'mega',
			children: [
				{ href: '/dashboard/marketing?tab=leads', label: 'Leads' },
				{ href: '/dashboard/marketing?tab=emails', label: 'Emails' },
				{ href: '/dashboard/marketing?tab=contacts', label: 'Contacts' },
				{ href: '/dashboard/marketing?tab=providers', label: 'Providers' }
			]
		},
		{
			kind: 'group',
			label: 'Financing',
			icon: 'payment',
			children: [
				{ href: '/dashboard/invoices', label: 'Invoices' },
				{ href: '/dashboard/payments', label: 'Payments' },
				{ href: '/dashboard/reconciliation', label: 'Reconciliation' }
			]
		},
		{
			kind: 'group',
			label: 'Operations',
			icon: 'shop',
			children: [
				{ href: '/dashboard/branches', label: 'Branches' },
				{ href: '/dashboard/terminals', label: 'Terminals' },
				{ href: '/dashboard/sales', label: 'Sales' },
				{ href: '/dashboard/events', label: 'Events' },
				{ href: '/dashboard/projects', label: 'Projects' },
				{ href: '/dashboard/staff', label: 'Staff' }
			]
		},
		{
			kind: 'group',
			label: 'Insights',
			icon: 'report',
			children: [
				{ href: '/dashboard/reports', label: 'Reports' },
				{ href: '/dashboard/api', label: 'API' }
			]
		},
		{
			kind: 'group',
			label: 'Workspace',
			icon: 'team',
			children: [
				{ href: '/dashboard/team', label: 'Team' },
				{ href: '/dashboard/profile', label: 'Profile' },
				{ href: '/dashboard/billing', label: 'Billing' }
			]
		}
	];

	// Manually collapsed groups. Groups auto-expand when one of their pages
	// becomes active; the flag is cleared then so navigation always reveals
	// the current section.
	let collapsedGroups = $state<Record<string, boolean>>({});

	function childBase(href: string) {
		return href.split('?')[0];
	}

	function isChildActive(href: string) {
		const [path, query] = href.split('?');
		if ($page.url.pathname !== path) return false;
		if (!query) return true;
		for (const [k, v] of new URLSearchParams(query)) {
			if ($page.url.searchParams.get(k) !== v) return false;
		}
		return true;
	}

	function groupHasActive(children: NavChild[]) {
		return children.some((c) => {
			const base = childBase(c.href);
			return $page.url.pathname === base || $page.url.pathname.startsWith(base + '/');
		});
	}

	$effect(() => {
		const path = $page.url.pathname;
		// Mobile drawer: auto-close whenever the route changes.
		if (typeof window !== 'undefined' && window.innerWidth < 1024) {
			mobileMenuOpen = false;
		}
		for (const item of navItems) {
			if (item.kind !== 'group') continue;
			const active = item.children.some((c) => {
				const base = childBase(c.href);
				return path === base || path.startsWith(base + '/');
			});
			if (active && collapsedGroups[item.label]) {
				const next = { ...collapsedGroups };
				delete next[item.label];
				collapsedGroups = next;
			}
		}
	});

	function toggleGroup(label: string) {
		if (!sidebarOpen) {
			sidebarOpen = true;
			const next = { ...collapsedGroups };
			delete next[label];
			collapsedGroups = next;
			return;
		}
		collapsedGroups = collapsedGroups[label]
			? Object.fromEntries(Object.entries(collapsedGroups).filter(([k]) => k !== label))
			: { ...collapsedGroups, [label]: true };
	}

	function isActive(href: string) {
		if (href === '/dashboard') return $page.url.pathname === '/dashboard';
		return $page.url.pathname.startsWith(href);
	}
</script>

<div class="flex min-h-screen bg-[var(--surface)]">
	<!-- Sidebar - fixed, does not scroll with page -->
	<aside
		class="dashboard-sidebar fixed inset-y-0 left-0 z-40 flex flex-col transition-all duration-300 ease-out {sidebarOpen
			? 'w-64'
			: 'w-0 overflow-hidden lg:w-20'} {mobileMenuOpen
			? 'translate-x-0'
			: '-translate-x-full lg:translate-x-0'}"
		style="background: linear-gradient(180deg, var(--brand-dark) 0%, var(--brand) 40%, var(--brand-light) 100%); box-shadow: 4px 0 24px rgb(9 1 56 / 0.15);"
	>
		<!-- Brand header: logo placeholder (org logo renders here when available) -->
		<div
			class="flex h-14 shrink-0 items-center justify-between border-b border-white/10 px-3 sm:h-16 sm:px-4"
			style="padding-left: max(0.75rem, env(safe-area-inset-left));"
		>
			<a
				href="/dashboard"
				class="flex items-center gap-2 overflow-hidden rounded-lg px-1 py-1.5"
				aria-label="Dashboard home"
			>
				<span
					class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border-2 border-dashed border-white/40 text-white/70"
					aria-hidden="true"
				>
					<svg class="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"
						><path
							stroke-linecap="round"
							stroke-linejoin="round"
							stroke-width="2"
							d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
						/></svg
					>
				</span>
				<span class="sr-only">Organisation logo</span>
			</a>
			<button
				type="button"
				onclick={() => (mobileMenuOpen = false)}
				class="rounded-lg p-2 text-white/70 hover:bg-white/10 hover:text-white lg:hidden"
				aria-label="Close menu"
			>
				<svg class="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"
					><path
						stroke-linecap="round"
						stroke-linejoin="round"
						stroke-width="2"
						d="M6 18L18 6M6 6l12 12"
					/></svg
				>
			</button>
		</div>

		{#snippet navIcon(icon: string)}
			{#if icon === 'chart'}
				<svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"
					><path
						stroke-linecap="round"
						stroke-linejoin="round"
						stroke-width="2"
						d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"
					/></svg
				>
			{:else if icon === 'payment'}
				<svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"
					><path
						stroke-linecap="round"
						stroke-linejoin="round"
						stroke-width="2"
						d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2h-2m-4-1v8"
					/></svg
				>
			{:else if icon === 'shop'}
				<svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"
					><path
						stroke-linecap="round"
						stroke-linejoin="round"
						stroke-width="2"
						d="M4 21V9l8-5 8 5v12M9 21v-6h6v6"
					/></svg
				>
			{:else if icon === 'report'}
				<svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"
					><path
						stroke-linecap="round"
						stroke-linejoin="round"
						stroke-width="2"
						d="M3 17l6-6 4 4 8-8"
					/><path
						stroke-linecap="round"
						stroke-linejoin="round"
						stroke-width="2"
						d="M14 7h7v7"
					/></svg
				>
			{:else if icon === 'mega'}
				<svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"
					><path
						stroke-linecap="round"
						stroke-linejoin="round"
						stroke-width="2"
						d="M11 5.882V19.24a1.76 1.76 0 01-3.417.592l-2.147-6.15M18 13a3 3 0 100-6M5.436 13.683A4.001 4.001 0 017 6h1.832c4.1 0 7.625-1.234 9.168-3v14c-1.543-1.766-5.067-3-9.168-3H7a3.988 3.988 0 01-1.564-.317z"
					/></svg
				>
			{:else if icon === 'team'}
				<svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"
					><path
						stroke-linecap="round"
						stroke-linejoin="round"
						stroke-width="2"
						d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"
					/></svg
				>
			{:else if icon === 'star'}
				<svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"
					><path
						stroke-linecap="round"
						stroke-linejoin="round"
						stroke-width="2"
						d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z"
					/></svg
				>
			{:else if icon === 'grid'}
				<svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"
					><path
						stroke-linecap="round"
						stroke-linejoin="round"
						stroke-width="2"
						d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zm10 0a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zm10 0a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z"
					/></svg
				>
			{:else}
				<svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"
					><path
						stroke-linecap="round"
						stroke-linejoin="round"
						stroke-width="2"
						d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
					/></svg
				>
			{/if}
		{/snippet}
		<nav
			class="flex-1 space-y-0.5 overflow-y-auto p-3"
			aria-label="Dashboard"
			data-tour="sidebar-nav"
			onclick={(e) => {
				// Mobile drawer: close it once a route is tapped (group
				// expand/collapse buttons are not links, so they don't close it).
				if (
					(e.target as HTMLElement).closest('a') &&
					typeof window !== 'undefined' &&
					window.innerWidth < 1024
				) {
					mobileMenuOpen = false;
				}
			}}
		>
			{#each navItems as item}
				{#if item.kind === 'link'}
					<a
						href={item.href}
						class="dashboard-nav-item flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-200 {isActive(
							item.href
						)
							? 'bg-white/15 text-white shadow-lg'
							: 'text-white/80 hover:bg-white/10 hover:text-white'}"
					>
						<span
							class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg {isActive(
								item.href
							)
								? 'bg-white/20'
								: 'bg-white/5'} text-white/90"
						>
							{@render navIcon(item.icon)}
						</span>
						{#if sidebarOpen}
							<span class="truncate">{item.label}</span>
						{/if}
					</a>
				{:else}
					{@const open = !collapsedGroups[item.label]}
					{@const activeChild = groupHasActive(item.children)}
					<div class="rounded-xl {open && sidebarOpen ? 'bg-white/5' : ''}">
						<button
							type="button"
							onclick={() => toggleGroup(item.label)}
							aria-expanded={sidebarOpen ? open : undefined}
							class="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-200 {activeChild
								? 'text-white'
								: 'text-white/80 hover:bg-white/10 hover:text-white'}"
						>
							<span
								class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg {activeChild
									? 'bg-white/20'
									: 'bg-white/5'} text-white/90"
							>
								{@render navIcon(item.icon)}
							</span>
							{#if sidebarOpen}
								<span
									class="flex-1 truncate text-left text-[11px] font-bold tracking-[0.14em] uppercase {activeChild
										? 'text-white'
										: 'text-white/60'}">{item.label}</span
								>
								<svg
									class="h-4 w-4 shrink-0 text-white/60 transition-transform duration-200 {open
										? 'rotate-180'
										: ''}"
									fill="none"
									stroke="currentColor"
									viewBox="0 0 24 24"
									aria-hidden="true"
									><path
										stroke-linecap="round"
										stroke-linejoin="round"
										stroke-width="2"
										d="M19 9l-7 7-7-7"
									/></svg
								>
							{/if}
						</button>
						{#if open && sidebarOpen}
							<div class="mb-1 ml-[26px] space-y-0.5 border-l border-white/10 pl-2">
								{#each item.children as child}
									<a
										href={child.href}
										class="block truncate rounded-lg px-3 py-2 text-sm transition-all duration-200 {isChildActive(
											child.href
										)
											? 'bg-white/15 font-semibold text-white'
											: 'text-white/70 hover:bg-white/10 hover:text-white'}"
									>
										{child.label}
									</a>
								{/each}
							</div>
						{/if}
					</div>
				{/if}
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
	<div
		class="flex min-w-0 flex-1 flex-col {sidebarOpen ? 'lg:ml-64' : 'lg:ml-20'} {userMenuOpen
			? 'relative z-[50]'
			: ''}"
	>
		<!-- Header with user dropdown -->
		<header
			class="sticky top-0 z-20 flex h-14 min-h-[3.5rem] items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface-elevated)] px-3 shadow-[var(--shadow-sm)] sm:h-16 sm:px-4"
			style="background: linear-gradient(90deg, var(--surface-elevated) 0%, rgba(248,250,252,0.98) 100%); padding-left: max(0.75rem, env(safe-area-inset-left)); padding-right: max(0.75rem, env(safe-area-inset-right));"
		>
			<button
				type="button"
				onclick={() => (sidebarOpen = !sidebarOpen)}
				class="hidden min-h-[44px] min-w-[44px] rounded-xl p-2.5 text-[var(--text-secondary)] transition-[var(--transition)] hover:bg-[var(--brand-muted)] hover:text-[var(--brand)] lg:flex lg:items-center lg:justify-center"
				aria-label={sidebarOpen ? 'Collapse sidebar' : 'Expand sidebar'}
				aria-expanded={sidebarOpen}
			>
				<svg
					class="h-5 w-5 transition-transform duration-200 {sidebarOpen ? '' : 'rotate-180'}"
					fill="none"
					stroke="currentColor"
					viewBox="0 0 24 24"
					><path
						stroke-linecap="round"
						stroke-linejoin="round"
						stroke-width="2"
						d="M11 19l-7-7 7-7M18 19l-7-7 7-7"
					/></svg
				>
			</button>
			<button
				type="button"
				onclick={() => (mobileMenuOpen = true)}
				class="min-h-[44px] min-w-[44px] rounded-xl p-2.5 text-[var(--text-secondary)] transition-[var(--transition)] hover:bg-[var(--brand-muted)] hover:text-[var(--brand)] lg:hidden"
				aria-label="Open menu"
			>
				<svg class="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"
					><path
						stroke-linecap="round"
						stroke-linejoin="round"
						stroke-width="2"
						d="M4 6h16M4 12h16M4 18h16"
					/></svg
				>
			</button>
			<div class="min-w-0 flex-1 lg:flex-none"></div>

			{#if data.memberships?.length > 1}
				<form
					method="POST"
					action="/dashboard?/setOrg"
					class="hidden shrink-0 sm:block"
					data-tour="org-switcher"
				>
					<select
						name="org_id"
						onchange={(e) => (e.currentTarget.form as HTMLFormElement).requestSubmit()}
						class="max-w-[180px] truncate rounded-xl border border-[var(--border)] bg-white px-2 py-2 text-xs font-medium text-[var(--text-secondary)]"
						aria-label="Switch organisation"
					>
						{#each data.memberships as m}
							<option value={m.org_id} selected={data.activeOrg?.id === m.org_id}>
								{m.organisations?.name ?? 'Organisation'} ({m.role})
							</option>
						{/each}
					</select>
				</form>
			{:else if data.activeOrg}
				<span
					data-tour="org-switcher"
					class="hidden shrink-0 truncate rounded-xl border border-[var(--border)] bg-white px-3 py-2 text-xs font-medium text-[var(--text-secondary)] sm:inline-block"
				>
					{data.activeOrg.name}
					{#if data.orgRole}<span class="text-[var(--text-muted)]"> · {data.orgRole}</span>{/if}
				</span>
			{/if}

			<ThemeToggle />
			<div class="relative flex min-w-0 shrink-0 items-center gap-2 sm:gap-3">
				{#if data.user}
					<button
						type="button"
						data-tour="user-menu"
						onclick={() => (userMenuOpen = !userMenuOpen)}
						class="flex min-h-[44px] items-center gap-2 rounded-xl border border-[var(--border)] bg-white px-2 py-2 shadow-[var(--shadow-sm)] transition-[var(--transition)] hover:border-[var(--brand)]/30 hover:shadow-[var(--shadow)] sm:px-3"
						aria-expanded={userMenuOpen}
						aria-haspopup="true"
					>
						<div
							class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-sm font-semibold text-white"
							style="background: linear-gradient(135deg, var(--brand) 0%, var(--brand-light) 100%);"
						>
							{(data.user.name || data.user.email || 'U').slice(0, 1).toUpperCase()}
						</div>
						<span
							class="hidden max-w-[120px] truncate text-sm font-medium text-[var(--text-primary)] sm:inline-block md:max-w-[140px]"
							>{data.user.name || data.user.email}</span
						>
						<svg
							class="h-4 w-4 text-[var(--text-muted)] transition-transform {userMenuOpen
								? 'rotate-180'
								: ''}"
							fill="none"
							stroke="currentColor"
							viewBox="0 0 24 24"
							><path
								stroke-linecap="round"
								stroke-linejoin="round"
								stroke-width="2"
								d="M19 9l-7 7-7-7"
							/></svg
						>
					</button>
					{#if userMenuOpen}
						<div
							class="absolute top-full right-0 z-[50] mt-2 w-56 rounded-xl border border-[var(--border)] bg-white py-1 shadow-[var(--shadow-lg)]"
						>
							<div class="border-b border-[var(--border)] px-4 py-2">
								<p class="truncate text-sm font-medium text-[var(--text-primary)]">
									{data.user.name || 'User'}
								</p>
								<p class="truncate text-xs text-[var(--text-muted)]">{data.user.email}</p>
							</div>
							<a
								href="/logout"
								class="flex w-full items-center gap-2 px-4 py-2 text-left text-sm text-red-600 transition-[var(--transition)] hover:bg-red-50"
							>
								<svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"
									><path
										stroke-linecap="round"
										stroke-linejoin="round"
										stroke-width="2"
										d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"
									/></svg
								>
								Sign out
							</a>
						</div>
					{/if}
				{:else}
					<div class="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--brand-muted)]">
						<div
							class="h-4 w-4 animate-spin rounded-full border-2 border-[var(--brand)] border-t-transparent"
						></div>
					</div>
				{/if}
			</div>
		</header>

		<main class="relative min-w-0 flex-1 p-3 sm:p-4 md:p-6">
			{#if data.needsOrg}
				{#if !data.emailVerified}
					<div
						class="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-4 text-sm text-amber-800"
					>
						<p class="font-semibold">Verify your email to continue.</p>
						<p class="mt-1">
							We sent a verification link to <strong>{data.user?.email}</strong>. Click it, then
							return here to create your organisation.
						</p>
						{#if verificationNotice}
							<p class="mt-2 font-medium text-emerald-700">{verificationNotice}</p>
						{/if}
						<form
							method="POST"
							action="/dashboard?/resendVerification"
							use:enhance={() => {
								verificationNotice = null;
								resendingVerification = true;
								return async ({ result, update }) => {
									resendingVerification = false;
									if (result.type === 'failure') {
										verificationNotice = String(
											(result.data as any)?.error ?? 'Could not resend the email.'
										);
									} else {
										await update({ reset: false });
										verificationNotice = 'Verification email resent — check your inbox.';
									}
								};
							}}
							class="mt-3"
						>
							<button
								type="submit"
								disabled={resendingVerification}
								class="rounded-xl border border-amber-300 bg-white px-4 py-2 text-sm font-semibold text-amber-900 hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-60"
							>
								{resendingVerification ? 'Resending…' : 'Resend verification email'}
							</button>
						</form>
					</div>
				{:else}
					<div
						class="mb-4 flex flex-col gap-3 rounded-2xl px-5 py-4 text-sm text-white shadow-[var(--shadow)] sm:flex-row sm:items-center"
						style="background: var(--gradient-brand);"
					>
						<div class="min-w-0 flex-1">
							<p class="font-semibold">Finish setting up your workspace</p>
							<p class="mt-1 text-white/85">
								Create your organisation and add your WhatsApp number — you'll receive payment
								alerts there. Takes a minute.
							</p>
							{#if createOrgError}
								<p class="mt-2 font-medium text-red-100">{createOrgError}</p>
							{/if}
						</div>
						<button
							type="button"
							onclick={() => {
								createOrgError = null;
								finishSetupOpen = true;
							}}
							class="shrink-0 rounded-xl bg-white px-5 py-2.5 text-sm font-bold shadow-[var(--shadow-sm)] hover:opacity-95"
							style="color: #090138;"
						>
							Finish setup
						</button>
					</div>
				{/if}
			{/if}
			{#key $page.url.pathname}
				<div in:fly={{ duration: 200, y: 6 }} out:fly={{ duration: 150, y: -4 }} class="min-h-0">
					{@render children()}
				</div>
			{/key}
			{#if $navigating}
				<!-- Overlay (not a swap): the current page stays mounted and
				     interactive-looking while the next route loads, instead of
				     being torn down behind a full-screen spinner. -->
				<div
					class="absolute inset-0 z-10 flex cursor-wait items-center justify-center bg-[var(--surface)]/60 backdrop-blur-[1px]"
					role="region"
					aria-label="Loading"
				>
					<PageLoader message="Loading…" size="lg" />
				</div>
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

<Modal
	open={finishSetupOpen && !!data.needsOrg && !!data.emailVerified}
	title="Finish setup"
	onclose={() => (finishSetupOpen = false)}
>
	<form
		method="POST"
		action="/dashboard?/createOrg"
		enctype="multipart/form-data"
		use:enhance={() => {
			createOrgError = null;
			creatingOrg = true;
			return async ({ result, update }) => {
				creatingOrg = false;
				if (result.type === 'failure') {
					createOrgError = String(
						(result.data as { error?: string } | null)?.error ?? 'Could not create organisation.'
					);
				} else {
					finishSetupOpen = false;
					await update({ reset: false });
				}
			};
		}}
		class="space-y-4"
	>
		<p class="text-sm text-[var(--text-secondary)]">
			Two quick things and you're in: your organisation, and the WhatsApp number that receives
			payment alerts.
		</p>
		{#if createOrgError}
			<p class="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{createOrgError}</p>
		{/if}
		<div>
			<label
				for="setup-org-name"
				class="mb-1 block text-sm font-medium text-[var(--text-secondary)]">Organisation name</label
			>
			<input
				id="setup-org-name"
				name="org_name"
				required
				placeholder="e.g. Acme Ventures Ltd"
				disabled={creatingOrg}
				class="w-full rounded-xl border border-[var(--border)] bg-white px-3 py-2.5 text-sm text-[var(--text-primary)] disabled:opacity-60"
			/>
		</div>
		<div>
			<label
				for="setup-whatsapp"
				class="mb-1 block text-sm font-medium text-[var(--text-secondary)]"
				>WhatsApp phone number</label
			>
			<input
				id="setup-whatsapp"
				name="whatsapp_number"
				type="tel"
				required
				inputmode="tel"
				placeholder="e.g. 0803 123 4567"
				disabled={creatingOrg}
				class="w-full rounded-xl border border-[var(--border)] bg-white px-3 py-2.5 text-sm text-[var(--text-primary)] disabled:opacity-60"
			/>
			<p class="mt-1 text-xs text-[var(--text-muted)]">
				This becomes your organisation's default number — it's needed to receive payment alerts on
				WhatsApp when payments land on your terminals.
			</p>
		</div>
		<div>
			<label for="setup-logo" class="mb-1 block text-sm font-medium text-[var(--text-secondary)]"
				>Organisation logo (optional)</label
			>
			<input
				id="setup-logo"
				name="logo"
				type="file"
				accept="image/*"
				disabled={creatingOrg}
				class="w-full text-sm text-[var(--text-secondary)] disabled:opacity-60"
			/>
			<p class="mt-1 text-xs text-[var(--text-muted)]">
				Shown on your invoices. You can change it later from your profile.
			</p>
		</div>
		<div class="flex justify-end gap-2 pt-1">
			<button
				type="button"
				onclick={() => (finishSetupOpen = false)}
				class="rounded-xl border border-[var(--border)] px-4 py-2 text-sm font-medium hover:bg-[var(--surface)]"
				>Cancel</button
			>
			<button
				type="submit"
				disabled={creatingOrg}
				class="rounded-xl bg-[var(--brand)] px-4 py-2.5 text-sm font-semibold text-white hover:opacity-95 disabled:opacity-60"
			>
				{creatingOrg ? 'Creating…' : 'Create organisation'}
			</button>
		</div>
	</form>
</Modal>

<Toast />
<TourGuide tourState={data.user?.tourState ?? {}} canWrite={canWrite(data.orgRole)} />
