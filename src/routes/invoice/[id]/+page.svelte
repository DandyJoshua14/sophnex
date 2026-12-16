<script lang="ts">
	import InvoiceTemplate from '$lib/components/InvoiceTemplate.svelte';

	let { data } = $props();
</script>

<svelte:head>
	<title>{data.invoice ? `Invoice ${data.invoice.id}` : 'Invoice not found'} – BizOne</title>
</svelte:head>

{#if data.notFound || !data.invoice}
	<div class="mx-auto max-w-2xl px-4 py-16 text-center">
		<div class="rounded-xl border border-slate-200 bg-slate-50 p-8">
			<h1 class="text-xl font-semibold text-slate-900">Invoice not found</h1>
			<p class="mt-2 text-slate-600">
				The invoice <code class="rounded bg-slate-200 px-1.5 py-0.5 text-sm"
					>{data.invoiceId || 'unknown'}</code
				> does not exist or the ID is invalid.
			</p>
			<a
				href="/"
				class="mt-6 inline-block rounded-lg bg-slate-800 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700"
			>
				Back to home
			</a>
		</div>
	</div>
{:else}
	<div class="invoice-view mx-auto max-w-4xl px-4 py-8 print:py-0">
		<InvoiceTemplate
			details={data.invoice.details}
			invoiceId={data.invoice.id}
			status={data.invoice.status ?? undefined}
			showPrintActions={true}
			canEdit={data.loggedIn ?? false}
			totalPaid={data.totalPaid ?? 0}
			orgName={data.org?.name ?? null}
			orgLogoUrl={data.org?.logo_url ?? null}
			bankName={data.accountDetails?.bankName ?? null}
			bankAccountNumber={data.accountDetails?.accountNumber ?? null}
			bankAccountName={data.accountDetails?.accountName ?? null}
		/>
	</div>
{/if}
