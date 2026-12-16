<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';

	let { data } = $props();

	let menuOpen = $state(false);
	let isScrolled = $state(false);
	let codeTab = $state<'sale' | 'payment' | 'terminal'>('sale');
	let leadDialog: HTMLDialogElement | null = $state(null);
	let aboutDialog: HTMLDialogElement | null = $state(null);
	let leadKind = $state<'business' | 'developer'>('business');
	let leadName = $state('');
	let leadEmail = $state('');
	let leadCompany = $state('');
	let leadInterest = $state('operations');
	let leadErrors = $state<{ name?: string; email?: string; company?: string }>({});
	let leadSent = $state(false);
	let copyLabel = $state('Copy');

	const year = new Date().getFullYear();

	const CODE: Record<'sale' | 'payment' | 'terminal', string> = {
		sale: `const sale = await bizone.sales.create({\n  shop: "shop_central",\n  employee: "emp_1042",\n  items: [\n    { sku: "SKU-204", qty: 2, price: 12500 },\n    { sku: "SKU-118", qty: 1, price: 4800 }\n  ],\n  currency: "USD"\n});`,
		payment: `const payment = await bizone.payments.initiate({\n  sale: sale.id,\n  terminal: "pos_central_01",\n  method: "card",\n  amount: sale.total,\n  callback: "https://your-app.dev/webhooks/payment"\n});\n\n// Follow the payment through its lifecycle\nconst status = await bizone.payments.retrieve(payment.id);`,
		terminal: `const terminals = await bizone.terminals.list({\n  shop: "shop_central",\n  status: "active"\n});\n\nterminals.forEach((terminal) => {\n  console.log(terminal.id, terminal.status);\n});\n\n// Use an assigned terminal to take a payment`
	};

	function setMenu(open: boolean) {
		menuOpen = open;
		if (typeof document !== 'undefined') document.body.classList.toggle('nav-open', open);
	}

	function openLead(kind: 'business' | 'developer') {
		leadKind = kind;
		leadSent = false;
		leadErrors = {};
		leadInterest = kind === 'developer' ? 'developer' : 'operations';
		setMenu(false);
		if (aboutDialog?.open) aboutDialog.close();
		try {
			leadDialog?.showModal();
		} catch {
			/* already open */
		}
	}

	function openAbout() {
		setMenu(false);
		if (leadDialog?.open) leadDialog.close();
		try {
			aboutDialog?.showModal();
		} catch {
			/* already open */
		}
	}

	function closeDialogs() {
		leadDialog?.close();
		aboutDialog?.close();
	}

	function submitLead(e: SubmitEvent) {
		e.preventDefault();
		const errors: { name?: string; email?: string; company?: string } = {};
		if (leadName.trim().length < 2) errors.name = 'Enter your full name.';
		if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(leadEmail.trim()))
			errors.email = 'Enter a valid work email address.';
		if (leadCompany.trim().length < 2) errors.company = 'Enter your company name.';
		leadErrors = errors;
		if (Object.keys(errors).length > 0) return;
		leadSent = true;
	}

	async function copyCode() {
		const text = CODE[codeTab];
		try {
			await navigator.clipboard.writeText(text);
			copyLabel = 'Copied';
		} catch {
			const ta = document.createElement('textarea');
			ta.value = text;
			ta.setAttribute('readonly', '');
			ta.style.position = 'fixed';
			ta.style.opacity = '0';
			document.body.appendChild(ta);
			ta.select();
			try {
				document.execCommand('copy');
				copyLabel = 'Copied';
			} catch {
				copyLabel = 'Select code';
			}
			ta.remove();
		}
		window.setTimeout(() => (copyLabel = 'Copy'), 1600);
	}

	function selectCodeTab(tab: 'sale' | 'payment' | 'terminal') {
		codeTab = tab;
		copyLabel = 'Copy';
	}

	onMount(() => {
		document.documentElement.classList.add('js');
		// Auth email links sometimes land here (Site URL fallback) carrying an
		// auth code instead of reaching /auth/confirm. Bounce immediately so
		// the code gets exchanged — mirrors the server-side catch in
		// +page.server.ts for cached/stale responses.
		try {
			const params = new URLSearchParams(window.location.search);
			if (params.get('code') || params.get('token_hash')) {
				const next = params.get('next');
				const target =
					'/auth/confirm?' +
					(next ? `next=${encodeURIComponent(next)}&` : '') +
					window.location.search.slice(1);
				void goto(target, { replaceState: true });
				return;
			}
		} catch {
			/* fall through to the normal landing page */
		}
		const onScroll = () => {
			isScrolled = window.scrollY > 8;
		};
		onScroll();
		window.addEventListener('scroll', onScroll, { passive: true });

		const els = Array.from(document.querySelectorAll('.reveal'));
		let io: IntersectionObserver | null = null;
		if ('IntersectionObserver' in window) {
			io = new IntersectionObserver(
				(entries, observer) => {
					for (const entry of entries) {
						if (entry.isIntersecting) {
							entry.target.classList.add('is-visible');
							observer.unobserve(entry.target);
						}
					}
				},
				{ threshold: 0.08, rootMargin: '0px 0px -50px 0px' }
			);
			els.forEach((el) => io?.observe(el));
		} else {
			els.forEach((el) => el.classList.add('is-visible'));
		}

		const onKey = (ev: KeyboardEvent) => {
			if (ev.key === 'Escape' && menuOpen) setMenu(false);
		};
		const onResize = () => {
			if (window.innerWidth > 1024 && menuOpen) setMenu(false);
		};
		document.addEventListener('keydown', onKey);
		window.addEventListener('resize', onResize);
		return () => {
			window.removeEventListener('scroll', onScroll);
			document.removeEventListener('keydown', onKey);
			window.removeEventListener('resize', onResize);
			io?.disconnect();
		};
	});
</script>

<svelte:head>
	<title>BizOne — Business operations and payment orchestration</title>
	<meta
		name="description"
		content="BizOne unifies multi-branch business management, employee coordination, sales, POS payments and developer APIs in one centralised platform."
	/>
	<meta name="theme-color" content="#090138" />
	<link
		rel="icon"
		href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 40 40'%3E%3Crect width='40' height='40' rx='11' fill='%23090138'/%3E%3Cpath d='M27 13.5c-1.4-1.9-3.6-2.9-6.2-2.9-3.4 0-5.9 1.8-5.9 4.4 0 2.4 1.9 3.6 5.8 4.3 4.3.8 6.4 2.3 6.4 5.4 0 3.1-2.9 5.3-7 5.3-3.1 0-5.7-1.1-7.2-3.2' fill='none' stroke='%23b9a7ff' stroke-width='2.6' stroke-linecap='round'/%3E%3Ccircle cx='29.5' cy='28.8' r='2.2' fill='%237c5cff'/%3E%3C/svg%3E"
	/>
</svelte:head>

<a class="skip-link" href="#main">Skip to content</a>

<svg class="icon-sprite" aria-hidden="true" focusable="false" width="0" height="0">
	<symbol id="i-arrow" viewBox="0 0 24 24"
		><path
			d="M5 12h14M13 6l6 6-6 6"
			fill="none"
			stroke="currentColor"
			stroke-width="1.8"
			stroke-linecap="round"
			stroke-linejoin="round"
		/></symbol
	>
	<symbol id="i-chevron" viewBox="0 0 24 24"
		><path
			d="M7 10l5 5 5-5"
			fill="none"
			stroke="currentColor"
			stroke-width="1.8"
			stroke-linecap="round"
			stroke-linejoin="round"
		/></symbol
	>
	<symbol id="i-grid" viewBox="0 0 24 24"
		><rect
			x="3"
			y="3"
			width="7"
			height="7"
			rx="1.5"
			fill="none"
			stroke="currentColor"
			stroke-width="1.6"
		/><rect
			x="14"
			y="3"
			width="7"
			height="7"
			rx="1.5"
			fill="none"
			stroke="currentColor"
			stroke-width="1.6"
		/><rect
			x="3"
			y="14"
			width="7"
			height="7"
			rx="1.5"
			fill="none"
			stroke="currentColor"
			stroke-width="1.6"
		/><rect
			x="14"
			y="14"
			width="7"
			height="7"
			rx="1.5"
			fill="none"
			stroke="currentColor"
			stroke-width="1.6"
		/></symbol
	>
	<symbol id="i-store" viewBox="0 0 24 24"
		><path
			d="M4 21V9l8-5 8 5v12M9 21v-6h6v6"
			fill="none"
			stroke="currentColor"
			stroke-width="1.6"
			stroke-linejoin="round"
		/></symbol
	>
	<symbol id="i-users" viewBox="0 0 24 24"
		><path
			d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"
			fill="none"
			stroke="currentColor"
			stroke-width="1.6"
			stroke-linecap="round"
		/><circle cx="9" cy="7" r="4" fill="none" stroke="currentColor" stroke-width="1.6" /><path
			d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"
			fill="none"
			stroke="currentColor"
			stroke-width="1.6"
			stroke-linecap="round"
		/></symbol
	>
	<symbol id="i-card" viewBox="0 0 24 24"
		><rect
			x="3"
			y="5"
			width="18"
			height="14"
			rx="2"
			fill="none"
			stroke="currentColor"
			stroke-width="1.6"
		/><path
			d="M3 10h18M7 15h4"
			fill="none"
			stroke="currentColor"
			stroke-width="1.6"
			stroke-linecap="round"
		/></symbol
	>
	<symbol id="i-receipt" viewBox="0 0 24 24"
		><path
			d="M6 3h12a1 1 0 0 1 1 1v17l-3-2-4 2-4-2-3 2V4a1 1 0 0 1 1-1Z"
			fill="none"
			stroke="currentColor"
			stroke-width="1.6"
			stroke-linejoin="round"
		/><path
			d="M9 8h6M9 12h6M9 16h3"
			fill="none"
			stroke="currentColor"
			stroke-width="1.6"
			stroke-linecap="round"
		/></symbol
	>
	<symbol id="i-route" viewBox="0 0 24 24"
		><circle cx="6" cy="6" r="2.2" fill="none" stroke="currentColor" stroke-width="1.6" /><circle
			cx="18"
			cy="18"
			r="2.2"
			fill="none"
			stroke="currentColor"
			stroke-width="1.6"
		/><path
			d="M8.2 6H13a4 4 0 0 1 0 8H9.5a4 4 0 0 0 0 4h6.3"
			fill="none"
			stroke="currentColor"
			stroke-width="1.6"
			stroke-linecap="round"
		/></symbol
	>
	<symbol id="i-cash" viewBox="0 0 24 24"
		><rect
			x="3"
			y="6"
			width="18"
			height="12"
			rx="2"
			fill="none"
			stroke="currentColor"
			stroke-width="1.6"
		/><circle cx="12" cy="12" r="2.4" fill="none" stroke="currentColor" stroke-width="1.6" /><path
			d="M6.5 12h.01M17.5 12h.01"
			fill="none"
			stroke="currentColor"
			stroke-width="1.6"
			stroke-linecap="round"
		/></symbol
	>
	<symbol id="i-chart" viewBox="0 0 24 24"
		><path
			d="M4 20V10M10 20V4M16 20v-7M22 20H2"
			fill="none"
			stroke="currentColor"
			stroke-width="1.6"
			stroke-linecap="round"
		/></symbol
	>
	<symbol id="i-code" viewBox="0 0 24 24"
		><path
			d="M8 9l-4 3 4 3M16 9l4 3-4 3M13 5l-2 14"
			fill="none"
			stroke="currentColor"
			stroke-width="1.6"
			stroke-linecap="round"
			stroke-linejoin="round"
		/></symbol
	>
	<symbol id="i-layers" viewBox="0 0 24 24"
		><path
			d="M12 3l9 5-9 5-9-5 9-5Z"
			fill="none"
			stroke="currentColor"
			stroke-width="1.6"
			stroke-linejoin="round"
		/><path
			d="M3 12l9 5 9-5M3 16l9 5 9-5"
			fill="none"
			stroke="currentColor"
			stroke-width="1.6"
			stroke-linejoin="round"
		/></symbol
	>
	<symbol id="i-bell" viewBox="0 0 24 24"
		><path
			d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"
			fill="none"
			stroke="currentColor"
			stroke-width="1.6"
			stroke-linecap="round"
			stroke-linejoin="round"
		/></symbol
	>
	<symbol id="i-help" viewBox="0 0 24 24"
		><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.6" /><path
			d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.8.4-1 .9-1 1.7M12 17h.01"
			fill="none"
			stroke="currentColor"
			stroke-width="1.6"
			stroke-linecap="round"
		/></symbol
	>
	<symbol id="i-check" viewBox="0 0 24 24"
		><path
			d="M5 12.5l4.2 4L19 7"
			fill="none"
			stroke="currentColor"
			stroke-width="2"
			stroke-linecap="round"
			stroke-linejoin="round"
		/></symbol
	>
	<symbol id="i-copy" viewBox="0 0 24 24"
		><rect
			x="8"
			y="8"
			width="12"
			height="12"
			rx="2"
			fill="none"
			stroke="currentColor"
			stroke-width="1.6"
		/><path
			d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"
			fill="none"
			stroke="currentColor"
			stroke-width="1.6"
		/></symbol
	>
	<symbol id="i-close" viewBox="0 0 24 24"
		><path
			d="M6 6l12 12M18 6L6 18"
			fill="none"
			stroke="currentColor"
			stroke-width="1.8"
			stroke-linecap="round"
		/></symbol
	>
	<symbol id="i-linkedin" viewBox="0 0 24 24"
		><path
			fill="currentColor"
			stroke="none"
			d="M6.94 8.5H3.56V20.4h3.38V8.5ZM5.25 3.6a1.96 1.96 0 1 0 0 3.92 1.96 1.96 0 0 0 0-3.92ZM20.4 20.4h-3.38v-6.23c0-1.56-.56-2.62-1.95-2.62-1.07 0-1.7.72-1.98 1.42-.1.25-.13.6-.13.95v6.48H9.58s.04-10.51 0-11.9h3.38v1.69c.45-.7 1.25-1.7 3.06-1.7 2.23 0 3.9 1.46 3.9 4.6v7.31Z"
		/></symbol
	>
	<symbol id="i-x" viewBox="0 0 24 24"
		><path
			fill="currentColor"
			stroke="none"
			d="M17.7 3h3.1l-6.8 7.8L22 21h-6.3l-4.9-6.4L5.2 21H2.1l7.3-8.3L2 3h6.5l4.4 5.8L17.7 3Zm-1.1 16h1.7L7.5 4.9H5.7L16.6 19Z"
		/></symbol
	>
	<symbol id="i-instagram" viewBox="0 0 24 24"
		><rect
			x="3.5"
			y="3.5"
			width="17"
			height="17"
			rx="5"
			fill="none"
			stroke="currentColor"
			stroke-width="1.6"
		/><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="1.6" /><circle
			cx="17.4"
			cy="6.6"
			r="1.1"
			fill="currentColor"
			stroke="none"
		/></symbol
	>
</svg>

<header
	class="site-header {isScrolled || menuOpen ? 'is-scrolled' : ''} {menuOpen ? 'menu-open' : ''}"
	id="site-header"
