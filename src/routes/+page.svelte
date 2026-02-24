<script lang="ts">
</script>

<svelte:head>
	<title>Sophnex Solutions Limited</title>
</svelte:head>

<div class="flex min-h-screen flex-col items-center justify-center bg-[var(--surface)] px-4 py-12">
	<div class="w-full max-w-md text-center">
		<img src="/logo.png" alt="Sophnex Solutions Limited" class="mx-auto h-16 w-auto object-contain" width="220" height="60" />
		<p class="mt-4 text-sm text-[var(--text-muted)]">Internal operations & invoice management</p>

		<div class="mt-10 flex flex-col gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)] p-6 shadow-[var(--shadow)]">
			<a
				href="/login"
				class="inline-flex items-center justify-center rounded-xl px-6 py-3.5 text-base font-semibold text-white shadow-[var(--shadow)] transition-[var(--transition)] hover:opacity-95"
				style="background: linear-gradient(135deg, var(--brand) 0%, var(--brand-light) 100%);"
			>
				Log in
			</a>
			<a
				href="/dashboard"
				class="inline-flex items-center justify-center rounded-xl border border-[var(--border)] bg-white px-6 py-3.5 text-base font-medium text-[var(--text-primary)] transition-[var(--transition)] hover:border-[var(--brand)]/30 hover:bg-[var(--brand-muted)]"
			>
				Open dashboard
			</a>
		</div>
		<p class="mt-4 text-xs text-[var(--text-muted)]">
			Client invoice links: <code class="rounded bg-[var(--brand-muted)] px-1.5 py-0.5 text-[var(--brand)]">/invoice/INV-DDMMYY-01</code>
		</p>
	</div>
</div>
