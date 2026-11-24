<script lang="ts">
	import { enhance } from '$app/forms';

	let { data, form } = $props();
</script>

<svelte:head>
	<title>Brand Kit – Dashboard</title>
</svelte:head>

<div class="mx-auto max-w-4xl">
	<h1 class="text-2xl font-bold text-[var(--text-primary)]">Brand Starter Kit</h1>
	<p class="mt-1 text-sm text-[var(--text-muted)]">
		Generate a website starter for your brand. v1 saves your brief; AI website generation (Opencode Go) plugs in here next.
	</p>

	{#if form?.error}
		<div class="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{form.error}</div>
	{/if}
	{#if form?.success}
		<div class="mt-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{form.success}</div>
	{/if}

	<div class="mt-6 rounded-2xl border border-[var(--border)] bg-white p-6">
		<h2 class="mb-4 text-sm font-semibold text-[var(--text-primary)]">Website generator</h2>
		<form method="POST" action="?/generate" use:enhance class="grid gap-3 sm:grid-cols-2">
			<input name="business_name" required placeholder="Business name" class="rounded-xl border border-[var(--border)] bg-white px-3 py-2.5 text-sm" />
			<input name="industry" placeholder="Industry (e.g. events, retail)" class="rounded-xl border border-[var(--border)] bg-white px-3 py-2.5 text-sm" />
			<input name="style" placeholder="Style (e.g. modern, bold, minimal)" class="rounded-xl border border-[var(--border)] bg-white px-3 py-2.5 text-sm" />
			<input name="colors" placeholder="Brand colors (e.g. navy, gold)" class="rounded-xl border border-[var(--border)] bg-white px-3 py-2.5 text-sm" />
			<div class="sm:col-span-2">
				<button type="submit" class="w-full rounded-xl bg-[var(--brand)] px-4 py-2.5 text-sm font-semibold text-white hover:opacity-95 sm:w-auto">
					Generate website
				</button>
				<p class="mt-2 text-xs text-[var(--text-muted)]">TODO: call Opencode Go AI endpoint with this brief and render the generated site preview.</p>
			</div>
		</form>
	</div>

	<div class="mt-6 rounded-2xl border border-[var(--border)] bg-white p-6">
		<h2 class="mb-4 text-sm font-semibold text-[var(--text-primary)]">Saved briefs</h2>
		{#if (data.projects ?? []).length === 0}
			<p class="rounded-xl border border-dashed border-[var(--border)] px-4 py-6 text-center text-sm text-[var(--text-muted)]">No brand kits yet.</p>
		{:else}
			<div class="space-y-3">
				{#each data.projects as p}
					<div class="rounded-xl bg-[var(--surface)] p-4">
						<div class="flex items-center justify-between gap-3">
							<p class="text-sm font-medium text-[var(--text-primary)]">{p.name}</p>
							<span class="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">{p.status}</span>
						</div>
						<p class="mt-1 text-xs text-[var(--text-muted)]">{p.created_at ? new Date(p.created_at).toLocaleString() : ''}</p>
					</div>
				{/each}
			</div>
		{/if}
	</div>
</div>