>
	<div class="header-inner container">
		<a class="brand" href="#top" aria-label="BizOne home">
			<span class="brand-mark" aria-hidden="true">
				<img src="/logo.svg" alt="" width="38" height="38" />
			</span>
			<span class="brand-word">Biz<span>One</span></span>
		</a>
		<nav class="desktop-nav" aria-label="Primary navigation">
			<a href="#operations">Platform</a>
			<a href="#features">Features</a>
			<a href="#how-it-works">How it works</a>
			<a href="#api">API</a>
		</nav>
		<div class="header-actions">
			{#if data.loggedIn}
				<a class="button button--light button--small header-cta" href="/dashboard"
					>Open dashboard<svg class="od-icon" aria-hidden="true"><use href="#i-arrow" /></svg></a
				>
			{:else}
				<a class="button button--ghost-dark button--small" href="/login">Log in</a>
				<a class="button button--light button--small header-cta" href="/signup"
					>Get started<svg class="od-icon" aria-hidden="true"><use href="#i-arrow" /></svg></a
				>
			{/if}
			<button
				class="menu-button"
				type="button"
				aria-expanded={menuOpen}
				aria-controls="mobile-nav"
				aria-label={menuOpen ? 'Close navigation' : 'Open navigation'}
				onclick={() => setMenu(!menuOpen)}><span></span><span></span></button
			>
		</div>
	</div>
</header>

<div class="mobile-nav {menuOpen ? 'is-open' : ''}" id="mobile-nav" aria-hidden={!menuOpen}>
	<nav aria-label="Mobile navigation">
		<a href="#operations" onclick={() => setMenu(false)}>Platform <span>01</span></a>
		<a href="#features" onclick={() => setMenu(false)}>Features <span>02</span></a>
		<a href="#how-it-works" onclick={() => setMenu(false)}>How it works <span>03</span></a>
		<a href="#api" onclick={() => setMenu(false)}>Developer API <span>04</span></a>
		<a href="#preview" onclick={() => setMenu(false)}>Dashboard</a>
	</nav>
	{#if data.loggedIn}
		<a class="button button--primary button--full" href="/dashboard" onclick={() => setMenu(false)}
			>Open dashboard<svg class="od-icon" aria-hidden="true"><use href="#i-arrow" /></svg></a
		>
	{:else}
		<a class="button button--primary button--full" href="/signup" onclick={() => setMenu(false)}
			>Get started<svg class="od-icon" aria-hidden="true"><use href="#i-arrow" /></svg></a
		>
	{/if}
</div>

<main id="main">
	<section class="hero" id="top">
		<div class="hero-background" aria-hidden="true">
			<div class="hero-glow hero-glow--one"></div>
			<div class="hero-glow hero-glow--two"></div>
			<div class="hero-grid-lines"></div>
			<div class="hero-ring hero-ring--one"></div>
			<div class="hero-ring hero-ring--two"></div>
		</div>
		<div class="hero-grid container">
			<div class="hero-copy">
				<p class="eyebrow eyebrow--dark reveal">
					<span class="eyebrow-dot"></span>Business operations · Payment orchestration
				</p>
				<h1 class="hero-title reveal" style="--delay: 50ms">
					<span>Run every branch.</span><span>Manage every transaction.</span><span
						class="hero-title-accent">One platform.</span
					>
				</h1>
				<p class="hero-lede reveal" style="--delay: 100ms">
					Manage your business operations, coordinate POS payments and monitor every branch from one
					powerful platform.
				</p>
				<div class="hero-actions reveal" style="--delay: 150ms">
					{#if data.loggedIn}
						<a class="button button--light" href="/dashboard"
							>Open dashboard<svg class="od-icon" aria-hidden="true"><use href="#i-arrow" /></svg
							></a
						>
					{:else}
						<a class="button button--light" href="/signup"
							>Get Started<svg class="od-icon" aria-hidden="true"><use href="#i-arrow" /></svg></a
						>
					{/if}
					<a class="button button--ghost-dark" href="#api"
						>Explore API<svg class="od-icon" aria-hidden="true"><use href="#i-code" /></svg></a
					>
				</div>
				<p class="hero-proof reveal" style="--delay: 200ms">
					<span class="proof-mark" aria-hidden="true"
						><svg class="od-icon" style="--od-icon-size:11px" viewBox="0 0 16 16" fill="none"
							><path
								d="M3.5 8.5l3 3 6-7"
								stroke="currentColor"
								stroke-width="1.7"
								stroke-linecap="round"
								stroke-linejoin="round"
							/></svg
						></span
					>Built for operators, finance teams and developers.
				</p>
			</div>
			<div class="hero-stage reveal" style="--delay: 120ms">
				<div
					class="app-shell"
					role="img"
					aria-label="BizOne dashboard showing sample sales, transactions and branch performance"
				>
					<aside class="app-rail">
						<div class="rail-brand">
							<span class="rail-logo">B</span><span class="rail-wordmark">BizOne</span>
						</div>
						<div class="rail-menu">
							<span class="rail-item is-active"
								><svg class="od-icon" aria-hidden="true"><use href="#i-grid" /></svg><span
									>Overview</span
								></span
							>
							<span class="rail-item"
								><svg class="od-icon" aria-hidden="true"><use href="#i-store" /></svg><span
									>Shops</span
								></span
							>
							<span class="rail-item"
								><svg class="od-icon" aria-hidden="true"><use href="#i-users" /></svg><span
									>Team</span
								></span
							>
							<span class="rail-item"
								><svg class="od-icon" aria-hidden="true"><use href="#i-card" /></svg><span
									>Terminals</span
								></span
							>
							<span class="rail-item"
								><svg class="od-icon" aria-hidden="true"><use href="#i-chart" /></svg><span
									>Reports</span
								></span
							>
						</div>
						<div class="rail-bottom">
							<span class="rail-item"
								><svg class="od-icon" aria-hidden="true"><use href="#i-help" /></svg><span
									>Help</span
								></span
							>
							<div class="rail-user">
								<span class="avatar avatar--small">AO</span><span class="rail-user-meta"
									><strong>Amara O.</strong><small>Owner</small></span
								>
							</div>
						</div>
					</aside>
					<div class="app-frame">
						<div class="app-toolbar">
							<div class="app-context">
								<span class="app-overline">Workspace</span><span class="app-shop"
									>All shops<svg class="od-icon" aria-hidden="true"><use href="#i-chevron" /></svg
									></span
								>
							</div>
							<div class="app-tools">
								<span class="live-badge"><i></i>Live</span><span class="app-icon"
									><svg class="od-icon" aria-hidden="true"><use href="#i-bell" /></svg></span
								><span class="avatar">AO</span>
							</div>
						</div>
						<div class="app-content">
							<div class="app-title-row">
								<div>
									<p class="app-kicker">Portfolio overview</p>
									<h2>Good morning, Amara</h2>
								</div>
								<span class="app-date">Sample data · 09:41</span>
							</div>
							<div class="app-stats">
								<div class="app-stat">
									<span>Sales today</span><strong>$7,840</strong><small class="trend trend--up"
										>+12.4%</small
									>
								</div>
								<div class="app-stat">
									<span>Transactions</span><strong>1,284</strong><small class="trend trend--up"
										>+8.1%</small
									>
								</div>
								<div class="app-stat">
									<span>Approval rate</span><strong>98.6%</strong><small class="trend"
										>Last 7 days</small
									>
								</div>
							</div>
							<div class="app-grid">
								<div class="app-panel app-chart">
									<div class="panel-head">
										<div><span class="panel-kicker">Net sales</span><strong>$48,240</strong></div>
										<span class="mini-chip">Last 7 days</span>
									</div>
									<svg class="chart-svg" viewBox="0 0 560 170" role="presentation">
										<defs
											><linearGradient id="heroChartFill" x1="0" y1="0" x2="0" y2="1"
												><stop offset="0%" stop-color="#7C5CFF" stop-opacity=".28" /><stop
													offset="100%"
													stop-color="#7C5CFF"
													stop-opacity="0"
												/></linearGradient
											></defs
										>
										<g class="chart-grid-lines"
											><path d="M0 32h560M0 78h560M0 124h560M0 166h560" /></g
										>
										<path
											d="M0 142C42 138 62 115 98 121S154 91 190 104S247 77 282 84S337 55 374 68S432 44 468 55S520 31 560 39V170H0Z"
											fill="url(#heroChartFill)"
										/>
										<path
											d="M0 142C42 138 62 115 98 121S154 91 190 104S247 77 282 84S337 55 374 68S432 44 468 55S520 31 560 39"
											fill="none"
											stroke="#7C5CFF"
											stroke-width="2.4"
											stroke-linecap="round"
										/>
										<circle cx="560" cy="39" r="4" fill="#7C5CFF" stroke="#fff" stroke-width="2" />
									</svg>
									<div class="chart-axis">
										<span>Mon</span><span>Tue</span><span>Wed</span><span>Thu</span><span>Fri</span
										><span>Sat</span><span>Sun</span>
									</div>
								</div>
								<div class="app-panel app-branches">
									<div class="panel-head panel-head--stack">
										<div>
											<span class="panel-kicker">Branch pulse</span><strong>12 shops</strong>
										</div>
										<span class="status-dot status-dot--online">All online</span>
									</div>
									<div class="branch-mini-list">
										<div class="branch-mini">
											<div class="branch-mini-head">
												<span>Central Flagship</span><strong>$14.3k</strong>
											</div>
											<span class="progress"><i style="width: 92%"></i></span>
										</div>
										<div class="branch-mini">
											<div class="branch-mini-head">
												<span>Riverside</span><strong>$10.6k</strong>
											</div>
											<span class="progress"><i style="width: 74%"></i></span>
										</div>
										<div class="branch-mini">
											<div class="branch-mini-head">
												<span>Northgate</span><strong>$8.1k</strong>
											</div>
											<span class="progress"><i style="width: 57%"></i></span>
										</div>
										<div class="branch-mini">
											<div class="branch-mini-head"><span>Airport</span><strong>$6.7k</strong></div>
											<span class="progress"><i style="width: 47%"></i></span>
										</div>
									</div>
								</div>
							</div>
						</div>
					</div>
				</div>
				<div class="hero-float" aria-hidden="true">
					<span class="float-icon"
						><svg class="od-icon" aria-hidden="true"><use href="#i-check" /></svg></span
					>
					<span class="float-copy"
						><small>Payment approved</small><strong>POS-04 · $186.00</strong></span
					>
					<span class="float-time">Now</span>
				</div>
			</div>
		</div>
	</section>
	<section class="section operations" id="operations">
		<div class="container">
			<div class="section-heading reveal">
				<div>
					<p class="eyebrow">Trusted business operations</p>
					<h2>A calmer way to run a distributed business.</h2>
				</div>
				<p class="section-lede">
					BizOne brings shops, people, sales and payments into one operating rhythm — so teams can
					move quickly without losing control.
				</p>
			</div>
			<div class="ops-layout">
				<div class="ops-board reveal">
					<div class="ops-board-head">
						<div>
							<span class="panel-kicker">Network overview</span>
							<h3>Every shop, one live picture.</h3>
						</div>
						<span class="mini-chip">Sample preview</span>
					</div>
					<div class="shop-list">
						<div class="shop-row">
							<span class="shop-icon"
								><svg class="od-icon" aria-hidden="true"><use href="#i-store" /></svg></span
							>
							<div class="shop-meta">
								<strong>Central Flagship</strong><span>Central district · 4 terminals</span>
							</div>
							<span class="status-pill status-pill--online">Online</span>
							<strong class="shop-sales">$14.3k</strong>
						</div>
						<div class="shop-row">
							<span class="shop-icon"
								><svg class="od-icon" aria-hidden="true"><use href="#i-store" /></svg></span
							>
							<div class="shop-meta">
								<strong>Riverside</strong><span>West district · 3 terminals</span>
							</div>
							<span class="status-pill status-pill--online">Online</span>
							<strong class="shop-sales">$10.6k</strong>
						</div>
						<div class="shop-row">
							<span class="shop-icon"
								><svg class="od-icon" aria-hidden="true"><use href="#i-store" /></svg></span
							>
							<div class="shop-meta">
								<strong>Northgate</strong><span>North district · 2 terminals</span>
							</div>
							<span class="status-pill status-pill--busy">Busy</span>
							<strong class="shop-sales">$8.1k</strong>
						</div>
						<div class="shop-row">
							<span class="shop-icon"
								><svg class="od-icon" aria-hidden="true"><use href="#i-store" /></svg></span
							>
							<div class="shop-meta">
								<strong>Airport</strong><span>Terminal 2 · 3 terminals</span>
							</div>
							<span class="status-pill status-pill--online">Online</span>
							<strong class="shop-sales">$6.7k</strong>
						</div>
					</div>
					<div class="ops-activity">
						<div class="activity-row">
							<span class="activity-dot activity-dot--green"></span>
							<span class="activity-copy"
								><strong>Payment approved</strong><small>POS-04 · Central Flagship</small></span
							>
							<strong class="activity-amount">$186.00</strong>
							<span class="activity-time">2 min</span>
						</div>
						<div class="activity-row">
							<span class="activity-dot"></span>
							<span class="activity-copy"
								><strong>Sale created</strong><small>#10483 · Riverside</small></span
							>
							<strong class="activity-amount">$74.50</strong>
							<span class="activity-time">4 min</span>
						</div>
						<div class="activity-row">
							<span class="activity-dot activity-dot--muted"></span>
							<span class="activity-copy"
								><strong>Shift handover complete</strong><small>Northgate · 3 employees</small
								></span
							>
							<span class="activity-time">11 min</span>
						</div>
					</div>
				</div>
				<div class="ops-points">
					<article class="ops-point reveal" style="--delay: 60ms">
						<span class="icon-tile"
							><svg class="od-icon" aria-hidden="true"><use href="#i-layers" /></svg></span
						>
						<div>
							<h3>Every branch in one view</h3>
							<p>See shop status, activity and performance without chasing separate reports.</p>
						</div>
					</article>
					<article class="ops-point reveal" style="--delay: 100ms">
						<span class="icon-tile"
							><svg class="od-icon" aria-hidden="true"><use href="#i-users" /></svg></span
						>
						<div>
							<h3>Teams working from one playbook</h3>
							<p>
								Assign employees, define access and keep sales activity visible across locations.
							</p>
						</div>
					</article>
					<article class="ops-point reveal" style="--delay: 140ms">
						<span class="icon-tile"
							><svg class="od-icon" aria-hidden="true"><use href="#i-route" /></svg></span
						>
						<div>
							<h3>Payments with a clear trail</h3>
							<p>Follow each payment from sale creation to terminal approval and reconciliation.</p>
						</div>
					</article>
				</div>
			</div>
		</div>
	</section>

	<section class="section features" id="features">
		<div class="container">
			<div class="section-heading reveal">
				<div>
					<p class="eyebrow">Core features</p>
					<h2>Everything you need to operate with confidence.</h2>
				</div>
				<p class="section-lede">
					A connected set of tools for the people running the business, the teams serving customers
					and the developers extending what comes next.
				</p>
			</div>
			<div class="feature-grid">
				<article class="feature-card reveal">
					<span class="feature-icon"
						><svg class="od-icon" aria-hidden="true"><use href="#i-store" /></svg></span
					>
					<h3>Multi-branch management</h3>
					<p>
						Bring every shop into one operating view, with clear status and performance across
						locations.
					</p>
				</article>
				<article class="feature-card reveal" style="--delay: 40ms">
					<span class="feature-icon"
						><svg class="od-icon" aria-hidden="true"><use href="#i-users" /></svg></span
					>
					<h3>Employee management</h3>
					<p>
						Assign team members to shops, define responsibilities and keep activity accountable.
					</p>
				</article>
				<article class="feature-card reveal" style="--delay: 80ms">
					<span class="feature-icon"
						><svg class="od-icon" aria-hidden="true"><use href="#i-card" /></svg></span
					>
					<h3>POS terminal management</h3>
					<p>
						Connect physical terminals to the right shop and see which devices are ready to take
						payments.
					</p>
				</article>
				<article class="feature-card reveal" style="--delay: 120ms">
					<span class="feature-icon"
						><svg class="od-icon" aria-hidden="true"><use href="#i-receipt" /></svg></span
					>
					<h3>Smart sales management</h3>
					<p>
						Create sales from a phone, keep every order linked to its branch and connect it to the
						right employee.
					</p>
				</article>
				<article class="feature-card reveal">
					<span class="feature-icon"
						><svg class="od-icon" aria-hidden="true"><use href="#i-route" /></svg></span
					>
					<h3>Payment orchestration</h3>
					<p>
						Route payment requests to the assigned terminal and follow each transaction through its
						lifecycle.
					</p>
				</article>
				<article class="feature-card reveal" style="--delay: 40ms">
					<span class="feature-icon"
						><svg class="od-icon" aria-hidden="true"><use href="#i-cash" /></svg></span
					>
					<h3>Cash reconciliation</h3>
					<p>Match cash, card and terminal activity so daily close is clear and controlled.</p>
				</article>
				<article class="feature-card reveal" style="--delay: 80ms">
					<span class="feature-icon"
						><svg class="od-icon" aria-hidden="true"><use href="#i-chart" /></svg></span
					>
					<h3>Centralised analytics</h3>
					<p>Read sales, transactions and branch performance from a single source of truth.</p>
				</article>
				<article class="feature-card reveal" style="--delay: 120ms">
					<span class="feature-icon"
						><svg class="od-icon" aria-hidden="true"><use href="#i-code" /></svg></span
					>
					<h3>Developer API</h3>
					<p>
						Integrate business operations, sales and payment orchestration into your own
						applications.
					</p>
				</article>
			</div>
		</div>
	</section>

	<section class="section features" id="business-tools" style="border-top: 0;">
		<div class="container">
			<div class="section-heading reveal">
				<div>
					<p class="eyebrow">Built into your dashboard</p>
					<h2>Everything else your business runs on.</h2>
				</div>
				<p class="section-lede">
					Beyond the shop floor — invoicing, projects, events and growth tools live in the same
					workspace, under the same login.
				</p>
			</div>
			<div class="feature-grid" style="grid-template-columns: repeat(5, minmax(0, 1fr));">
				<article class="feature-card reveal">
					<span class="feature-icon"
						><svg class="od-icon" aria-hidden="true"><use href="#i-receipt" /></svg></span
					>
					<h3>Invoicing</h3>
					<p>Create invoices, track outstanding balances and record payments against them.</p>
					{#if data.loggedIn}<a
							class="button button--ghost button--small"
							style="margin-top: 18px;"
							href="/dashboard/invoices"
							>Open invoices<svg class="od-icon" aria-hidden="true"><use href="#i-arrow" /></svg></a
						>{:else}<a
							class="button button--ghost button--small"
							style="margin-top: 18px;"
							href="/signup"
							>Get started<svg class="od-icon" aria-hidden="true"><use href="#i-arrow" /></svg></a
						>{/if}
				</article>
				<article class="feature-card reveal" style="--delay: 40ms">
					<span class="feature-icon"
						><svg class="od-icon" aria-hidden="true"><use href="#i-layers" /></svg></span
					>
					<h3>Projects</h3>
					<p>Plan work, assign staff, track tasks, expenses and calls per project.</p>
					{#if data.loggedIn}<a
							class="button button--ghost button--small"
							style="margin-top: 18px;"
							href="/dashboard/projects"
							>Open projects<svg class="od-icon" aria-hidden="true"><use href="#i-arrow" /></svg></a
						>{:else}<a
							class="button button--ghost button--small"
							style="margin-top: 18px;"
							href="/signup"
							>Get started<svg class="od-icon" aria-hidden="true"><use href="#i-arrow" /></svg></a
						>{/if}
				</article>
				<article class="feature-card reveal" style="--delay: 80ms">
					<span class="feature-icon"
						><svg class="od-icon" aria-hidden="true"><use href="#i-users" /></svg></span
					>
					<h3>Events &amp; ticketing</h3>
					<p>Sell tickets, validate discount codes and check attendees in with QR codes.</p>
					{#if data.loggedIn}<a
							class="button button--ghost button--small"
							style="margin-top: 18px;"
							href="/dashboard/events"
							>Open events<svg class="od-icon" aria-hidden="true"><use href="#i-arrow" /></svg></a
						>{:else}<a
							class="button button--ghost button--small"
							style="margin-top: 18px;"
							href="/signup"
							>Get started<svg class="od-icon" aria-hidden="true"><use href="#i-arrow" /></svg></a
						>{/if}
				</article>
				<article class="feature-card reveal" style="--delay: 120ms">
					<span class="feature-icon"
						><svg class="od-icon" aria-hidden="true"><use href="#i-grid" /></svg></span
					>
					<h3>Brand Kit</h3>
					<p>Generate a website starter for your brand, briefed straight from your dashboard.</p>
					{#if data.loggedIn}<a
							class="button button--ghost button--small"
							style="margin-top: 18px;"
							href="/dashboard/brand-kit"
							>Open brand kit<svg class="od-icon" aria-hidden="true"><use href="#i-arrow" /></svg
							></a
						>{:else}<a
							class="button button--ghost button--small"
							style="margin-top: 18px;"
							href="/signup"
							>Get started<svg class="od-icon" aria-hidden="true"><use href="#i-arrow" /></svg></a
						>{/if}
				</article>
				<article class="feature-card reveal" style="--delay: 160ms">
					<span class="feature-icon"
						><svg class="od-icon" aria-hidden="true"><use href="#i-chart" /></svg></span
					>
					<h3>Marketing</h3>
					<p>Connect Mailchimp, Brevo and Make to reach customers where they are.</p>
					{#if data.loggedIn}<a
							class="button button--ghost button--small"
							style="margin-top: 18px;"
							href="/dashboard/marketing"
							>Open marketing<svg class="od-icon" aria-hidden="true"><use href="#i-arrow" /></svg
							></a
						>{:else}<a
							class="button button--ghost button--small"
							style="margin-top: 18px;"
							href="/signup"
							>Get started<svg class="od-icon" aria-hidden="true"><use href="#i-arrow" /></svg></a
						>{/if}
				</article>
			</div>
		</div>
	</section>
	<section class="section process" id="how-it-works">
		<div class="container">
			<div class="section-heading process-heading reveal">
				<div>
					<p class="eyebrow">How it works</p>
					<h2>From setup to oversight, without the operational drag.</h2>
				</div>
				<p class="section-lede">
					One connected flow takes you from registering the business to monitoring every branch —
					with the same people, shops and terminals throughout.
				</p>
			</div>
			<ol class="step-grid">
				<li class="step reveal">
					<span class="step-label">Foundation</span><span class="step-number">01</span>
					<h3>Register your business</h3>
					<p>
						Create your workspace, add your shops and set the structure that matches how you
						operate.
					</p>
				</li>
				<li class="step reveal" style="--delay: 60ms">
					<span class="step-label">Connect</span><span class="step-number">02</span>
					<h3>Assign people and terminals</h3>
					<p>Give each team member the right access and connect POS terminals to their shops.</p>
				</li>
				<li class="step reveal" style="--delay: 120ms">
					<span class="step-label">Operate</span><span class="step-number">03</span>
					<h3>Create sales and take payments</h3>
					<p>
						Employees create sales from their smartphones and initiate payment on the assigned
						terminal.
					</p>
				</li>
				<li class="step reveal" style="--delay: 180ms">
					<span class="step-label">Oversee</span><span class="step-number">04</span>
					<h3>Track everything centrally</h3>
					<p>
						Monitor transactions, reconcile activity and compare branch performance from one
						dashboard.
					</p>
				</li>
			</ol>
		</div>
	</section>
	<section class="section api-section" id="api">
		<div class="api-background" aria-hidden="true">
			<div class="api-glow"></div>
			<div class="api-grid-lines"></div>
		</div>
		<div class="api-grid container">
			<div class="api-copy reveal">
				<p class="eyebrow eyebrow--dark"><span class="eyebrow-dot"></span>BizOne API</p>
				<h2>Build on top of BizOne.</h2>
				<p class="api-lede">
					Give your product access to the same operational core — business management, sales and
					payment orchestration — through a developer-friendly API.
				</p>
				<div class="api-capabilities" aria-label="API capability areas">
					<span class="api-pill"
						><svg class="od-icon" aria-hidden="true"><use href="#i-store" /></svg>Business
						operations</span
					>
					<span class="api-pill"
						><svg class="od-icon" aria-hidden="true"><use href="#i-receipt" /></svg>Sales</span
					>
					<span class="api-pill"
						><svg class="od-icon" aria-hidden="true"><use href="#i-route" /></svg>Payment
						orchestration</span
					>
				</div>
				<button class="button button--light" type="button" onclick={() => openLead('developer')}
					>Explore Developer API<svg class="od-icon" aria-hidden="true"><use href="#i-arrow" /></svg
					></button
				>
				<p class="api-footnote">API access and integration details are available on request.</p>
			</div>

			<div class="code-workspace reveal" style="--delay: 80ms">
				<div class="code-window">
					<div class="code-titlebar">
						<span class="window-dots" aria-hidden="true"><i></i><i></i><i></i></span>
						<span class="code-filename"
							>{codeTab === 'sale'
								? 'create-sale.js'
								: codeTab === 'payment'
									? 'initiate-payment.js'
									: 'list-terminals.js'}</span
						>
						<button
							class="copy-button"
							type="button"
							onclick={copyCode}
							aria-label="Copy code example"
							><svg class="od-icon" aria-hidden="true"><use href="#i-copy" /></svg><span
								>{copyLabel}</span
							></button
						>
					</div>
					<div class="code-tabs" role="tablist" aria-label="API examples">
						<button
							class="code-tab {codeTab === 'sale' ? 'is-active' : ''}"
							type="button"
							role="tab"
							aria-selected={codeTab === 'sale'}
							aria-controls="panel-sale"
							tabindex={codeTab === 'sale' ? 0 : -1}
							onclick={() => selectCodeTab('sale')}>Create a sale</button
						>
						<button
							class="code-tab {codeTab === 'payment' ? 'is-active' : ''}"
							type="button"
							role="tab"
							aria-selected={codeTab === 'payment'}
							aria-controls="panel-payment"
							tabindex={codeTab === 'payment' ? 0 : -1}
							onclick={() => selectCodeTab('payment')}>Initiate payment</button
						>
						<button
							class="code-tab {codeTab === 'terminal' ? 'is-active' : ''}"
							type="button"
							role="tab"
							aria-selected={codeTab === 'terminal'}
							aria-controls="panel-terminal"
							tabindex={codeTab === 'terminal' ? 0 : -1}
							onclick={() => selectCodeTab('terminal')}>List terminals</button
						>
					</div>
					{#if codeTab === 'sale'}
						<div class="code-panel" id="panel-sale" role="tabpanel" aria-labelledby="tab-sale">
							<pre class="code-block" tabindex="0"><code
									><span class="code-line"
										><span class="code-keyword">const</span> sale = <span class="code-keyword"
											>await</span
										> bizone.sales.<span class="code-fn">create</span>(&#123;</span
									><span class="code-line">  shop: <span class="code-string">"shop_central"</span
										>,</span
									><span class="code-line">  employee: <span class="code-string">"emp_1042"</span
										>,</span
									><span class="code-line">  items: [</span><span
										class="code-line">    &#123; sku: <span class="code-string">"SKU-204"</span
										>, qty: <span class="code-number">2</span>, price: <span class="code-number"
											>12500</span
										> &#125;,</span
									><span class="code-line">    &#123; sku: <span class="code-string">"SKU-118"</span
										>, qty: <span class="code-number">1</span>, price: <span class="code-number"
											>4800</span
										> &#125;</span
									><span class="code-line">  ],</span><span class="code-line">  currency: <span
											class="code-string">"USD"</span
										></span
									><span class="code-line">&#125;);</span></code
								></pre>
						</div>
					{:else if codeTab === 'payment'}
						<div
							class="code-panel"
							id="panel-payment"
							role="tabpanel"
							aria-labelledby="tab-payment"
						>
							<pre class="code-block" tabindex="0"><code
									><span class="code-line"
										><span class="code-keyword">const</span> payment = <span class="code-keyword"
											>await</span
										> bizone.payments.<span class="code-fn">initiate</span>(&#123;</span
									><span class="code-line">  sale: sale.id,</span><span
										class="code-line">  terminal: <span class="code-string">"pos_central_01"</span
										>,</span
									><span class="code-line">  method: <span class="code-string">"card"</span>,</span
									><span class="code-line">  amount: sale.total,</span><span
										class="code-line">  callback: <span class="code-string"
											>"https://your-app.dev/webhooks/payment"</span
										></span
									><span class="code-line">&#125;);</span><span class="code-line"></span><span
										class="code-line"
										><span class="code-comment">// Follow the payment through its lifecycle</span
										></span
									><span class="code-line"
										><span class="code-keyword">const</span> status = <span class="code-keyword"
											>await</span
										> bizone.payments.<span class="code-fn">retrieve</span>(payment.id);</span
									></code
								></pre>
						</div>
					{:else}
						<div
							class="code-panel"
							id="panel-terminal"
							role="tabpanel"
							aria-labelledby="tab-terminal"
						>
							<pre class="code-block" tabindex="0"><code
									><span class="code-line"
										><span class="code-keyword">const</span> terminals = <span class="code-keyword"
											>await</span
										> bizone.terminals.<span class="code-fn">list</span>(&#123;</span
									><span class="code-line">  shop: <span class="code-string">"shop_central"</span
										>,</span
									><span class="code-line">  status: <span class="code-string">"active"</span></span
									><span class="code-line">&#125;);</span><span class="code-line"></span><span
										class="code-line"
										>terminals.<span class="code-fn">forEach</span>((terminal) =&gt; &#123;</span
									><span class="code-line">  console.<span class="code-fn">log</span
										>(terminal.id, terminal.status);</span
									><span class="code-line">&#125;);</span><span class="code-line"></span><span
										class="code-line"
										><span class="code-comment">// Use an assigned terminal to take a payment</span
										></span
									></code
								></pre>
						</div>
					{/if}
					<div class="code-footer">
						<span>Illustrative API examples</span><span>JavaScript</span>
					</div>
				</div>
			</div>
		</div>
	</section>

	<section class="section preview-section" id="preview">
		<div class="container">
			<div class="preview-heading reveal">
				<div>
					<p class="eyebrow">Business dashboard preview</p>
					<h2>Every branch. One control centre.</h2>
				</div>
				<p class="section-lede">
					A single view of sales, shops, terminals and payments — built for owners who need the full
					picture without the noise.
				</p>
			</div>

			<div
				class="preview-frame reveal"
				role="img"
				aria-label="Illustrative BizOne business dashboard showing total sales, active shops, completed transactions, pending payments, recent transactions and branch performance"
			>
				<div class="preview-app">
					<aside class="preview-side">
						<div class="preview-brand">
							<span class="preview-brand-mark">B</span><span class="preview-brand-word"
								>Biz <b>One</b></span
							>
						</div>
						<div class="preview-nav">
							<span class="preview-nav-item is-active"
								><svg class="od-icon" aria-hidden="true"><use href="#i-grid" /></svg><span
									>Overview</span
								></span
							>
							<span class="preview-nav-item"
								><svg class="od-icon" aria-hidden="true"><use href="#i-store" /></svg><span
									>Branches</span
								></span
							>
							<span class="preview-nav-item"
								><svg class="od-icon" aria-hidden="true"><use href="#i-users" /></svg><span
									>Employees</span
								></span
							>
							<span class="preview-nav-item"
								><svg class="od-icon" aria-hidden="true"><use href="#i-card" /></svg><span
									>Terminals</span
								></span
							>
							<span class="preview-nav-item"
								><svg class="od-icon" aria-hidden="true"><use href="#i-receipt" /></svg><span
									>Sales</span
								></span
							>
							<span class="preview-nav-item"
								><svg class="od-icon" aria-hidden="true"><use href="#i-route" /></svg><span
									>Payments</span
								></span
							>
							<span class="preview-nav-item"
								><svg class="od-icon" aria-hidden="true"><use href="#i-chart" /></svg><span
									>Reports</span
								></span
							>
						</div>
						<div class="preview-side-foot">
							<span class="preview-nav-item"
								><svg class="od-icon" aria-hidden="true"><use href="#i-help" /></svg><span
									>Help centre</span
								></span
							>
							<div class="preview-user">
								<span class="avatar avatar--small">AO</span><span class="preview-user-meta"
									><strong>Amara O.</strong><small>Owner</small></span
								>
							</div>
						</div>
					</aside>

					<div class="preview-main">
						<div class="preview-topbar">
							<div class="preview-brand preview-brand--mobile">
								<span class="preview-brand-mark">B</span><span class="preview-brand-word"
									>Biz <b>One</b></span
								>
							</div>
							<div class="preview-title">
								<h3>Business overview</h3>
								<p>Sample dashboard preview</p>
							</div>
							<div class="preview-controls">
								<span class="preview-date"
									>Last 30 days<svg class="od-icon" aria-hidden="true"
										><use href="#i-chevron" /></svg
									></span
								><span class="avatar avatar--small">AO</span>
							</div>
						</div>

						<div class="preview-body">
							<div class="preview-demo-bar">
								<span class="demo-badge"><i></i>Sample data</span>
								<span>Illustrative interface for the BizOne dashboard.</span>
								<span class="preview-shop"
									>All shops<svg class="od-icon" aria-hidden="true"><use href="#i-chevron" /></svg
									></span
								>
							</div>

							<div class="preview-metrics">
								<div class="preview-metric">
									<span>Total sales</span><strong>$284,920</strong><small class="trend trend--up"
										>+12.8% vs. previous period</small
									>
								</div>
								<div class="preview-metric">
									<span>Active shops</span><strong>12</strong><small>Across 5 districts</small>
								</div>
								<div class="preview-metric">
									<span>Completed transactions</span><strong>8,642</strong><small
										class="trend trend--up">98.6% approval</small
									>
								</div>
								<div class="preview-metric">
									<span>Pending payments</span><strong>$12,480</strong><small
										>24 awaiting completion</small
									>
								</div>
							</div>

							<div class="preview-grid">
								<div class="preview-panel preview-chart-panel">
									<div class="preview-panel-head">
										<div>
											<span class="panel-kicker">Sales performance</span>
											<h4>Revenue across all branches</h4>
										</div>
										<div class="chart-legend">
											<span><i class="legend-dot legend-dot--purple"></i>This period</span><span
												><i class="legend-dot legend-dot--muted"></i>Previous</span
											>
										</div>
									</div>
									<svg class="preview-chart-svg" viewBox="0 0 760 270" aria-hidden="true">
										<defs
											><linearGradient id="previewChartFill" x1="0" y1="0" x2="0" y2="1"
												><stop offset="0%" stop-color="#6D4AFF" stop-opacity=".22" /><stop
													offset="100%"
													stop-color="#6D4AFF"
													stop-opacity="0"
												/></linearGradient
											></defs
										>
										<g class="chart-grid-lines"
											><path d="M0 44h760M0 104h760M0 164h760M0 224h760" /></g
										>
										<path
											d="M0 212C53 208 74 180 125 186S206 144 260 158S340 109 396 124S472 84 530 99S620 58 680 72S728 47 760 55"
											fill="none"
											stroke="#C9C3DD"
											stroke-width="2"
											stroke-linecap="round"
											stroke-dasharray="5 7"
										/>
										<path
											d="M0 226C48 218 75 191 123 198S201 151 254 166S333 104 392 121S467 73 526 88S616 43 675 61S729 36 760 44V270H0Z"
											fill="url(#previewChartFill)"
										/>
										<path
											d="M0 226C48 218 75 191 123 198S201 151 254 166S333 104 392 121S467 73 526 88S616 43 675 61S729 36 760 44"
											fill="none"
											stroke="#6D4AFF"
											stroke-width="2.6"
											stroke-linecap="round"
										/>
										<circle cx="760" cy="44" r="4" fill="#6D4AFF" stroke="#fff" stroke-width="2" />
									</svg>
									<div class="preview-axis">
										<span>01 Nov</span><span>05 Nov</span><span>09 Nov</span><span>13 Nov</span
										><span>17 Nov</span><span>21 Nov</span><span>25 Nov</span><span>30 Nov</span>
									</div>
								</div>

								<div class="preview-panel preview-branches-panel">
									<div class="preview-panel-head">
										<div>
											<span class="panel-kicker">Branch performance</span>
											<h4>Sales by location</h4>
										</div>
									</div>
									<div class="preview-branch-list">
										<div class="preview-branch">
											<div class="preview-branch-head">
												<span class="branch-name"><i class="branch-dot"></i>Central Flagship</span
												><strong>$84.2k</strong>
											</div>
											<span class="progress progress--lg"><i style="width: 88%"></i></span>
											<span class="preview-branch-meta"
												><span>Contribution 29.5%</span><span class="trend trend--up">+18.2%</span
												></span
											>
										</div>
										<div class="preview-branch">
											<div class="preview-branch-head">
												<span class="branch-name"><i class="branch-dot"></i>Riverside</span><strong
													>$62.8k</strong
												>
											</div>
											<span class="progress progress--lg"><i style="width: 68%"></i></span>
											<span class="preview-branch-meta"
												><span>Contribution 22.0%</span><span class="trend trend--up">+11.4%</span
												></span
											>
										</div>
										<div class="preview-branch">
											<div class="preview-branch-head">
												<span class="branch-name"><i class="branch-dot"></i>Northgate</span><strong
													>$48.1k</strong
												>
											</div>
											<span class="progress progress--lg"><i style="width: 52%"></i></span>
											<span class="preview-branch-meta"
												><span>Contribution 16.9%</span><span class="trend trend--up">+6.8%</span
												></span
											>
										</div>
										<div class="preview-branch">
											<div class="preview-branch-head">
												<span class="branch-name"><i class="branch-dot"></i>Airport</span><strong
													>$39.6k</strong
												>
											</div>
											<span class="progress progress--lg"><i style="width: 41%"></i></span>
											<span class="preview-branch-meta"
												><span>Contribution 13.9%</span><span class="trend trend--up">+4.2%</span
												></span
											>
										</div>
									</div>
								</div>
							</div>

							<div class="preview-panel preview-transactions">
								<div class="preview-panel-head">
									<div>
										<span class="panel-kicker">Recent transactions</span>
										<h4>Latest payment activity</h4>
									</div>
									<span class="preview-link">Last 24 hours</span>
								</div>
								<div class="table-scroll">
									<table class="preview-table">
										<caption class="sr-only">Recent sample transactions</caption>
										<thead
											><tr
												><th>Receipt</th><th>Shop</th><th>Cashier</th><th>Amount</th><th>Status</th
												><th>Time</th></tr
											></thead
										>
										<tbody>
											<tr
												><td>#10482</td><td class="col-shop">Central Flagship</td><td
													class="col-cashier">Amara O.</td
												><td class="amount">$1,248.00</td><td
													><span class="status-pill status-pill--online">Completed</span></td
												><td>09:41</td></tr
											>
											<tr
												><td>#10481</td><td class="col-shop">Riverside</td><td class="col-cashier"
													>Daniel K.</td
												><td class="amount">$326.50</td><td
													><span class="status-pill status-pill--online">Completed</span></td
												><td>09:38</td></tr
											>
											<tr
												><td>#10480</td><td class="col-shop">Northgate</td><td class="col-cashier"
													>Maya T.</td
												><td class="amount">$89.00</td><td
													><span class="status-pill status-pill--busy">Pending</span></td
												><td>09:32</td></tr
											>
											<tr
												><td>#10479</td><td class="col-shop">Airport</td><td class="col-cashier"
													>Joel A.</td
												><td class="amount">$542.20</td><td
													><span class="status-pill status-pill--online">Completed</span></td
												><td>09:24</td></tr
											>
											<tr
												><td>#10478</td><td class="col-shop">Central Flagship</td><td
													class="col-cashier">Amara O.</td
												><td class="amount">$1,120.00</td><td
													><span class="status-pill status-pill--online">Completed</span></td
												><td>09:18</td></tr
											>
										</tbody>
									</table>
								</div>
							</div>
						</div>
					</div>
				</div>
			</div>
		</div>
	</section>

	<section class="final-cta-section">
		<div class="container">
			<div class="final-cta reveal">
				<div class="final-cta-grid" aria-hidden="true"></div>
				<div class="final-cta-orb final-cta-orb--one" aria-hidden="true"></div>
				<div class="final-cta-orb final-cta-orb--two" aria-hidden="true"></div>
				<p class="eyebrow eyebrow--dark"><span class="eyebrow-dot"></span>One control centre</p>
				<h2>Your business. Every branch. One control centre.</h2>
				<p>
					Bring your shops, teams, sales and payments into one platform built to grow with your
					business.
				</p>
				{#if data.loggedIn}
					<a class="button button--light" href="/dashboard"
						>Open dashboard<svg class="od-icon" aria-hidden="true"><use href="#i-arrow" /></svg></a
					>
				{:else}
					<a class="button button--light" href="/signup"
						>Get Started Today<svg class="od-icon" aria-hidden="true"><use href="#i-arrow" /></svg
						></a
					>
				{/if}
				<span class="final-cta-note"
					>Business operations · Payment orchestration · Developer API</span
				>
			</div>
		</div>
	</section>
</main>

<footer class="site-footer">
	<div class="container">
		<div class="footer-top">
			<div class="footer-brand">
				<a class="brand" href="#top" aria-label="BizOne home">
					<span class="brand-mark" aria-hidden="true"
						><img src="/logo.svg" alt="" width="38" height="38" /></span
					>
					<span class="brand-word">Biz<span>One</span></span>
				</a>
				<p>The business operations and payment orchestration platform from BizOne.</p>
				<div class="social-links" aria-label="BizOne social links">
					<a
						href="https://www.linkedin.com"
						target="_blank"
						rel="noopener noreferrer"
						aria-label="BizOne on LinkedIn"
						><svg class="od-icon" aria-hidden="true"><use href="#i-linkedin" /></svg></a
					>
					<a href="https://x.com" target="_blank" rel="noopener noreferrer" aria-label="BizOne on X"
						><svg class="od-icon" aria-hidden="true"><use href="#i-x" /></svg></a
					>
					<a
						href="https://www.instagram.com"
						target="_blank"
						rel="noopener noreferrer"
						aria-label="BizOne on Instagram"
						><svg class="od-icon" aria-hidden="true"><use href="#i-instagram" /></svg></a
					>
				</div>
			</div>

			<div class="footer-col">
				<h3>Product</h3>
				<a href="#operations">Platform</a>
				<a href="#features">Core features</a>
				<a href="#business-tools">Business tools</a>
				<a href="#how-it-works">How it works</a>
				<a href="#preview">Dashboard preview</a>
			</div>
			<div class="footer-col">
				<h3>Developer API</h3>
				<a href="#api">API overview</a>
				<a href="#api">Code examples</a>
				<button class="footer-link" type="button" onclick={() => openLead('developer')}
					>Request API access</button
				>
			</div>
			<div class="footer-col">
				<h3>Company</h3>
				<button class="footer-link" type="button" onclick={openAbout}>About</button>
				<button class="footer-link" type="button" onclick={() => openLead('business')}
					>Contact</button
				>
				<a href="#top">Back to top</a>
			</div>
		</div>

		<div class="footer-bottom">
			<span>© {year} BizOne. All rights reserved.</span>
			<span>One platform. Every branch.</span>
		</div>
	</div>
</footer>

<dialog
	class="modal"
	id="lead-dialog"
	aria-labelledby="lead-title"
	bind:this={leadDialog}
	onclick={(e) => {
		if (e.target === leadDialog) closeDialogs();
	}}
>
	<div class="modal-shell">
		<button class="modal-close" type="button" onclick={closeDialogs} aria-label="Close dialog"
			><svg class="od-icon" aria-hidden="true"><use href="#i-close" /></svg></button
		>
		<div class="modal-heading">
			<span class="modal-mark" aria-hidden="true">B</span>
			<p class="overline">BizOne</p>
			<h2 id="lead-title">
				{leadKind === 'developer' ? 'Explore the BizOne API' : 'Start with BizOne'}
			</h2>
			<p>
				{leadKind === 'developer'
					? 'Integrate business operations, sales and payment orchestration into your product. Request developer access below.'
					: 'Tell us a little about your business and we’ll prepare the right next step.'}
			</p>
		</div>
		{#if !leadSent}
			<form class="lead-form" novalidate onsubmit={submitLead}>
				<div class="form-field">
					<label for="lead-name"
						>Full name <span class="required-mark" aria-hidden="true">*</span><span class="sr-only"
							>(required)</span
						></label
					>
					<input
						id="lead-name"
						name="name"
						type="text"
						autocomplete="name"
						placeholder="Amara Okafor"
						required
						bind:value={leadName}
						aria-invalid={leadErrors.name ? 'true' : undefined}
						aria-describedby="lead-name-error"
					/>
					<p class="field-error" id="lead-name-error" aria-live="polite">{leadErrors.name ?? ''}</p>
				</div>
				<div class="form-field">
					<label for="lead-email"
						>Work email <span class="required-mark" aria-hidden="true">*</span><span class="sr-only"
							>(required)</span
						></label
					>
					<input
						id="lead-email"
						name="email"
						type="email"
						autocomplete="email"
						placeholder="you@company.com"
						required
						bind:value={leadEmail}
						aria-invalid={leadErrors.email ? 'true' : undefined}
						aria-describedby="lead-email-error"
					/>
					<p class="field-error" id="lead-email-error" aria-live="polite">
						{leadErrors.email ?? ''}
					</p>
				</div>
				<div class="form-field">
					<label for="lead-company"
						>Company <span class="required-mark" aria-hidden="true">*</span><span class="sr-only"
							>(required)</span
						></label
					>
					<input
						id="lead-company"
						name="company"
						type="text"
						autocomplete="organization"
						placeholder="Your business"
						required
						bind:value={leadCompany}
						aria-invalid={leadErrors.company ? 'true' : undefined}
						aria-describedby="lead-company-error"
					/>
					<p class="field-error" id="lead-company-error" aria-live="polite">
						{leadErrors.company ?? ''}
					</p>
				</div>
				<div class="form-field">
					<label for="lead-interest">What are you exploring?</label>
					<select id="lead-interest" name="interest" bind:value={leadInterest}>
						<option value="operations">Business operations</option>
						<option value="payments">Payment orchestration</option>
						<option value="developer">Developer API</option>
						<option value="other">Something else</option>
					</select>
				</div>
				<button class="button button--primary button--full" type="submit"
					>Send request<svg class="od-icon" aria-hidden="true"><use href="#i-arrow" /></svg></button
				>
				<p class="form-note">Preview form — no data is sent. Fields marked * are required.</p>
			</form>
		{:else}
			<div class="form-success" role="status" tabindex="-1">
				<span class="success-mark"
					><svg class="od-icon" aria-hidden="true"><use href="#i-check" /></svg></span
				>
				<h3>Thanks{leadName.trim() ? `, ${leadName.trim().split(/\s+/)[0]}` : ''}.</h3>
				<p>
					Your request has been prepared. This preview does not send data — connect the form to your
					CRM or contact endpoint before launch.
				</p>
				<button class="button button--primary button--full" type="button" onclick={closeDialogs}
					>Close</button
				>
			</div>
		{/if}
	</div>
</dialog>

<dialog
	class="modal"
	id="about-dialog"
	aria-labelledby="about-title"
	bind:this={aboutDialog}
	onclick={(e) => {
		if (e.target === aboutDialog) closeDialogs();
	}}
>
	<div class="modal-shell">
		<button class="modal-close" type="button" onclick={closeDialogs} aria-label="Close dialog"
			><svg class="od-icon" aria-hidden="true"><use href="#i-close" /></svg></button
		>
		<div class="modal-heading">
			<span class="modal-mark" aria-hidden="true">B</span>
			<p class="overline">BizOne</p>
			<h2 id="about-title">Operations infrastructure for modern businesses.</h2>
		</div>
		<div class="about-copy">
			<p>
				BizOne brings multi-branch operations, employee coordination, sales and payment
				orchestration into a single connected system.
			</p>
			<p>
				Businesses use BizOne to run their shops and POS terminals from one control centre.
				Developers can integrate the same operational capabilities into their own products through
				the BizOne API.
			</p>
		</div>
		<div class="modal-actions">
			<button class="button button--primary" type="button" onclick={() => openLead('business')}
				>Contact BizOne</button
			>
			<button class="button button--ghost" type="button" onclick={closeDialogs}>Close</button>
		</div>
	</div>
</dialog>

<style>
	:root {
		--ink: #090138;
		--ink-deep: #050022;
		--ink-2: #130a49;
		--accent: #6d4aff;
		--accent-strong: #5a35ef;
		--lavender: #b9a7ff;
		--lilac: #eee9ff;
		--lilac-soft: #f7f5ff;
		--paper: #ffffff;
		--cloud: #f7f6fb;
		--cloud-2: #f1eff8;
		--line: #e8e5f1;
		--line-strong: #d8d4e7;
		--text: #5b576f;
		--text-soft: #6f6a82;
		--green: #0c7a55;
		--green-bg: #e5f6ee;
		--amber: #8a5300;
		--amber-bg: #fff2dd;
		--font: 'Inter', 'Helvetica Neue', Arial, sans-serif;
		--mono: 'SFMono-Regular', Consolas, 'Liberation Mono', monospace;
		--container: 1200px;
		--gutter: 24px;
		--radius-sm: 8px;
		--radius: 12px;
		--radius-md: 18px;
		--radius-lg: 24px;
		--radius-xl: 32px;
		--shadow-sm: 0 1px 2px rgba(9, 1, 56, 0.05);
		--shadow-md: 0 18px 50px rgba(9, 1, 56, 0.09);
		--shadow-lg: 0 36px 100px rgba(9, 1, 56, 0.18);
		--ease: cubic-bezier(0.22, 1, 0.36, 1);
		color-scheme: light;
	}

	*,
	*::before,
	*::after {
		box-sizing: border-box;
	}
	html {
		scroll-behavior: smooth;
		scroll-padding-top: 92px;
	}
	body {
		margin: 0;
		background: var(--paper);
		color: var(--ink);
		font-family: var(--font);
		font-size: 16px;
		line-height: 1.65;
		-webkit-font-smoothing: antialiased;
		text-rendering: optimizeLegibility;
		overflow-x: hidden;
	}
	body.nav-open {
		overflow: hidden;
	}
	body.modal-open {
		overflow: hidden;
	}
	h1,
	h2,
	h3,
	h4,
	p {
		margin: 0;
	}
	ul,
	ol {
		margin: 0;
		padding: 0;
		list-style: none;
	}
	button,
	input,
	select,
	textarea {
		font: inherit;
		color: inherit;
	}
	button {
		border: 0;
		background: none;
		padding: 0;
		cursor: pointer;
	}
	a {
		color: inherit;
	}
	img,
	svg {
		max-width: 100%;
	}
	[hidden] {
		display: none !important;
	}
	::selection {
		background: var(--accent);
		color: #fff;
	}
	:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 3px;
	}
	.hero :focus-visible,
	.site-header :focus-visible,
	.api-section :focus-visible,
	.site-footer :focus-visible,
	.mobile-nav :focus-visible {
		outline-color: #cbbfff;
	}

	.icon-sprite {
		position: absolute;
		width: 0;
		height: 0;
		overflow: hidden;
	}
	.od-icon {
		display: inline-block;
		inline-size: var(--od-icon-size, 18px);
		block-size: var(--od-icon-size, 18px);
		flex: none;
	}
	.sr-only {
		position: absolute;
		width: 1px;
		height: 1px;
		padding: 0;
		margin: -1px;
		overflow: hidden;
		clip: rect(0, 0, 0, 0);
		white-space: nowrap;
		border: 0;
	}
	.skip-link {
		position: fixed;
		top: 12px;
		left: 12px;
		z-index: 200;
		transform: translateY(-150%);
		padding: 10px 16px;
		border-radius: 8px;
		background: #fff;
		color: var(--ink);
		font-weight: 600;
		text-decoration: none;
		transition: transform 0.2s ease;
	}
	.skip-link:focus {
		transform: translateY(0);
	}
	.container {
		width: min(var(--container), calc(100% - (var(--gutter) * 2)));
		margin-inline: auto;
	}
	.section {
		padding: 108px 0;
	}

	.eyebrow {
		display: flex;
		align-items: center;
		gap: 8px;
		color: var(--accent);
		font-size: 11px;
		font-weight: 700;
		letter-spacing: 0.155em;
		line-height: 1.4;
		text-transform: uppercase;
	}
	.eyebrow-dot {
		width: 6px;
		height: 6px;
		flex: none;
		border-radius: 50%;
		background: currentColor;
		box-shadow: 0 0 0 4px rgba(109, 74, 255, 0.1);
	}
	.eyebrow--dark {
		color: #c8bbff;
	}
	.eyebrow--dark .eyebrow-dot {
		box-shadow: 0 0 0 4px rgba(185, 167, 255, 0.12);
	}
	.section-heading {
		display: grid;
		grid-template-columns: minmax(0, 1.12fr) minmax(280px, 0.68fr);
		gap: 56px;
		align-items: end;
		margin-bottom: 52px;
	}
	.section-heading h2,
	.preview-heading h2 {
		max-width: 720px;
		margin-top: 16px;
		font-size: clamp(2.05rem, 3.2vw, 3.15rem);
		font-weight: 690;
		letter-spacing: -0.045em;
		line-height: 1.06;
		text-wrap: balance;
	}
	.section-lede {
		max-width: 460px;
		justify-self: end;
		color: var(--text);
		font-size: 16px;
		line-height: 1.72;
	}
	.panel-kicker {
		display: block;
		color: var(--text-soft);
		font-size: 10px;
		font-weight: 650;
		letter-spacing: 0.1em;
		line-height: 1.4;
		text-transform: uppercase;
	}
	.mini-chip {
		display: inline-flex;
		align-items: center;
		min-height: 25px;
		padding: 3px 9px;
		border: 1px solid var(--line);
		border-radius: 999px;
		background: #fff;
		color: var(--text-soft);
		font-size: 9.5px;
		font-weight: 600;
		line-height: 1.2;
		white-space: nowrap;
	}

	.button {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 9px;
		min-height: 50px;
		padding: 0 22px;
		border: 1px solid transparent;
		border-radius: 10px;
		text-decoration: none;
		font-size: 14.5px;
		font-weight: 630;
		letter-spacing: -0.012em;
		line-height: 1;
		transition:
			background 0.22s ease,
			border-color 0.22s ease,
			color 0.22s ease,
			transform 0.22s var(--ease),
			box-shadow 0.22s ease;
	}
	.button .od-icon {
		--od-icon-size: 17px;
		transition: transform 0.22s var(--ease);
	}
	.button--small {
		min-height: 42px;
		padding-inline: 17px;
		font-size: 13px;
	}
	.button--small .od-icon {
		--od-icon-size: 15px;
	}
	.button--primary {
		background: var(--accent);
		color: #fff;
		box-shadow: 0 12px 30px rgba(98, 66, 255, 0.25);
	}
	.button--light {
		background: #fff;
		color: var(--ink);
		box-shadow: 0 12px 30px rgba(3, 0, 28, 0.14);
	}
	.button--ghost-dark {
		border-color: rgba(255, 255, 255, 0.2);
		background: rgba(255, 255, 255, 0.045);
		color: #fff;
	}
	.button--ghost {
		border-color: var(--line-strong);
		background: transparent;
		color: var(--ink);
	}
	.button--full {
		width: 100%;
	}
	@media (hover: hover) {
		.button:hover {
			transform: translateY(-1px);
		}
		.button:hover .od-icon {
			transform: translateX(2px);
		}
		.button--primary:hover {
			background: var(--accent-strong);
			box-shadow: 0 16px 36px rgba(98, 66, 255, 0.34);
		}
		.button--light:hover {
			background: #f9f7ff;
			box-shadow: 0 16px 38px rgba(3, 0, 28, 0.18);
		}
		.button--ghost-dark:hover {
			border-color: rgba(255, 255, 255, 0.38);
			background: rgba(255, 255, 255, 0.085);
		}
		.button--ghost:hover {
			border-color: var(--ink);
			background: var(--cloud);
		}
	}

	.js .reveal {
		opacity: 0;
		transform: translateY(18px);
		transition:
			opacity 0.38s ease,
			transform 0.38s var(--ease);
		transition-delay: var(--delay, 0ms);
	}
	.js .reveal.is-visible {
		opacity: 1;
		transform: none;
	}

	.site-header {
		position: fixed;
		inset: 0 0 auto;
		z-index: 100;
		color: #fff;
		border-bottom: 1px solid transparent;
		transition:
			background 0.25s ease,
			border-color 0.25s ease,
			backdrop-filter 0.25s ease;
	}
	.site-header.is-scrolled,
	.site-header.menu-open {
		background: rgba(7, 1, 46, 0.92);
		border-bottom-color: rgba(255, 255, 255, 0.08);
		-webkit-backdrop-filter: blur(16px);
		backdrop-filter: blur(16px);
	}
	.header-inner {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 24px;
		min-height: 76px;
	}
	.brand {
		display: inline-flex;
		align-items: center;
		gap: 11px;
		flex: none;
		text-decoration: none;
	}
	.brand-mark {
		display: grid;
		place-items: center;
		width: 38px;
		height: 38px;
	}
	.brand-mark img {
		width: 38px;
		height: 38px;
		border-radius: 11px;
		display: block;
	}
	.brand-word {
		color: #fff;
		font-size: 18px;
		font-weight: 660;
		letter-spacing: -0.035em;
		line-height: 1;
		white-space: nowrap;
	}
	.brand-word span {
		color: #c8bcff;
	}
	.desktop-nav {
		display: flex;
		align-items: center;
		gap: 31px;
		margin-left: 32px;
	}
	.desktop-nav a {
		color: #beb8d8;
		font-size: 13.5px;
		font-weight: 500;
		letter-spacing: -0.01em;
		text-decoration: none;
		transition: color 0.2s ease;
	}
	.header-actions {
		display: flex;
		align-items: center;
		gap: 12px;
		flex: none;
	}
	.menu-button {
		display: none;
		width: 44px;
		height: 44px;
		border: 1px solid rgba(255, 255, 255, 0.16);
		border-radius: 10px;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 5px;
	}
	.menu-button span {
		display: block;
		width: 17px;
		height: 1.5px;
		border-radius: 2px;
		background: #fff;
		transition: transform 0.24s var(--ease);
	}
	.site-header.menu-open .menu-button span:first-child {
		transform: translateY(3.25px) rotate(45deg);
	}
	.site-header.menu-open .menu-button span:last-child {
		transform: translateY(-3.25px) rotate(-45deg);
	}
	@media (hover: hover) {
		.desktop-nav a:hover {
			color: #fff;
		}
	}

	.mobile-nav {
		display: none;
		position: fixed;
		top: 84px;
		left: 16px;
		right: 16px;
		z-index: 99;
		padding: 14px;
		border: 1px solid rgba(255, 255, 255, 0.11);
		border-radius: 20px;
		background: #0a0340;
		box-shadow: 0 30px 80px rgba(0, 0, 0, 0.38);
		opacity: 0;
		visibility: hidden;
		transform: translateY(-8px);
		transition:
			opacity 0.22s ease,
			transform 0.22s var(--ease),
			visibility 0.22s;
	}
	.mobile-nav.is-open {
		opacity: 1;
		visibility: visible;
		transform: none;
	}
	.mobile-nav nav {
		display: grid;
	}
	.mobile-nav nav a {
		display: flex;
		align-items: center;
		justify-content: space-between;
		min-height: 48px;
		padding: 0 8px;
		border-bottom: 1px solid rgba(255, 255, 255, 0.08);
		color: #e8e4f8;
		font-size: 15px;
		font-weight: 500;
		text-decoration: none;
	}
	.mobile-nav nav a span {
		color: #7e77a2;
		font-size: 10px;
		font-weight: 600;
		letter-spacing: 0.08em;
	}
	.mobile-nav .button {
		margin-top: 14px;
	}

	.hero {
		position: relative;
		isolation: isolate;
		overflow: hidden;
		padding: 158px 0 116px;
		background: #090138;
		color: #fff;
	}
	.hero-background {
		position: absolute;
		inset: 0;
		z-index: 0;
		overflow: hidden;
		pointer-events: none;
	}
	.hero-glow {
		position: absolute;
		border-radius: 50%;
		filter: blur(12px);
		background: radial-gradient(
			circle,
			rgba(117, 81, 255, 0.42) 0%,
			rgba(80, 40, 210, 0.12) 46%,
			transparent 72%
		);
	}
	.hero-glow--one {
		width: 820px;
		height: 820px;
		top: -410px;
		right: -190px;
	}
	.hero-glow--two {
		width: 640px;
		height: 640px;
		bottom: -340px;
		left: -260px;
		opacity: 0.65;
	}
	.hero-grid-lines {
		position: absolute;
		inset: 0;
		background-image:
			linear-gradient(rgba(255, 255, 255, 0.045) 1px, transparent 1px),
			linear-gradient(90deg, rgba(255, 255, 255, 0.045) 1px, transparent 1px);
		background-size: 64px 64px;
		-webkit-mask-image: radial-gradient(ellipse at 62% 42%, #000 0%, transparent 72%);
		mask-image: radial-gradient(ellipse at 62% 42%, #000 0%, transparent 72%);
		opacity: 0.75;
	}
	.hero-ring {
		position: absolute;
		border: 1px solid rgba(185, 167, 255, 0.13);
		border-radius: 50%;
	}
	.hero-ring--one {
		width: 620px;
		height: 620px;
		top: -240px;
		right: -130px;
	}
	.hero-ring--two {
		width: 380px;
		height: 380px;
		bottom: -220px;
		left: 32%;
		border-color: rgba(255, 255, 255, 0.07);
	}
	.hero-grid {
		position: relative;
		z-index: 2;
		display: grid;
		grid-template-columns: minmax(0, 0.95fr) minmax(0, 1.05fr);
		gap: 56px;
		align-items: center;
	}
	.hero-copy {
		max-width: 600px;
	}
	.hero-title {
		margin-top: 26px;
		color: #fff;
		font-size: clamp(2.85rem, 4.15vw, 4rem);
		font-weight: 740;
		letter-spacing: -0.062em;
		line-height: 0.99;
		text-wrap: balance;
	}
	.hero-title span {
		display: block;
	}
	.hero-title-accent {
		background: linear-gradient(100deg, #ffffff 0%, #dcd3ff 46%, #a28cff 100%);
		-webkit-background-clip: text;
		background-clip: text;
		color: transparent;
	}
	.hero-lede {
		max-width: 545px;
		margin-top: 27px;
		color: #bbb5d4;
		font-size: 17px;
		line-height: 1.7;
	}
	.hero-actions {
		display: flex;
		flex-wrap: wrap;
		gap: 12px;
		margin-top: 34px;
	}
	.hero-proof {
		display: flex;
		align-items: center;
		gap: 9px;
		margin-top: 25px;
		color: #9892b3;
		font-size: 12.5px;
		line-height: 1.5;
	}
	.proof-mark {
		display: grid;
		place-items: center;
		width: 19px;
		height: 19px;
		flex: none;
		border: 1px solid rgba(185, 167, 255, 0.26);
		border-radius: 50%;
		background: rgba(185, 167, 255, 0.08);
		color: #c9bcff;
	}
	.proof-mark .od-icon {
		--od-icon-size: 11px;
	}
	.hero-stage {
		position: relative;
		min-width: 0;
	}
	.hero-stage::before {
		content: '';
		position: absolute;
		z-index: -1;
		inset: 8% -10% -12% 12%;
		border-radius: 50%;
		background: rgba(104, 68, 255, 0.24);
		filter: blur(62px);
	}
	.app-shell {
		display: grid;
		grid-template-columns: 140px minmax(0, 1fr);
		overflow: hidden;
		border: 1px solid rgba(255, 255, 255, 0.22);
		border-radius: 20px;
		background: #fbfafe;
		color: var(--ink);
		box-shadow:
			0 54px 110px rgba(0, 0, 0, 0.43),
			0 0 0 1px rgba(5, 0, 30, 0.08);
	}
	.app-rail {
		display: flex;
		flex-direction: column;
		gap: 0;
		padding: 16px 11px;
		background: linear-gradient(180deg, #0e0745 0%, #090138 100%);
		color: #aaa3c7;
	}
	.rail-brand {
		display: flex;
		align-items: center;
		gap: 8px;
		padding: 0 6px;
	}
	.rail-logo {
		display: grid;
		place-items: center;
		width: 26px;
		height: 26px;
		flex: none;
		border-radius: 8px;
		background: linear-gradient(145deg, #9177ff, #5b39ff);
		color: #fff;
		font-size: 11px;
		font-weight: 750;
	}
	.rail-wordmark {
		color: #fff;
		font-size: 12.5px;
		font-weight: 620;
		letter-spacing: -0.02em;
	}
	.rail-menu {
		display: flex;
		flex-direction: column;
		gap: 4px;
		margin-top: 26px;
	}
	.rail-item {
		display: flex;
		align-items: center;
		gap: 9px;
		min-height: 37px;
		padding: 0 9px;
		border-radius: 8px;
		color: #a7a0c2;
		font-size: 11px;
		font-weight: 500;
		line-height: 1.2;
	}
	.rail-item .od-icon {
		--od-icon-size: 15px;
	}
	.rail-item.is-active {
		background: rgba(255, 255, 255, 0.09);
		color: #fff;
		box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.04);
	}
	.rail-bottom {
		display: flex;
		flex-direction: column;
		gap: 7px;
		margin-top: auto;
		padding-top: 18px;
		border-top: 1px solid rgba(255, 255, 255, 0.08);
	}
	.rail-user {
		display: flex;
		align-items: center;
		gap: 8px;
		padding: 7px 6px 0;
	}
	.rail-user-meta {
		display: grid;
		min-width: 0;
	}
	.rail-user-meta strong {
		color: #f0edff;
		font-size: 9.5px;
		font-weight: 600;
	}
	.rail-user-meta small {
		color: #8e87aa;
		font-size: 8.5px;
	}
	.avatar {
		display: grid;
		place-items: center;
		width: 30px;
		height: 30px;
		flex: none;
		border-radius: 50%;
		background: #e9e4ff;
		color: #4f2fd1;
		font-size: 9px;
		font-weight: 700;
		letter-spacing: 0.01em;
	}
	.avatar--small {
		width: 26px;
		height: 26px;
		font-size: 8px;
	}
	.app-frame {
		min-width: 0;
	}
	.app-toolbar {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 16px;
		min-height: 56px;
		padding: 0 18px;
		border-bottom: 1px solid #ece9f5;
		background: #fdfcff;
	}
	.app-context {
		display: flex;
		align-items: center;
		gap: 9px;
		min-width: 0;
	}
	.app-overline {
		color: #8f8aa3;
		font-size: 8px;
		font-weight: 650;
		letter-spacing: 0.1em;
		text-transform: uppercase;
	}
	.app-shop {
		display: inline-flex;
		align-items: center;
		gap: 3px;
		color: #2b2454;
		font-size: 11.5px;
		font-weight: 620;
		white-space: nowrap;
	}
	.app-shop .od-icon {
		--od-icon-size: 12px;
		color: #7c7694;
	}
	.app-tools {
		display: flex;
		align-items: center;
		gap: 8px;
	}
	.live-badge {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		color: #4d4768;
		font-size: 8.5px;
		font-weight: 600;
	}
	.live-badge i {
		width: 5px;
		height: 5px;
		border-radius: 50%;
		background: #21c48b;
		box-shadow: 0 0 0 3px rgba(33, 196, 139, 0.12);
	}
	.app-icon {
		display: grid;
		place-items: center;
		width: 27px;
		height: 27px;
		border-radius: 7px;
		background: #f3f0fb;
		color: #655f7c;
	}
	.app-icon .od-icon {
		--od-icon-size: 14px;
	}
	.app-content {
		padding: 20px;
	}
	.app-title-row {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: 12px;
	}
	.app-kicker {
		color: #8f8aa3;
		font-size: 8.5px;
		font-weight: 650;
		letter-spacing: 0.1em;
		text-transform: uppercase;
	}
	.app-title-row h2 {
		margin-top: 3px;
		font-size: 17.5px;
		font-weight: 680;
		letter-spacing: -0.035em;
		line-height: 1.25;
	}
	.app-date {
		color: #8f8aa3;
		font-size: 8.5px;
		line-height: 1.4;
		white-space: nowrap;
	}
	.app-stats {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 8px;
		margin-top: 15px;
	}
	.app-stat {
		min-width: 0;
		padding: 10px 11px;
		border: 1px solid #ece9f5;
		border-radius: 10px;
		background: #fff;
		box-shadow: var(--shadow-sm);
	}
	.app-stat span {
		display: block;
		color: #8b869e;
		font-size: 8.5px;
		font-weight: 550;
		line-height: 1.3;
	}
	.app-stat strong {
		display: block;
		margin-top: 3px;
		color: var(--ink);
		font-size: 17px;
		font-weight: 680;
		letter-spacing: -0.035em;
		line-height: 1.1;
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
	}
	.trend {
		color: #8b869e;
		font-size: 8.5px;
		font-weight: 500;
		line-height: 1.3;
	}
	.trend--up {
		color: var(--green);
	}
	.app-stat .trend {
		display: block;
		margin-top: 4px;
	}
	.app-grid {
		display: grid;
		grid-template-columns: minmax(0, 1.5fr) minmax(0, 0.9fr);
		gap: 10px;
		margin-top: 10px;
	}
	.app-panel {
		min-width: 0;
		padding: 12px;
		border: 1px solid #ece9f5;
		border-radius: 12px;
		background: #fff;
	}
	.panel-head {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: 10px;
	}
	.panel-head strong {
		display: block;
		margin-top: 2px;
		font-size: 13.5px;
		font-weight: 680;
		letter-spacing: -0.03em;
		line-height: 1.2;
	}
	.panel-head .mini-chip {
		font-size: 7.5px;
		padding: 2px 6px;
		min-height: 20px;
	}
	.panel-head--stack {
		flex-direction: column;
		gap: 6px;
	}
	.status-dot {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		font-size: 8px;
		font-weight: 600;
	}
	.status-dot--online {
		color: var(--green);
	}
	.status-dot--online::before {
		content: '';
		width: 4px;
		height: 4px;
		border-radius: 50%;
		background: currentColor;
	}
	.chart-svg {
		display: block;
		width: 100%;
		height: auto;
		margin-top: 7px;
	}
	.chart-grid-lines {
		stroke: #edeaf6;
		stroke-width: 1;
	}
	.chart-axis {
		display: flex;
		justify-content: space-between;
		gap: 4px;
		margin-top: 1px;
		color: #a09bad;
		font-size: 7px;
		font-weight: 500;
	}
	.branch-mini-list {
		display: grid;
		gap: 8px;
		margin-top: 11px;
	}
	.branch-mini-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 6px;
		color: #615c76;
		font-size: 8.5px;
		line-height: 1.35;
	}
	.branch-mini-head span {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.branch-mini-head strong {
		color: #2d2754;
		font-size: 8.5px;
		font-weight: 650;
		font-variant-numeric: tabular-nums;
	}
	.progress {
		display: block;
		height: 4px;
		margin-top: 4px;
		overflow: hidden;
		border-radius: 999px;
		background: #f0edf8;
	}
	.progress i {
		display: block;
		height: 100%;
		border-radius: inherit;
		background: linear-gradient(90deg, #9279ff, #6d4aff);
	}
	.hero-float {
		position: absolute;
		right: -18px;
		bottom: -24px;
		z-index: 3;
		display: flex;
		align-items: center;
		gap: 10px;
		min-width: 218px;
		padding: 12px 14px;
		border: 1px solid rgba(255, 255, 255, 0.6);
		border-radius: 14px;
		background: rgba(255, 255, 255, 0.97);
		color: var(--ink);
		box-shadow: 0 20px 50px rgba(0, 0, 0, 0.24);
	}
	.float-icon {
		display: grid;
		place-items: center;
		width: 31px;
		height: 31px;
		flex: none;
		border-radius: 9px;
		background: var(--green-bg);
		color: var(--green);
	}
	.float-icon .od-icon {
		--od-icon-size: 17px;
	}
	.float-copy {
		display: grid;
		gap: 1px;
		min-width: 0;
	}
	.float-copy small {
		color: var(--text-soft);
		font-size: 8.5px;
		line-height: 1.3;
	}
	.float-copy strong {
		font-size: 10.5px;
		font-weight: 650;
		line-height: 1.35;
		white-space: nowrap;
	}
	.float-time {
		margin-left: auto;
		color: var(--text-soft);
		font-size: 8px;
	}

	.operations {
		background: var(--paper);
	}
	.ops-layout {
		display: grid;
		grid-template-columns: minmax(0, 1.35fr) minmax(0, 0.72fr);
		gap: 24px;
		align-items: stretch;
	}
	.ops-board {
		padding: 28px;
		border: 1px solid var(--line);
		border-radius: var(--radius-lg);
		background: linear-gradient(180deg, #fff 0%, #fbfaff 100%);
		box-shadow: var(--shadow-md);
	}
	.ops-board-head {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: 20px;
	}
	.ops-board-head h3 {
		margin-top: 5px;
		font-size: 22px;
		font-weight: 680;
		letter-spacing: -0.04em;
		line-height: 1.25;
	}
	.shop-list {
		margin-top: 21px;
		border-top: 1px solid var(--line);
	}
	.shop-row {
		display: grid;
		grid-template-columns: 36px minmax(0, 1fr) auto 70px;
		gap: 12px;
		align-items: center;
		padding: 14px 0;
		border-bottom: 1px solid var(--line);
	}
	.shop-row:last-child {
		border-bottom: 0;
		padding-bottom: 10px;
	}
	.shop-icon {
		display: grid;
		place-items: center;
		width: 34px;
		height: 34px;
		border-radius: 9px;
		background: var(--lilac-soft);
		color: var(--accent);
	}
	.shop-icon .od-icon {
		--od-icon-size: 17px;
	}
	.shop-meta {
		display: grid;
		min-width: 0;
		gap: 1px;
	}
	.shop-meta strong {
		font-size: 13px;
		font-weight: 620;
		letter-spacing: -0.018em;
		line-height: 1.4;
	}
	.shop-meta span {
		overflow: hidden;
		color: var(--text-soft);
		font-size: 10.5px;
		line-height: 1.4;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.shop-sales {
		justify-self: end;
		font-size: 12.5px;
		font-weight: 650;
		font-variant-numeric: tabular-nums;
		letter-spacing: -0.02em;
		white-space: nowrap;
	}
	.status-pill {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		width: fit-content;
		min-height: 23px;
		padding: 1px 8px;
		border-radius: 999px;
		font-size: 10px;
		font-weight: 650;
		line-height: 1.2;
		white-space: nowrap;
	}
	.status-pill::before {
		content: '';
		width: 4px;
		height: 4px;
		border-radius: 50%;
		background: currentColor;
	}
	.status-pill--online {
		background: var(--green-bg);
		color: var(--green);
	}
	.status-pill--busy {
		background: var(--amber-bg);
		color: var(--amber);
	}
	.ops-activity {
		margin-top: 20px;
		padding: 5px 14px;
		border-radius: 14px;
		background: #f5f2ff;
	}
	.activity-row {
		display: grid;
		grid-template-columns: 7px minmax(0, 1fr) auto auto;
		gap: 10px;
		align-items: center;
		padding: 10px 0;
		border-bottom: 1px solid rgba(109, 74, 255, 0.09);
	}
	.activity-row:last-child {
		border-bottom: 0;
	}
	.activity-dot {
		width: 6px;
		height: 6px;
		border-radius: 50%;
		background: var(--accent);
	}
	.activity-dot--green {
		background: #1ebc86;
	}
	.activity-dot--muted {
		background: #b6afd1;
	}
	.activity-copy {
		display: grid;
		min-width: 0;
		gap: 1px;
	}
	.activity-copy strong {
		font-size: 11.5px;
		font-weight: 600;
		line-height: 1.35;
	}
	.activity-copy small {
		overflow: hidden;
		color: var(--text-soft);
		font-size: 9.5px;
		line-height: 1.35;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.activity-amount {
		font-size: 10.5px;
		font-weight: 600;
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
	}
	.activity-time {
		color: var(--text-soft);
		font-size: 9.5px;
		white-space: nowrap;
	}
	.ops-points {
		display: grid;
		gap: 16px;
	}
	.ops-point {
		display: flex;
		align-items: flex-start;
		gap: 15px;
		padding: 21px;
		border: 1px solid var(--line);
		border-radius: var(--radius-md);
		background: #fbfaff;
	}
	.icon-tile {
		display: grid;
		place-items: center;
		width: 42px;
		height: 42px;
		flex: none;
		border: 1px solid #e3dbff;
		border-radius: 12px;
		background: var(--lilac);
		color: var(--accent);
	}
	.icon-tile .od-icon {
		--od-icon-size: 20px;
	}
	.ops-point h3 {
		font-size: 14.5px;
		font-weight: 660;
		letter-spacing: -0.025em;
		line-height: 1.35;
	}
	.ops-point p {
		margin-top: 6px;
		color: var(--text);
		font-size: 12.5px;
		line-height: 1.65;
	}

	.features {
		border-top: 1px solid var(--line);
		border-bottom: 1px solid var(--line);
		background: var(--cloud);
	}
	.feature-grid {
		display: grid;
		grid-template-columns: repeat(4, minmax(0, 1fr));
		gap: 15px;
	}
	.feature-card {
		min-height: 218px;
		padding: 24px;
		border: 1px solid var(--line);
		border-radius: var(--radius-md);
		background: #fff;
		transition:
			transform 0.26s var(--ease),
			box-shadow 0.26s ease,
			border-color 0.26s ease;
	}
	.feature-icon {
		display: grid;
		place-items: center;
		width: 44px;
		height: 44px;
		border: 1px solid #e2dafd;
		border-radius: 12px;
		background: linear-gradient(180deg, #f5f0ff, #ece6ff);
		color: var(--accent);
	}
	.feature-icon .od-icon {
		--od-icon-size: 21px;
	}
	.feature-card h3 {
		margin-top: 21px;
		font-size: 15.5px;
		font-weight: 660;
		letter-spacing: -0.027em;
		line-height: 1.35;
	}
	.feature-card p {
		margin-top: 8px;
		color: var(--text);
		font-size: 12.8px;
		line-height: 1.65;
	}
	@media (hover: hover) {
		.feature-card:hover {
			transform: translateY(-4px);
			border-color: #d7ccff;
			box-shadow: 0 18px 38px rgba(46, 23, 133, 0.08);
		}
	}

	.process {
		background: var(--paper);
	}
	.process-heading {
		margin-bottom: 58px;
	}
	.step-grid {
		position: relative;
		display: grid;
		grid-template-columns: repeat(4, minmax(0, 1fr));
		gap: 26px;
	}
	.step-grid::before {
		content: '';
		position: absolute;
		top: 0;
		left: 0;
		right: 0;
		height: 1px;
		background: var(--line);
	}
	.step {
		position: relative;
		min-width: 0;
		padding-top: 27px;
	}
	.step::before {
		content: '';
		position: absolute;
		top: -3px;
		left: 0;
		width: 6px;
		height: 6px;
		border-radius: 50%;
		background: var(--accent);
		box-shadow: 0 0 0 4px var(--lilac-soft);
	}
	.step-label {
		display: block;
		color: var(--accent);
		font-size: 9.5px;
		font-weight: 700;
		letter-spacing: 0.14em;
		text-transform: uppercase;
	}
	.step-number {
		display: block;
		margin-top: 22px;
		color: #8b72dd;
		font-size: 34px;
		font-weight: 690;
		letter-spacing: -0.055em;
		line-height: 1;
		font-variant-numeric: tabular-nums;
	}
	.step h3 {
		margin-top: 12px;
		max-width: 240px;
		font-size: 17px;
		font-weight: 660;
		letter-spacing: -0.03em;
		line-height: 1.32;
	}
	.step p {
		margin-top: 9px;
		max-width: 255px;
		color: var(--text);
		font-size: 13px;
		line-height: 1.65;
	}

	.api-section {
		position: relative;
		overflow: hidden;
		padding: 120px 0;
		background: #090138;
		color: #fff;
	}
	.api-background {
		position: absolute;
		inset: 0;
		pointer-events: none;
	}
	.api-glow {
		position: absolute;
		width: 780px;
		height: 780px;
		top: -400px;
		right: -280px;
		border-radius: 50%;
		background: radial-gradient(
			circle,
			rgba(112, 75, 255, 0.32),
			rgba(112, 75, 255, 0.05) 52%,
			transparent 72%
		);
	}
	.api-grid-lines {
		position: absolute;
		inset: 0;
		background-image:
			linear-gradient(rgba(255, 255, 255, 0.035) 1px, transparent 1px),
			linear-gradient(90deg, rgba(255, 255, 255, 0.035) 1px, transparent 1px);
		background-size: 72px 72px;
		-webkit-mask-image: radial-gradient(ellipse at 74% 35%, #000, transparent 68%);
		mask-image: radial-gradient(ellipse at 74% 35%, #000, transparent 68%);
	}
	.api-grid {
		position: relative;
		z-index: 2;
		display: grid;
		grid-template-columns: minmax(0, 0.82fr) minmax(0, 1.18fr);
		gap: 64px;
		align-items: center;
	}
	.api-copy h2 {
		max-width: 480px;
		margin-top: 18px;
		font-size: clamp(2.5rem, 3.8vw, 3.75rem);
		font-weight: 720;
		letter-spacing: -0.055em;
		line-height: 1.02;
		text-wrap: balance;
	}
	.api-lede {
		max-width: 460px;
		margin-top: 22px;
		color: #bbb5d4;
		font-size: 15.5px;
		line-height: 1.72;
	}
	.api-capabilities {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
		margin-top: 28px;
	}
	.api-pill {
		display: inline-flex;
		align-items: center;
		gap: 7px;
		min-height: 32px;
		padding: 4px 11px;
		border: 1px solid rgba(255, 255, 255, 0.13);
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.045);
		color: #d8d2ea;
		font-size: 10.5px;
		font-weight: 550;
		line-height: 1.2;
	}
	.api-pill .od-icon {
		--od-icon-size: 14px;
		color: #b9a7ff;
	}
	.api-copy .button {
		margin-top: 34px;
	}
	.api-footnote {
		margin-top: 14px;
		color: #9a94b1;
		font-size: 10.5px;
		line-height: 1.5;
	}
	.code-workspace {
		min-width: 0;
	}
	.code-window {
		overflow: hidden;
		border: 1px solid rgba(255, 255, 255, 0.15);
		border-radius: 18px;
		background: #060028;
		box-shadow: 0 48px 100px rgba(0, 0, 0, 0.4);
	}
	.code-titlebar {
		display: flex;
		align-items: center;
		gap: 12px;
		min-height: 48px;
		padding: 0 16px;
		border-bottom: 1px solid rgba(255, 255, 255, 0.08);
	}
	.window-dots {
		display: flex;
		gap: 5px;
		flex: none;
	}
	.window-dots i {
		width: 7px;
		height: 7px;
		border-radius: 50%;
		background: #5c557a;
	}
	.window-dots i:first-child {
		background: #f07777;
	}
	.window-dots i:nth-child(2) {
		background: #e9b760;
	}
	.window-dots i:last-child {
		background: #55c795;
	}
	.code-filename {
		flex: 1;
		overflow: hidden;
		color: #9c95b7;
		font-family: var(--mono);
		font-size: 10.5px;
		line-height: 1.3;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.copy-button {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		min-height: 30px;
		padding: 0 8px;
		border-radius: 6px;
		color: #a9a2c2;
		font-size: 9.5px;
		font-weight: 550;
		transition:
			color 0.2s ease,
			background 0.2s ease;
	}
	.copy-button .od-icon {
		--od-icon-size: 13px;
	}
	.code-tabs {
		display: flex;
		gap: 4px;
		overflow-x: auto;
		padding: 6px 12px 0;
		border-bottom: 1px solid rgba(255, 255, 255, 0.08);
		scrollbar-width: none;
	}
	.code-tabs::-webkit-scrollbar {
		display: none;
	}
	.code-tab {
		min-height: 44px;
		padding: 0 11px;
		border-bottom: 1.5px solid transparent;
		color: #8b84a6;
		font-size: 10.5px;
		font-weight: 550;
		white-space: nowrap;
		transition:
			color 0.2s ease,
			border-color 0.2s ease;
	}
	.code-tab.is-active {
		border-bottom-color: #b9a7ff;
		color: #fff;
	}
	.code-panel {
		background: #060028;
	}
	.code-block {
		counter-reset: line;
		min-height: 338px;
		margin: 0;
		padding: 19px 0 23px;
		overflow-x: auto;
		color: #d8d2ef;
		font-family: var(--mono);
		font-size: 12px;
		line-height: 1.82;
		tab-size: 2;
	}
	.code-line {
		position: relative;
		display: block;
		padding: 0 24px 0 56px;
		white-space: pre;
	}
	.code-line::before {
		counter-increment: line;
		content: counter(line);
		position: absolute;
		left: 0;
		width: 34px;
		color: #4d4669;
		font-size: 9.5px;
		text-align: right;
		-webkit-user-select: none;
		user-select: none;
	}
	.code-keyword {
		color: #b9a5ff;
	}
	.code-string {
		color: #91e2bc;
	}
	.code-number {
		color: #ffd08a;
	}
	.code-fn {
		color: #9ec3ff;
	}
	.code-comment {
		color: #756e90;
	}
	.code-footer {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		min-height: 43px;
		padding: 0 17px;
		border-top: 1px solid rgba(255, 255, 255, 0.08);
		color: #8b84a6;
		font-size: 9.5px;
		line-height: 1.3;
	}
	@media (hover: hover) {
		.copy-button:hover {
			background: rgba(255, 255, 255, 0.08);
			color: #fff;
		}
		.code-tab:hover {
			color: #d8d2ea;
		}
	}

	.preview-section {
		background: var(--cloud);
		padding-bottom: 120px;
	}
	.preview-heading {
		display: grid;
		grid-template-columns: minmax(0, 1.05fr) minmax(280px, 0.65fr);
		gap: 56px;
		align-items: end;
		margin-bottom: 48px;
	}
	.preview-heading h2 {
		max-width: 700px;
	}
	.preview-heading .section-lede {
		justify-self: end;
	}
	.preview-frame {
		overflow: hidden;
		border: 1px solid var(--line);
		border-radius: var(--radius-lg);
		background: #fff;
		box-shadow: 0 44px 100px rgba(20, 10, 70, 0.15);
	}
	.preview-app {
		display: grid;
		grid-template-columns: 208px minmax(0, 1fr);
		min-height: 720px;
	}
	.preview-side {
		display: flex;
		flex-direction: column;
		min-width: 0;
		padding: 23px 13px 16px;
		background: linear-gradient(180deg, #0c0443 0%, #080133 100%);
		color: #aaa3c7;
	}
	.preview-brand {
		display: flex;
		align-items: center;
		gap: 9px;
		padding: 0 8px;
	}
	.preview-brand-mark {
		display: grid;
		place-items: center;
		width: 29px;
		height: 29px;
		flex: none;
		border-radius: 8px;
		background: linear-gradient(145deg, #9177ff, #5b39ff);
		color: #fff;
		font-size: 12px;
		font-weight: 750;
	}
	.preview-brand-word {
		color: #fff;
		font-size: 13px;
		font-weight: 620;
		letter-spacing: -0.03em;
		white-space: nowrap;
	}
	.preview-brand-word b {
		color: #b9a7ff;
		font-weight: 620;
	}
	.preview-brand--mobile {
		display: none;
	}
	.preview-nav {
		display: flex;
		flex-direction: column;
		gap: 3px;
		margin-top: 30px;
	}
	.preview-nav-item {
		display: flex;
		align-items: center;
		gap: 11px;
		min-height: 39px;
		padding: 0 10px;
		border-radius: 8px;
		color: #9e97ba;
		font-size: 11.5px;
		font-weight: 500;
		line-height: 1.2;
	}
	.preview-nav-item .od-icon {
		--od-icon-size: 15px;
	}
	.preview-nav-item.is-active {
		background: rgba(255, 255, 255, 0.09);
		color: #fff;
		box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.045);
	}
	.preview-side-foot {
		display: flex;
		flex-direction: column;
		gap: 10px;
		margin-top: auto;
		padding-top: 18px;
		border-top: 1px solid rgba(255, 255, 255, 0.08);
	}
	.preview-user {
		display: flex;
		align-items: center;
		gap: 9px;
		padding: 8px 8px 0;
	}
	.preview-user-meta {
		display: grid;
		min-width: 0;
	}
	.preview-user-meta strong {
		color: #eeeaff;
		font-size: 10px;
		font-weight: 600;
		line-height: 1.4;
	}
	.preview-user-meta small {
		color: #8d86a8;
		font-size: 9px;
		line-height: 1.4;
	}
	.preview-main {
		min-width: 0;
		background: #fdfcff;
	}
	.preview-topbar {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 20px;
		min-height: 76px;
		padding: 0 28px;
		border-bottom: 1px solid var(--line);
		background: rgba(255, 255, 255, 0.82);
	}
	.preview-title h3 {
		font-size: 16px;
		font-weight: 670;
		letter-spacing: -0.03em;
		line-height: 1.3;
	}
	.preview-title p {
		color: var(--text-soft);
		font-size: 10.5px;
		line-height: 1.4;
	}
	.preview-controls {
		display: flex;
		align-items: center;
		gap: 10px;
	}
	.preview-date {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		min-height: 34px;
		padding: 0 11px;
		border: 1px solid var(--line);
		border-radius: 8px;
		background: #fff;
		color: #5d5872;
		font-size: 10.5px;
		font-weight: 550;
		white-space: nowrap;
	}
	.preview-date .od-icon {
		--od-icon-size: 13px;
		color: var(--text-soft);
	}
	.preview-body {
		padding: 22px 28px 30px;
	}
	.preview-demo-bar {
		display: flex;
		align-items: center;
		gap: 9px;
		flex-wrap: wrap;
		padding: 10px 12px;
		border: 1px solid #e5ddff;
		border-radius: 9px;
		background: #f8f5ff;
		color: #77708d;
		font-size: 10.5px;
		line-height: 1.4;
	}
	.demo-badge {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		color: #5f3bdd;
		font-size: 9.5px;
		font-weight: 650;
		white-space: nowrap;
	}
	.demo-badge i {
		width: 5px;
		height: 5px;
		border-radius: 50%;
		background: var(--accent);
	}
	.preview-shop {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		margin-left: auto;
		color: #453f60;
		font-size: 10px;
		font-weight: 600;
		white-space: nowrap;
	}
	.preview-shop .od-icon {
		--od-icon-size: 12px;
	}
	.preview-metrics {
		display: grid;
		grid-template-columns: repeat(4, minmax(0, 1fr));
		gap: 12px;
		margin-top: 16px;
	}
	.preview-metric {
		min-width: 0;
		padding: 16px;
		border: 1px solid var(--line);
		border-radius: 13px;
		background: #fff;
		box-shadow: var(--shadow-sm);
	}
	.preview-metric > span {
		display: block;
		overflow: hidden;
		color: var(--text-soft);
		font-size: 10.5px;
		font-weight: 550;
		line-height: 1.4;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.preview-metric strong {
		display: block;
		margin-top: 5px;
		color: var(--ink);
		font-size: 23px;
		font-weight: 680;
		letter-spacing: -0.045em;
		line-height: 1.1;
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
	}
	.preview-metric small {
		display: block;
		margin-top: 5px;
		color: var(--text-soft);
		font-size: 9.5px;
		line-height: 1.4;
	}
	.preview-metric small.trend--up {
		color: var(--green);
	}
	.preview-grid {
		display: grid;
		grid-template-columns: minmax(0, 1.5fr) minmax(0, 0.85fr);
		gap: 16px;
		margin-top: 16px;
	}
	.preview-panel {
		min-width: 0;
		padding: 18px;
		border: 1px solid var(--line);
		border-radius: 15px;
		background: #fff;
	}
	.preview-panel-head {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: 16px;
	}
	.preview-panel-head h4 {
		margin-top: 3px;
		font-size: 13.5px;
		font-weight: 650;
		letter-spacing: -0.025em;
		line-height: 1.35;
	}
	.chart-legend {
		display: flex;
		flex-wrap: wrap;
		gap: 12px;
		color: var(--text-soft);
		font-size: 9px;
	}
	.chart-legend span {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		white-space: nowrap;
	}
	.legend-dot {
		width: 6px;
		height: 6px;
		border-radius: 50%;
	}
	.legend-dot--purple {
		background: var(--accent);
	}
	.legend-dot--muted {
		background: #c9c3dd;
	}
	.preview-chart-svg {
		display: block;
		width: 100%;
		height: auto;
		margin-top: 17px;
	}
	.preview-axis {
		display: flex;
		justify-content: space-between;
		gap: 5px;
		margin-top: 4px;
		color: #a09bad;
		font-size: 8.5px;
		font-weight: 500;
	}
	.preview-branch-list {
		display: grid;
		gap: 17px;
		margin-top: 20px;
	}
	.preview-branch {
		min-width: 0;
	}
	.preview-branch-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
	}
	.branch-name {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		overflow: hidden;
		color: #4d4863;
		font-size: 10.5px;
		font-weight: 550;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.branch-dot {
		width: 5px;
		height: 5px;
		flex: none;
		border-radius: 50%;
		background: var(--accent);
	}
	.preview-branch-head strong {
		color: var(--ink);
		font-size: 10.5px;
		font-weight: 650;
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
	}
	.progress--lg {
		height: 5px;
		margin-top: 7px;
	}
	.preview-branch-meta {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
		margin-top: 5px;
		color: var(--text-soft);
		font-size: 8.5px;
	}
	.preview-transactions {
		margin-top: 16px;
	}
	.preview-link {
		color: var(--accent);
		font-size: 9.5px;
		font-weight: 600;
		white-space: nowrap;
	}
	.table-scroll {
		overflow-x: auto;
		margin-top: 9px;
		scrollbar-width: thin;
	}
	.preview-table {
		width: 100%;
		min-width: 640px;
		border-collapse: collapse;
		font-size: 10.5px;
	}
	.preview-table th {
		padding: 9px 8px;
		border-bottom: 1px solid var(--line);
		color: var(--text-soft);
		font-size: 8.5px;
		font-weight: 650;
		letter-spacing: 0.08em;
		text-align: left;
		text-transform: uppercase;
		white-space: nowrap;
	}
	.preview-table td {
		padding: 11px 8px;
		border-bottom: 1px solid #f0edf7;
		color: #555068;
		white-space: nowrap;
	}
	.preview-table tr:last-child td {
		border-bottom: 0;
	}
	.preview-table td:first-child {
		color: #34304b;
		font-weight: 600;
		font-variant-numeric: tabular-nums;
	}
	.preview-table .amount {
		color: var(--ink);
		font-weight: 600;
		font-variant-numeric: tabular-nums;
	}
	.preview-table .status-pill {
		min-height: 20px;
		font-size: 8.5px;
	}

	.final-cta-section {
		background: var(--cloud);
		padding: 0 0 120px;
	}
	.final-cta {
		position: relative;
		isolation: isolate;
		overflow: hidden;
		padding: 86px 48px 76px;
		border-radius: var(--radius-xl);
		background: linear-gradient(135deg, #090138 0%, #10054e 58%, #1a095e 100%);
		color: #fff;
		text-align: center;
		box-shadow: 0 30px 80px rgba(9, 1, 56, 0.22);
	}
	.final-cta-grid {
		position: absolute;
		inset: 0;
		z-index: -1;
		background-image:
			linear-gradient(rgba(255, 255, 255, 0.04) 1px, transparent 1px),
			linear-gradient(90deg, rgba(255, 255, 255, 0.04) 1px, transparent 1px);
		background-size: 56px 56px;
		-webkit-mask-image: radial-gradient(ellipse at center, #000, transparent 78%);
		mask-image: radial-gradient(ellipse at center, #000, transparent 78%);
	}
	.final-cta-orb {
		position: absolute;
		z-index: -1;
		border-radius: 50%;
		filter: blur(2px);
	}
	.final-cta-orb--one {
		width: 460px;
		height: 460px;
		top: -270px;
		right: -160px;
		border: 1px solid rgba(185, 167, 255, 0.16);
		background: radial-gradient(circle, rgba(109, 74, 255, 0.2), transparent 66%);
	}
	.final-cta-orb--two {
		width: 340px;
		height: 340px;
		bottom: -230px;
		left: -100px;
		border: 1px solid rgba(255, 255, 255, 0.07);
	}
	.final-cta .eyebrow {
		justify-content: center;
	}
	.final-cta h2 {
		max-width: 800px;
		margin: 19px auto 0;
		font-size: clamp(2.55rem, 4.25vw, 4.15rem);
		font-weight: 730;
		letter-spacing: -0.055em;
		line-height: 1.01;
		text-wrap: balance;
	}
	.final-cta > p:not(.eyebrow) {
		max-width: 520px;
		margin: 20px auto 0;
		color: #b9b3d2;
		font-size: 15.5px;
		line-height: 1.7;
	}
	.final-cta .button {
		margin-top: 30px;
	}
	.final-cta-note {
		display: block;
		margin-top: 19px;
		color: #9a94b4;
		font-size: 9.5px;
		letter-spacing: 0.04em;
	}

	.site-footer {
		padding: 72px 0 26px;
		background: #050022;
		color: #aaa5c2;
	}
	.footer-top {
		display: grid;
		grid-template-columns: minmax(0, 1.4fr) repeat(3, minmax(0, 0.52fr));
		gap: 48px;
		padding-bottom: 54px;
		border-bottom: 1px solid rgba(255, 255, 255, 0.08);
	}
	.footer-brand .brand-word {
		color: #fff;
	}
	.footer-brand p {
		max-width: 310px;
		margin-top: 20px;
		color: #908ba9;
		font-size: 13px;
		line-height: 1.7;
	}
	.social-links {
		display: flex;
		gap: 8px;
		margin-top: 22px;
	}
	.social-links a {
		display: grid;
		place-items: center;
		width: 44px;
		height: 44px;
		border: 1px solid rgba(255, 255, 255, 0.1);
		border-radius: 9px;
		color: #b5afca;
		text-decoration: none;
		transition:
			background 0.2s ease,
			border-color 0.2s ease,
			color 0.2s ease;
	}
	.social-links .od-icon {
		--od-icon-size: 16px;
	}
	.footer-col h3 {
		margin-bottom: 17px;
		color: #e5e1f1;
		font-size: 10.5px;
		font-weight: 650;
		letter-spacing: 0.13em;
		text-transform: uppercase;
	}
	.footer-col a,
	.footer-link {
		display: inline-block;
		margin: 9px 0;
		color: #9b96b5;
		font-size: 12.5px;
		line-height: 1.5;
		text-align: left;
		text-decoration: none;
		transition: color 0.2s ease;
	}
	.footer-link {
		padding: 0;
	}
	.footer-bottom {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 20px;
		padding-top: 23px;
		color: #8a85a0;
		font-size: 10.5px;
		line-height: 1.5;
	}
	@media (hover: hover) {
		.footer-col a:hover,
		.footer-link:hover {
			color: #fff;
		}
		.social-links a:hover {
			border-color: rgba(185, 167, 255, 0.35);
			background: rgba(255, 255, 255, 0.06);
			color: #fff;
		}
	}

	.modal {
		width: min(560px, calc(100% - 32px));
		max-width: 560px;
		max-height: calc(100dvh - 32px);
		margin: auto;
		padding: 0;
		border: 0;
		border-radius: 0;
		background: transparent;
		overflow: visible;
		color: var(--ink);
	}
	.modal::backdrop {
		background: rgba(5, 0, 34, 0.68);
		-webkit-backdrop-filter: blur(5px);
		backdrop-filter: blur(5px);
	}
	.modal-shell {
		position: relative;
		max-height: calc(100dvh - 32px);
		overflow-y: auto;
		padding: 36px;
		border-radius: var(--radius-lg);
		background: #fff;
		box-shadow: 0 40px 100px rgba(0, 0, 0, 0.36);
	}
	.modal-close {
		position: absolute;
		top: 18px;
		right: 18px;
		display: grid;
		place-items: center;
		width: 44px;
		height: 44px;
		border-radius: 10px;
		background: var(--cloud);
		color: #625d77;
		transition:
			background 0.2s ease,
			color 0.2s ease;
	}
	.modal-close .od-icon {
		--od-icon-size: 17px;
	}
	.modal-heading {
		padding-right: 52px;
	}
	.modal-mark {
		display: grid;
		place-items: center;
		width: 38px;
		height: 38px;
		border-radius: 11px;
		background: linear-gradient(145deg, #9177ff, #5b39ff);
		color: #fff;
		font-size: 16px;
		font-weight: 750;
		line-height: 1;
		box-shadow: 0 10px 24px rgba(91, 57, 255, 0.24);
	}
	.overline {
		margin-top: 18px;
		color: var(--accent);
		font-size: 9.5px;
		font-weight: 700;
		letter-spacing: 0.14em;
		line-height: 1.4;
		text-transform: uppercase;
	}
	.modal-heading h2 {
		margin-top: 7px;
		font-size: 26px;
		font-weight: 690;
		letter-spacing: -0.045em;
		line-height: 1.12;
		text-wrap: balance;
	}
	.modal-heading > p:last-child {
		margin-top: 11px;
		color: var(--text);
		font-size: 13.5px;
		line-height: 1.65;
	}
	.lead-form {
		margin-top: 25px;
	}
	.form-field {
		margin-top: 15px;
	}
	.form-field:first-child {
		margin-top: 0;
	}
	.form-field label {
		display: block;
		margin-bottom: 6px;
		color: #3e3957;
		font-size: 11.5px;
		font-weight: 600;
		line-height: 1.4;
	}
	.required-mark {
		color: #b32424;
		font-weight: 650;
	}
	.form-field input,
	.form-field select {
		display: block;
		width: 100%;
		min-height: 47px;
		padding: 0 13px;
		border: 1px solid var(--line-strong);
		border-radius: 9px;
		background: #fdfcff;
		color: var(--ink);
		font-size: 13.5px;
		line-height: 1.4;
		transition:
			border-color 0.2s ease,
			box-shadow 0.2s ease;
	}
	.form-field input::placeholder {
		color: #a19bb2;
	}
	.form-field select {
		appearance: none;
		padding-right: 38px;
		background-image:
			linear-gradient(45deg, transparent 50%, #77728a 50%),
			linear-gradient(135deg, #77728a 50%, transparent 50%);
		background-position:
			calc(100% - 18px) 21px,
			calc(100% - 13px) 21px;
		background-size:
			5px 5px,
			5px 5px;
		background-repeat: no-repeat;
	}
	.form-field input:focus,
	.form-field select:focus {
		border-color: var(--accent);
		outline: 3px solid rgba(109, 74, 255, 0.14);
		outline-offset: 0;
	}
	.form-field input[aria-invalid='true'],
	.form-field select[aria-invalid='true'] {
		border-color: #cf4b4b;
	}
	.field-error {
		margin-top: 5px;
		color: #b32424;
		font-size: 10.5px;
		line-height: 1.45;
	}
	.field-error:empty {
		display: none;
	}
	.lead-form .button {
		margin-top: 20px;
	}
	.form-note {
		margin-top: 11px;
		color: var(--text-soft);
		font-size: 10px;
		line-height: 1.5;
		text-align: center;
	}
	.form-success {
		padding: 18px 0 4px;
		text-align: center;
	}
	.success-mark {
		display: grid;
		place-items: center;
		width: 54px;
		height: 54px;
		margin: 0 auto;
		border-radius: 50%;
		background: var(--green-bg);
		color: var(--green);
	}
	.success-mark .od-icon {
		--od-icon-size: 25px;
	}
	.form-success h3 {
		margin-top: 18px;
		font-size: 22px;
		font-weight: 680;
		letter-spacing: -0.04em;
		line-height: 1.2;
	}
	.form-success p {
		max-width: 380px;
		margin: 10px auto 0;
		color: var(--text);
		font-size: 13px;
		line-height: 1.65;
	}
	.form-success .button {
		margin-top: 24px;
	}
	.about-copy {
		margin-top: 20px;
		display: grid;
		gap: 12px;
	}
	.about-copy p {
		color: var(--text);
		font-size: 13.5px;
		line-height: 1.7;
	}
	.modal-actions {
		display: flex;
		flex-wrap: wrap;
		gap: 10px;
		margin-top: 26px;
	}
	@media (hover: hover) {
		.modal-close:hover {
			background: var(--lilac);
			color: var(--ink);
		}
	}

	@media (max-width: 1024px) {
		.hero {
			padding-top: 142px;
			padding-bottom: 104px;
		}
		.hero-grid {
			grid-template-columns: 1fr;
			gap: 66px;
		}
		.hero-copy {
			max-width: 780px;
			margin-inline: auto;
			text-align: center;
		}
		.hero-title {
			font-size: clamp(3rem, 6vw, 4.8rem);
		}
		.hero-lede {
			margin-inline: auto;
		}
		.hero-actions,
		.hero-proof {
			justify-content: center;
		}
		.hero-stage {
			width: 100%;
			max-width: 900px;
			margin-inline: auto;
		}
		.app-shell {
			grid-template-columns: 154px minmax(0, 1fr);
		}
		.api-grid {
			grid-template-columns: 1fr;
			gap: 52px;
		}
		.api-copy {
			max-width: 760px;
		}
		.api-copy h2 {
			max-width: 620px;
		}
		.code-workspace {
			width: 100%;
			max-width: 820px;
		}
		.ops-layout {
			grid-template-columns: 1fr;
		}
		.ops-points {
			grid-template-columns: repeat(3, minmax(0, 1fr));
		}
		.ops-point {
			min-height: 172px;
			flex-direction: column;
		}
		.preview-app {
			grid-template-columns: 76px minmax(0, 1fr);
		}
		.preview-side {
			align-items: center;
			padding-inline: 10px;
		}
		.preview-brand {
			padding: 0;
		}
		.preview-brand-word,
		.preview-nav-item span,
		.preview-user-meta {
			display: none;
		}
		.preview-nav {
			width: 100%;
		}
		.preview-nav-item {
			justify-content: center;
			padding: 0;
		}
		.preview-nav-item .od-icon {
			--od-icon-size: 17px;
		}
		.preview-side-foot {
			width: 100%;
		}
		.preview-user {
			justify-content: center;
			padding-inline: 0;
		}
	}

	@media (max-width: 1024px) {
		.desktop-nav {
			display: none;
		}
		.menu-button {
			display: flex;
		}
		.mobile-nav {
			display: block;
		}
		.section {
			padding: 92px 0;
		}
		.section-heading,
		.preview-heading {
			grid-template-columns: 1fr;
			gap: 18px;
		}
		.section-lede,
		.preview-heading .section-lede {
			max-width: 620px;
			justify-self: start;
		}
		.feature-grid {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
		.feature-card {
			min-height: 200px;
		}
		.step-grid {
			grid-template-columns: repeat(2, minmax(0, 1fr));
			row-gap: 42px;
		}
		.step-grid::before {
			display: none;
		}
		.step {
			padding-top: 23px;
			border-top: 1px solid var(--line);
		}
		.step::before {
			top: -3px;
		}
		.preview-app {
			grid-template-columns: 1fr;
			min-height: 0;
		}
		.preview-side {
			display: none;
		}
		.preview-brand--mobile {
			display: inline-flex;
		}
		.preview-brand--mobile .preview-brand-word {
			display: inline;
		}
		.preview-topbar {
			flex-wrap: wrap;
			gap: 12px;
			padding: 15px 22px;
		}
		.preview-title {
			flex: 1;
		}
		.preview-controls {
			margin-left: auto;
		}
		.preview-body {
			padding: 20px 22px 26px;
		}
		.preview-grid {
			grid-template-columns: 1fr;
		}
		.footer-top {
			grid-template-columns: 1.3fr repeat(3, minmax(0, 0.6fr));
			gap: 30px;
		}
	}

	@media (max-width: 768px) {
		:root {
			--gutter: 20px;
		}
		.section {
			padding: 82px 0;
		}
		.hero {
			padding-top: 126px;
			padding-bottom: 84px;
		}
		.hero-grid {
			gap: 54px;
		}
		.hero-title {
			font-size: clamp(2.7rem, 9.3vw, 4rem);
		}
		.hero-lede {
			font-size: 16px;
		}
		.hero-actions {
			flex-direction: column;
			align-items: stretch;
			max-width: 330px;
			margin-inline: auto;
		}
		.hero-actions .button {
			width: 100%;
		}
		.app-shell {
			grid-template-columns: 1fr;
			border-radius: 17px;
		}
		.app-rail {
			display: none;
		}
		.app-toolbar {
			min-height: 54px;
		}
		.app-grid {
			grid-template-columns: 1fr;
		}
		.app-branches {
			display: none;
		}
		.hero-float {
			display: none;
		}
		.ops-board {
			padding: 22px;
		}
		.ops-points {
			grid-template-columns: 1fr;
		}
		.ops-point {
			min-height: 0;
			flex-direction: row;
		}
		.preview-metrics {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
		.preview-topbar {
			align-items: flex-start;
		}
		.preview-title {
			min-width: 0;
		}
		.preview-date {
			display: none;
		}
		.preview-demo-bar > span:nth-child(2) {
			display: none;
		}
		.preview-panel {
			padding: 16px;
		}
		.preview-transactions {
			padding: 16px 0 4px;
		}
		.preview-transactions .preview-panel-head {
			padding-inline: 16px;
		}
		.preview-table th:first-child,
		.preview-table td:first-child {
			padding-left: 16px;
		}
		.preview-table th:last-child,
		.preview-table td:last-child {
			padding-right: 16px;
		}
		.col-cashier {
			display: none;
		}
		.final-cta-section {
			padding-bottom: 92px;
		}
		.final-cta {
			padding: 66px 28px 60px;
			border-radius: 26px;
		}
		.footer-top {
			grid-template-columns: 1fr 1fr;
			gap: 38px 28px;
		}
		.footer-brand {
			grid-column: 1 / -1;
		}
		.footer-col a,
		.footer-link {
			display: flex;
			align-items: center;
			min-height: 44px;
			margin: 0;
		}
		.footer-bottom {
			align-items: flex-start;
			flex-direction: column;
			gap: 8px;
		}
		.modal-shell {
			padding: 28px;
		}
		.form-field input,
		.form-field select {
			font-size: 16px;
		}
		.copy-button {
			min-width: 44px;
			min-height: 44px;
		}
	}

	@media (max-width: 560px) {
		.header-cta {
			display: none;
		}
		.brand-word {
			font-size: 17px;
		}
		.header-inner {
			min-height: 70px;
		}
		.mobile-nav {
			top: 78px;
		}
		.hero-title {
			font-size: clamp(2.45rem, 11.2vw, 3.15rem);
			letter-spacing: -0.06em;
		}
		.hero-proof {
			font-size: 11.5px;
		}
		.app-content {
			padding: 15px;
		}
		.app-title-row {
			gap: 8px;
		}
		.app-date {
			display: none;
		}
		.app-stats {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
		.app-stat:last-child {
			grid-column: 1 / -1;
		}
		.app-stat strong {
			font-size: 18px;
		}
		.app-toolbar {
			padding: 0 14px;
		}
		.app-overline {
			display: none;
		}
		.shop-row {
			grid-template-columns: 34px minmax(0, 1fr) 62px;
		}
		.shop-row .status-pill {
			display: none;
		}
		.shop-sales {
			grid-column: 3;
		}
		.activity-row {
			grid-template-columns: 7px minmax(0, 1fr) auto;
		}
		.activity-amount {
			display: none;
		}
		.activity-time {
			grid-column: 3;
		}
		.section-heading h2,
		.preview-heading h2 {
			font-size: clamp(1.95rem, 8.7vw, 2.5rem);
		}
		.feature-grid {
			grid-template-columns: 1fr;
		}
		.feature-card {
			min-height: 0;
		}
		.step-grid {
			grid-template-columns: 1fr;
			row-gap: 30px;
		}
		.step p {
			max-width: 100%;
		}
		.code-window {
			border-radius: 14px;
		}
		.code-block {
			min-height: 306px;
			font-size: 10.7px;
			line-height: 1.78;
		}
		.code-line {
			padding-left: 44px;
			padding-right: 18px;
		}
		.code-line::before {
			width: 27px;
		}
		.code-titlebar {
			padding: 0 12px;
		}
		.copy-button span {
			display: none;
		}
		.api-section {
			padding: 82px 0;
		}
		.api-copy .button {
			width: 100%;
		}
		.preview-topbar {
			padding: 14px 16px;
		}
		.preview-brand-word {
			font-size: 12px;
		}
		.preview-title h3 {
			font-size: 14.5px;
		}
		.preview-title p {
			font-size: 9.5px;
		}
		.preview-body {
			padding: 15px 14px 20px;
		}
		.preview-metrics {
			gap: 8px;
		}
		.preview-metric {
			padding: 13px;
		}
		.preview-metric strong {
			font-size: 20px;
		}
		.preview-metric small {
			font-size: 9px;
		}
		.col-shop {
			display: none;
		}
		.preview-table {
			min-width: 420px;
		}
		.final-cta h2 {
			font-size: clamp(2.15rem, 9.6vw, 2.75rem);
		}
		.final-cta > p:not(.eyebrow) {
			font-size: 14.5px;
		}
		.final-cta .button {
			width: 100%;
		}
		.footer-top {
			grid-template-columns: 1fr;
		}
		.footer-brand {
			grid-column: auto;
		}
		.modal {
			width: calc(100% - 24px);
		}
		.modal-shell {
			padding: 24px;
			border-radius: 20px;
		}
		.modal-heading h2 {
			font-size: 23px;
		}
		.modal-actions .button {
			width: 100%;
		}
	}

	@media (min-width: 1440px) {
		.hero {
			padding-top: 172px;
			padding-bottom: 128px;
		}
		.section {
			padding-top: 120px;
			padding-bottom: 120px;
		}
		.preview-section {
			padding-bottom: 128px;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		html {
			scroll-behavior: auto;
		}
		*,
		*::before,
		*::after {
			scroll-behavior: auto !important;
			animation-duration: 0.01ms !important;
			animation-iteration-count: 1 !important;
			transition-duration: 0.01ms !important;
		}
		.js .reveal {
			opacity: 1;
			transform: none;
		}
	}
</style>
