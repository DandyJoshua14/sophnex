<script lang="ts">
	import InvoiceForm from '$lib/components/InvoiceForm.svelte';

	let { data } = $props();
</script>

<svelte:head>
	<title>New invoice – Dashboard</title>
</svelte:head>

<div class="max-w-4xl" data-tour="record-form">
	<header class="mb-6">
		<h1 class="text-2xl font-bold text-slate-900">Create invoice</h1>
		<p class="mt-1 text-slate-600">Invoice ID will be generated on save.</p>
	</header>
	<InvoiceForm
		action="?/create"
		submitLabel="Create invoice"
		cancelHref="/dashboard/invoices"
		virtualTerminals={data.virtualTerminals ?? []}
	/>
</div>
