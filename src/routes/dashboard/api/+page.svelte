<script lang="ts">
	import { page } from '$app/stores';

	let copied = $state<string | null>(null);
	const base = $derived($page.url.origin);

	const endpoints = [
		{
			method: 'GET',
			path: '/api/events/[id]/calendar',
			desc: 'Download an .ics calendar file for an event. Used by the confirmation email “Add to calendar” button.'
		},
		{
			method: 'GET',
			path: '/api/events/[id]/qr/[code]',
			desc: 'Render a check-in QR code PNG. Embedded on the registration success screen.'
		},
		{
			method: 'POST',
			path: '/api/events/discount/validate',
			desc: 'Validate a discount code before checkout. Body: { eventId, ticketTypeId, email, discountCode }.'
		},
		{
			method: 'GET',
			path: '/api/events/paystack/verify?ref=…',
			desc: 'Verify a Paystack transaction and finalize the registration (used by the hosted checkout return flow).'
		}
	];

	const sample = `curl -X POST ${base}/api/events/discount/validate \\
  -H "Content-Type: application/json" \\
  -d '{"eventId":"evt_123","ticketTypeId":"tt_123","email":"you@company.com","discountCode":"EARLY10"}'`;

	async function copy(text: string, key: string) {
		try {
			await navigator.clipboard.writeText(text);
			copied = key;
			setTimeout(() => (copied = null), 1600);
		} catch {
			copied = null;
		}
	}
</script>

<svelte:head>
	<title>Developer API – Dashboard</title>
</svelte:head>

<div class="mx-auto max-w-4xl" data-tour="page-intro">
	<h1 class="text-2xl font-bold text-[var(--text-primary)]">Developer API</h1>
	<p class="mt-1 text-sm text-[var(--text-muted)]">
		Integrate business operations, sales and payment orchestration into your own applications.
	</p>

	<div class="mt-6 rounded-2xl border border-[var(--border)] bg-white p-6">
		<h2 class="text-sm font-semibold text-[var(--text-primary)]">Base URL</h2>
		<div class="mt-2 flex items-center gap-2">
			<code class="flex-1 truncate rounded-xl bg-[var(--surface)] px-3 py-2.5 font-mono text-sm text-[var(--text-primary)]">{base}</code>
			<button type="button" onclick={() => copy(base, 'base')} class="rounded-xl border border-[var(--border)] px-3 py-2 text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--surface)]">
				{copied === 'base' ? 'Copied' : 'Copy'}
			</button>
		</div>
		<p class="mt-2 text-xs text-[var(--text-muted)]">These endpoints are rate-limited per project. Authenticated API keys are issued on request — contact support to get one for production use.</p>
	</div>

	<div class="mt-6 rounded-2xl border border-[var(--border)] bg-white p-6" data-tour="endpoints-list">
		<h2 class="mb-4 text-sm font-semibold text-[var(--text-primary)]">Endpoints</h2>
		<div class="space-y-3">
			{#each endpoints as ep}
				<div class="rounded-xl bg-[var(--surface)] p-4">
					<div class="flex flex-wrap items-center gap-2">
						<span class="rounded-md px-2 py-0.5 font-mono text-[11px] font-bold {ep.method === 'GET' ? 'bg-emerald-100 text-emerald-700' : 'bg-sky-100 text-sky-700'}">{ep.method}</span>
						<code class="flex-1 break-all font-mono text-xs text-[var(--text-primary)]">{ep.path}</code>
					</div>
					<p class="mt-1.5 text-xs text-[var(--text-muted)]">{ep.desc}</p>
				</div>
			{/each}
		</div>
	</div>

	<div class="mt-6 rounded-2xl border border-[var(--border)] bg-white p-6">
		<div class="mb-3 flex items-center justify-between">
			<h2 class="text-sm font-semibold text-[var(--text-primary)]">Example — validate a discount code</h2>
			<button type="button" onclick={() => copy(sample, 'sample')} class="rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--surface)]">
				{copied === 'sample' ? 'Copied' : 'Copy'}
			</button>
		</div>
		<pre class="overflow-x-auto rounded-xl bg-[#0a0138] p-4 font-mono text-xs leading-relaxed text-[#d8d2ef]">{sample}</pre>
		<p class="mt-3 text-xs text-[var(--text-muted)]">TODO: wire self-service API key issuance here; for now keys are provisioned manually per organisation.</p>
	</div>
</div>
