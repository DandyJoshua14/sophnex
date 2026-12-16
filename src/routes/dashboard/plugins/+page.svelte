<script lang="ts">
	const apps = [
		{
			href: '/dashboard/invoices',
			name: 'Invoices & Payments',
			desc: 'Create invoices, share public payment links, and track every payment.'
		},
		{
			href: '/dashboard/events',
			name: 'Events & Tickets',
			desc: 'Sell tickets online with Paystack checkout, QR check-in, and discount codes.'
		},
		{
			href: '/dashboard/brand-kit',
			name: 'Brand Starter Kit',
			desc: 'Generate a complete business website from a short brief. Preview, download, publish.',
			badge: 'New'
		},
		{
			href: '/dashboard/marketing?tab=leads',
			name: 'Leads',
			desc: 'Business leads captured by the extension — track calls, emails, and meetings.'
		},
		{
			href: '/dashboard/projects',
			name: 'Projects',
			desc: 'Track client work, budgets, tasks, expenses, and calls in one place.'
		},
		{
			href: '/dashboard/sales',
			name: 'Sales',
			desc: 'Record sales per shop and keep every order linked to its branch.'
		},
		{
			href: '/dashboard/staff',
			name: 'Staff',
			desc: 'Manage team members, roles, and employment details.'
		},
		{
			href: '/dashboard/reports',
			name: 'Reports',
			desc: 'Centralised analytics — sales, shops, and payment mix.'
		},
		{
			href: '/dashboard/api',
			name: 'Developer API',
			desc: 'Plug invoicing, sales, and payments into your own applications.'
		}
	];
</script>

<svelte:head>
	<title>Plugins – Dashboard</title>
</svelte:head>

<div class="mx-auto max-w-6xl" data-tour="page-intro">
	<h1 class="text-2xl font-bold text-[var(--text-primary)]">Plugins</h1>
	<p class="mt-1 text-sm text-[var(--text-muted)]">
		Every application available in your workspace. Pick one to get started.
	</p>

	<div class="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3" data-tour="plugin-grid">
		{#each apps as app (app.href)}
			<a
				href={app.href}
				class="group rounded-2xl border border-[var(--border)] bg-white p-6 shadow-[var(--shadow-sm)] transition-[var(--transition)] hover:-translate-y-0.5 hover:shadow-[var(--shadow)]"
			>
				<div class="flex items-center gap-2">
					<h2
						class="text-base font-semibold text-[var(--text-primary)] group-hover:text-[var(--brand)]"
					>
						{app.name}
					</h2>
					{#if app.badge}
						<span
							class="rounded-full bg-[var(--brand)] px-2 py-0.5 text-[10px] font-bold tracking-wider text-white uppercase"
							>{app.badge}</span
						>
					{/if}
				</div>
				<p class="mt-2 text-sm text-[var(--text-secondary)]">{app.desc}</p>
				<span class="mt-4 inline-flex items-center text-sm font-medium text-[var(--brand)]">
					Open
					<svg class="ml-1 h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"
						><path
							stroke-linecap="round"
							stroke-linejoin="round"
							stroke-width="2"
							d="M9 5l7 7-7 7"
						/></svg
					>
				</span>
			</a>
		{/each}
	</div>
</div>
