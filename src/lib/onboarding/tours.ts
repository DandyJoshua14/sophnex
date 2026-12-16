// Central registry of first-visit spotlight tours.
// One entry per dashboard route pattern; pages only carry data-tour
// attributes, all copy lives here. Steps whose target is absent from the
// DOM at runtime (e.g. role-gated buttons) are skipped automatically.

export interface TourStep {
	/** CSS selector for the element to spotlight, e.g. '[data-tour="…"]'. */
	target: string;
	title: string;
	body: string;
	/** When true, the step is skipped for read-only roles (viewer). */
	requiresWrite?: boolean;
}

export interface PageTour {
	/** Route pattern this tour plays on. */
	route: string;
	/** Exact pathname match, or prefix match for section tours (e.g. /dashboard/invoices covers /new, /[id]). */
	match: 'exact' | 'prefix';
	steps: TourStep[];
}

export const TOUR_VERSION = 'v1';

export const PAGE_TOURS: PageTour[] = [
	{
		route: '/dashboard',
		match: 'exact',
		steps: [
			{
				target: '[data-tour="sidebar-nav"]',
				title: 'Your workspace sections',
				body: 'Everything lives in this sidebar: Brand Starter Kit and Plugins up top, then Marketing, Financing, Operations, Insights and Workspace. The open section always matches the page you are on.'
			},
			{
				target: '[data-tour="stat-cards"]',
				title: 'Business at a glance',
				body: 'Revenue, outstanding invoices, active projects and staff — each card links straight to its section for the full picture.'
			},
			{
				target: '[data-tour="org-switcher"]',
				title: 'Organisation scope',
				body: 'All data on screen belongs to the organisation shown here. If you belong to more than one, switch between them from this menu.'
			},
			{
				target: '[data-tour="user-menu"]',
				title: 'Account & replay',
				body: 'Your account menu lives here, with sign-out. You can replay every page tour any time from your Profile page.'
			}
		]
	},
	{
		route: '/dashboard/plugins',
		match: 'exact',
		steps: [
			{
				target: '[data-tour="page-intro"]',
				title: 'Your applications',
				body: 'Every application in your workspace lives here. Open any card to jump straight into it.'
			},
			{
				target: '[data-tour="plugin-grid"]',
				title: 'Pick a plugin',
				body: 'Invoices, events, websites, leads and more — each card opens that application with your organisation’s data already loaded.'
			}
		]
	},
	{
		route: '/dashboard/marketing',
		match: 'prefix',
		steps: [
			{
				target: '[data-tour="marketing-tabs"]',
				title: 'Four workspaces, one page',
				body: 'Leads holds the businesses captured by the extension; Emails and Contacts track outreach; Providers connects your marketing platforms.'
			},
			{
				target: '[data-tour="leads-panel"]',
				title: 'Leads are read-only here',
				body: 'Contact details stay exactly as the extension collected them. This page only records outreach — calls, emails and meetings — so you know who has been contacted.'
			},
			{
				target: '[data-tour="find-leads"]',
				title: 'No extension? Generate leads here',
				body: 'Find leads opens a generator: pick a location and business type and the dashboard finds real businesses for you — deduplicated and tagged to your organisation.',
				requiresWrite: true
			}
		]
	},
	{
		route: '/dashboard/invoices',
		match: 'prefix',
		steps: [
			{
				target: '[data-tour="page-intro"]',
				title: 'Invoices',
				body: 'Create, track and share invoices. Each invoice gets a public link you can send to the client.'
			},
			{
				target: '[data-tour="primary-action"]',
				title: 'Create a new invoice',
				body: 'Starts a blank invoice — the ID is generated automatically when you save.',
				requiresWrite: true
			},
			{
				target: '[data-tour="record-form"]',
				title: 'The invoice form',
				body: 'Fill in the client, line items and totals here. Saving generates the invoice ID; sharing copies its public link.'
			}
		]
	},
	{
		route: '/dashboard/payments',
		match: 'exact',
		steps: [
			{
				target: '[data-tour="page-intro"]',
				title: 'Payments',
				body: 'Every payment recorded against an invoice lands here, feeding the revenue and outstanding cards on your Overview.'
			},
			{
				target: '[data-tour="primary-action"]',
				title: 'Record a payment',
				body: 'Log cash, transfer, card or marked-paid amounts against any invoice.',
				requiresWrite: true
			},
			{
				target: '[data-tour="filters"]',
				title: 'Find any payment',
				body: 'Filter by invoice, client, date range or payment method to reconcile quickly.'
			}
		]
	},
	{
		route: '/dashboard/reconciliation',
		match: 'exact',
		steps: [
			{
				target: '[data-tour="page-intro"]',
				title: 'Cash reconciliation',
				body: 'Match cash movement per shop per day, then close the day. Pick a shop and a business date to begin.'
			},
			{
				target: '[data-tour="reconcile-panel"]',
				title: 'Review and close',
				body: 'Compare expected versus counted cash in this panel. Only balanced days can be closed — discrepancies stay visible until resolved.',
				requiresWrite: true
			}
		]
	},
	{
		route: '/dashboard/branches',
		match: 'exact',
		steps: [
			{
				target: '[data-tour="page-intro"]',
				title: 'Branches',
				body: 'Every shop in one view — each with its status, terminals and location. Sales, reconciliation and terminals all link back to a branch.'
			},
			{
				target: '[data-tour="add-form"]',
				title: 'Add a branch',
				body: 'Name it, set its district and flip it online when it starts trading.',
				requiresWrite: true
			}
		]
	},
	{
		route: '/dashboard/terminals',
		match: 'exact',
		steps: [
			{
				target: '[data-tour="page-intro"]',
				title: 'POS terminals',
				body: 'Physical card terminals, each assigned to one shop. Only active terminals in an online branch can take payments.'
			},
			{
				target: '[data-tour="register-form"]',
				title: 'Register a terminal',
				body: 'Give it a label like POS-01, attach it to a shop and set it active.',
				requiresWrite: true
			}
		]
	},
	{
		route: '/dashboard/sales',
		match: 'exact',
		steps: [
			{
				target: '[data-tour="page-intro"]',
				title: 'Sales',
				body: "Every sale recorded per shop, each linked to its branch for reporting. Today's totals sit at the top."
			},
			{
				target: '[data-tour="record-form"]',
				title: 'Record a sale',
				body: 'Pick the shop, enter the amount and save. Sales feed Reports, reconciliation and the Overview cards.',
				requiresWrite: true
			}
		]
	},
	{
		route: '/dashboard/events',
		match: 'prefix',
		steps: [
			{
				target: '[data-tour="page-intro"]',
				title: 'Events',
				body: 'Ticketed events with public registration pages, discount codes, QR check-in and payment through Paystack.'
			},
			{
				target: '[data-tour="primary-action"]',
				title: 'Create an event',
				body: 'Set the name, date, venue, ticket types and pricing. Publishing gives you a public link to share.',
				requiresWrite: true
			},
			{
				target: '[data-tour="metrics"]',
				title: 'Track performance',
				body: 'Published events, registrations and revenue update here as tickets sell.'
			},
			{
				target: '[data-tour="record-form"]',
				title: 'The event form',
				body: 'Everything about the event lives in this one form — details, tickets, discounts and publish status. Save as draft until you are ready to go live.'
			}
		]
	},
	{
		route: '/dashboard/projects',
		match: 'prefix',
		steps: [
			{
				target: '[data-tour="page-intro"]',
				title: 'Projects',
				body: 'Client work with budgets and statuses, from planning through completion.'
			},
			{
				target: '[data-tour="primary-action"]',
				title: 'Start a project',
				body: 'Name it, attach the client, set a budget and due date.',
				requiresWrite: true
			},
			{
				target: '[data-tour="records-table"]',
				title: 'Track the pipeline',
				body: 'Filter by status and watch budget versus spent to spot overruns early.'
			},
			{
				target: '[data-tour="record-form"]',
				title: 'The project form',
				body: 'All project details in one place — update the status as work moves along.'
			}
		]
	},
	{
		route: '/dashboard/staff',
		match: 'prefix',
		steps: [
			{
				target: '[data-tour="page-intro"]',
				title: 'Staff',
				body: 'Your people, roles and employment status. This is separate from dashboard login accounts, which owners manage under Team.'
			},
			{
				target: '[data-tour="primary-action"]',
				title: 'Add a team member',
				body: 'Record name, role, contact and salary details for each employee.',
				requiresWrite: true
			},
			{
				target: '[data-tour="records-table"]',
				title: 'The roster',
				body: 'Search by name and filter by role or status to find anyone fast.'
			},
			{
				target: '[data-tour="record-form"]',
				title: 'The staff form',
				body: 'All employment details in one form — keep roles and statuses current as the team changes.'
			}
		]
	},
	{
		route: '/dashboard/reports',
		match: 'exact',
		steps: [
			{
				target: '[data-tour="page-intro"]',
				title: 'Reports',
				body: 'Centralised analytics for the last 60 days — everything here is read-only and updates automatically as you record sales.'
			},
			{
				target: '[data-tour="kpi-cards"]',
				title: 'Key figures',
				body: 'Total sales, transaction count, average ticket and how many shops are selling.'
			}
		]
	},
	{
		route: '/dashboard/brand-kit',
		match: 'prefix',
		steps: [
			{
				target: '[data-tour="ai-studio"]',
				title: 'Describe the website',
				body: 'Write a few sentences about the business — name, offerings, style, contact details. The AI builds a complete single-page site from that brief.',
				requiresWrite: true
			},
			{
				target: '[data-tour="site-preview"]',
				title: 'Preview every version',
				body: 'Each generation is saved as a version. Preview it in this sandboxed in-app browser, toggle desktop and mobile widths, or download the file.'
			},
			{
				target: '[data-tour="publish-panel"]',
				title: 'Pick your address, then publish',
				body: 'Choose the web address (slug) for the live page — the app suggests one from the business name and warns if it is taken. Publishing puts the newest version live instantly.',
				requiresWrite: true
			},
			{
				target: '[data-tour="versions-list"]',
				title: 'Version history',
				body: 'Every generation is kept. Switch between versions to compare, and republishing always points the live page at the newest one.'
			}
		]
	},
	{
		route: '/dashboard/api',
		match: 'exact',
		steps: [
			{
				target: '[data-tour="page-intro"]',
				title: 'Developer API',
				body: 'Plug invoicing, sales and payments into your own apps and websites.'
			},
			{
				target: '[data-tour="endpoints-list"]',
				title: 'Available endpoints',
				body: 'Each card shows the method, path and what it does. Production keys are issued per organisation — contact support to get one.'
			}
		]
	},
	{
		route: '/dashboard/team',
		match: 'exact',
		steps: [
			{
				target: '[data-tour="page-intro"]',
				title: 'Team & roles',
				body: 'Owner, Admin, Member and Viewer — the header spells out exactly what each role can do.'
			},
			{
				target: '[data-tour="create-user"]',
				title: 'Create organisation users',
				body: 'Owners and admins create login accounts here with a temporary password. Share it securely — it can only be changed on this page.'
			}
		]
	},
	{
		route: '/dashboard/billing',
		match: 'exact',
		steps: [
			{
				target: '[data-tour="page-intro"]',
				title: 'Billing',
				body: 'Nothing to pay during the beta — website generation is free up to the daily token pool.'
			},
			{
				target: '[data-tour="coming-soon"]',
				title: 'Paid plans arrive here',
				body: 'Stripe checkout and plan management will live on this page when paid tiers launch.'
			}
		]
	},
	{
		route: '/dashboard/profile',
		match: 'exact',
		steps: [
			{
				target: '[data-tour="page-intro"]',
				title: 'Profile',
				body: 'Your personal details, your organisation profile, and tour controls — all in one place.'
			},
			{
				target: '[data-tour="my-profile"]',
				title: 'Your name',
				body: 'This is the name shown across the dashboard, including the account menu.'
			},
			{
				target: '[data-tour="banking"]',
				title: 'Banking details',
				body: 'The owner’s bank account appears on invoices that have no virtual terminal assigned. Verify the account name before saving.'
			},
			{
				target: '[data-tour="replay-tours"]',
				title: 'Replay any tour',
				body: 'Reset all page tours here any time you want a refresher — the guide for the current page starts again immediately.'
			}
		]
	}
];

/** Most specific match wins: exact beats prefix, longer prefix beats shorter. */
export function tourForPath(pathname: string): PageTour | null {
	const exact = PAGE_TOURS.find((t) => t.match === 'exact' && t.route === pathname);
	if (exact) return exact;
	const prefixes = PAGE_TOURS.filter(
		(t) => t.match === 'prefix' && (pathname === t.route || pathname.startsWith(t.route + '/'))
	).sort((a, b) => b.route.length - a.route.length);
	return prefixes[0] ?? null;
}

/** Tour state key stored in profiles.tour_state: route + version so revised tours replay. */
export function tourStateKey(tour: PageTour): string {
	return `${tour.route}#${TOUR_VERSION}`;
}
