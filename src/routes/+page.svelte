<script lang="ts">
	let { data } = $props();
</script>

<svelte:head>
	<title>Sophnex Solutions Limited</title>
</svelte:head>

<div class="flex min-h-screen flex-col items-center justify-center bg-[var(--surface)] px-4 py-12">
	<div class="w-full max-w-md text-center">
		<img src="/logo.png" alt="Sophnex Solutions Limited" class="mx-auto h-16 w-auto object-contain" width="220" height="60" />
		<p class="mt-4 text-sm text-[var(--text-muted)]">Internal operations & invoice management</p>

		<div class="mt-10 flex flex-col gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)] p-6 shadow-[var(--shadow)]">
			{#if data.loggedIn}
				{#if data.canAccessBusiness}
					<a
						href="/dashboard"
						class="inline-flex items-center justify-center rounded-xl px-6 py-3.5 text-base font-semibold text-white shadow-[var(--shadow)] transition-[var(--transition)] hover:opacity-95"
						style="background: linear-gradient(135deg, var(--brand) 0%, var(--brand-light) 100%);"
					>
						Open business dashboard
					</a>
				{/if}
				{#if data.canAccessAcademy}
					<a
						href="/academy/dashboard"
						class="inline-flex items-center justify-center rounded-xl px-6 py-3.5 text-base font-semibold text-white shadow-[var(--shadow)] transition-[var(--transition)] hover:opacity-95"
						style="background: linear-gradient(135deg, #3469b2 0%, #5254a3 100%);"
					>
						Open academy dashboard
					</a>
				{/if}
			{:else}
				<a
					href="/login"
					class="inline-flex items-center justify-center rounded-xl px-6 py-3.5 text-base font-semibold text-white shadow-[var(--shadow)] transition-[var(--transition)] hover:opacity-95"
					style="background: linear-gradient(135deg, var(--brand) 0%, var(--brand-light) 100%);"
				>
					Log in
				</a>
			{/if}
		</div>
		<p class="mt-4 text-xs text-[var(--text-muted)]">
			Client invoice links: <code class="rounded bg-[var(--brand-muted)] px-1.5 py-0.5 text-[var(--brand)]">/invoice/INV-DDMMYY-01</code>
		</p>
	</div>
</div>
