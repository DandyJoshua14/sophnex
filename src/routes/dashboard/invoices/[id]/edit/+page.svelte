<script lang="ts">
	import InvoiceForm from '$lib/components/InvoiceForm.svelte';

	let { data } = $props();
</script>

<svelte:head>
	<title>Edit {data.invoice?.id} – Dashboard</title>
</svelte:head>

{#if data.notFound || !data.invoice}
	<p class="text-[var(--text-secondary)]">Invoice not found.</p>
	<a href="/dashboard/invoices" class="text-[var(--brand)] underline hover:no-underline"
		>Back to invoices</a
	>
{:else}
	<div class="max-w-4xl">
		<header class="mb-6">
			<h1 class="text-2xl font-bold tracking-tight text-[var(--text-primary)]">Edit invoice</h1>
			<p class="mt-1 text-[var(--text-muted)]">Editing {data.invoice.id}</p>
		</header>
		<InvoiceForm
			initial={data.invoice.details}
			invoiceId={data.invoice.id}
			action="?/update"
			submitLabel="Update invoice"
			cancelHref="/dashboard/invoices"
			virtualTerminals={data.virtualTerminals ?? []}
			initialVirtualTerminalId={data.invoice.virtual_terminal_id ?? null}
		/>
	</div>
{/if}
