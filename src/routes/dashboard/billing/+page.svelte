<svelte:head>
	<title>Billing – Dashboard</title>
</svelte:head>

<!-- Stripe: checkout + customer portal mount here (paid phase). -->
<div class="mx-auto flex min-h-[60vh] max-w-3xl items-center justify-center" data-tour="page-intro">
	<div
		class="w-full rounded-2xl border border-[var(--border)] bg-white p-10 text-center shadow-[var(--shadow)] sm:p-16"
		data-tour="coming-soon"
	>
		<p
			class="text-4xl font-bold text-[var(--text-primary)] sm:text-5xl"
			style="font-family: 'Comic Sans MS', 'Comic Sans', cursive;"
		>
			Coming soon
		</p>
		<p
			class="mx-auto mt-4 max-w-md text-base text-[var(--text-secondary)]"
			style="font-family: 'Comic Sans MS', 'Comic Sans', cursive;"
		>
			Paid plans and Stripe checkout will live here. Website generation is free during the beta —
			200,000 tokens per organisation per day.
		</p>
	</div>
</div>
