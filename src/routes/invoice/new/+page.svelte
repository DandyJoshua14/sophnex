<script lang="ts">
	import InvoiceForm from '$lib/components/InvoiceForm.svelte';
</script>

<svelte:head>
	<title>New invoice – Sophnex Solutions</title>
</svelte:head>

<div class="mx-auto max-w-4xl px-4 py-8">
	<header class="mb-8">
		<h1 class="text-2xl font-bold text-slate-900">Create invoice</h1>
		<p class="mt-1 text-slate-600">Fill in the details below. Invoice ID will be generated on save.</p>
	</header>
	<InvoiceForm action="?/create" submitLabel="Create invoice" />
</div>
