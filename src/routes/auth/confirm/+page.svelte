<script lang="ts">
	let { data, form } = $props();
</script>

<svelte:head>
	<title>Confirm email – BizOne</title>
</svelte:head>

<div class="mx-auto flex min-h-[70vh] max-w-md items-center px-4">
	<div
		class="w-full rounded-2xl border border-[var(--border)] bg-white p-8 text-center shadow-[var(--shadow)]"
	>
		<h1 class="text-xl font-bold text-[var(--text-primary)]">Confirm your email</h1>
		{#if !data.token_hash || !data.type}
			<p class="mt-3 text-sm text-[var(--text-secondary)]">
				This confirmation link is incomplete. Request a new verification email, then open the newest
				link.
			</p>
			<a
				href="/login"
				class="mt-6 inline-block rounded-xl bg-[var(--brand)] px-5 py-2.5 text-sm font-semibold text-white hover:opacity-95"
				>Back to sign in</a
			>
		{:else}
			<p class="mt-3 text-sm text-[var(--text-secondary)]">
				Almost done — click below to verify your email and activate your account.
			</p>
			{#if form?.error}
				<p class="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{form.error}</p>
			{/if}
			<form method="POST" class="mt-6">
				<input type="hidden" name="token_hash" value={data.token_hash} />
				<input type="hidden" name="type" value={data.type} />
				<input type="hidden" name="next" value={data.next} />
				<button
					type="submit"
					class="w-full rounded-xl bg-[var(--brand)] px-5 py-2.5 text-sm font-semibold text-white hover:opacity-95"
				>
					Verify my email
				</button>
			</form>
		{/if}
	</div>
</div>
