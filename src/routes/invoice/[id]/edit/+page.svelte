<script lang="ts">
	import InvoiceForm from '$lib/components/InvoiceForm.svelte';

	let { data } = $props();
</script>

<svelte:head>
	<title>Edit invoice {data.invoice?.id ?? ''} – Sophnex Solutions</title>
</svelte:head>

{#if data.notFound || !data.invoice}
	<div class="mx-auto max-w-2xl px-4 py-16 text-center">
		<div class="rounded-xl border border-slate-200 bg-slate-50 p-8">
			<h1 class="text-xl font-semibold text-slate-900">Invoice not found</h1>
			<p class="mt-2 text-slate-600">Cannot edit this invoice.</p>
			<a href="/" class="mt-6 inline-block rounded-lg bg-slate-800 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700">Back to home</a>
		</div>
	</div>
{:else}
	<div class="mx-auto max-w-4xl px-4 py-8">
		<header class="mb-8">
			<h1 class="text-2xl font-bold text-slate-900">Edit invoice</h1>
			<p class="mt-1 text-slate-600">Editing {data.invoice.id}</p>
		</header>
		<InvoiceForm
			initial={data.invoice.details}
			invoiceId={data.invoice.id}
			action="?/update"
			submitLabel="Update invoice"
		/>
	</div>
{/if}
