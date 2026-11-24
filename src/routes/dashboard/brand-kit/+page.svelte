<script lang="ts">
	import { goto } from '$app/navigation';
	import { streamGenerate } from '$lib/brandkit/generate-client';

	let { data } = $props();

	let generating = $state(false);
	let progress = $state('Preparing your brief…');
	let receivedKb = $state(0);
	let genError = $state<string | null>(null);

	let business_name = $state('');
	let industry = $state('');
	let style = $state('');
	let colors = $state('');
	let description = $state('');
	let services = $state('');
	let contact = $state('');
	let prompt = $state('');

	async function startGeneration(e: SubmitEvent) {
		e.preventDefault();
		genError = null;
		if (!business_name.trim()) {
			genError = 'Business name is required.';
			return;
		}
		if (!prompt.trim()) {
			genError = 'Describe the website you want in a few sentences.';
			return;
		}
		generating = true;
		receivedKb = 0;
		progress = 'Contacting the AI model…';

		try {
			const { projectId } = await streamGenerate(
				{
					name: business_name,
					industry,
					style,
					colors,
					description,
					services,
					contact,
					prompt
				},
				(message, kb) => {
					progress = message;
					receivedKb = kb;
				}
			);
			await goto(`/dashboard/brand-kit/${projectId}`);
		} catch (err) {
			genError =
				err instanceof Error ? err.message : 'Website generation failed. Please try again.';
			generating = false;
		}
	}
</script>

<svelte:head>
	<title>Brand Kit – Dashboard</title>
</svelte:head>

<div class="mx-auto max-w-4xl">
	<h1 class="text-2xl font-bold text-[var(--text-primary)]">Brand Starter Kit</h1>
	<p class="mt-1 text-sm text-[var(--text-muted)]">
		Describe the website you want. The AI builds a complete single-page site you can preview,
		download and publish.
	</p>

	{#if genError}
		<div class="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{genError}</div>
	{/if}

	<div class="mt-6 rounded-2xl border border-[var(--border)] bg-white p-6">
		<h2 class="mb-4 text-sm font-semibold text-[var(--text-primary)]">New website</h2>
		<form onsubmit={startGeneration} class="grid gap-3 sm:grid-cols-2">
			<div>
				<label for="bk-name" class="mb-1 block text-xs font-medium text-[var(--text-secondary)]"
					>Business name *</label
				>
				<input
					id="bk-name"
					bind:value={business_name}
					required
					placeholder="e.g. Acme Bakery"
					disabled={generating}
					class="w-full rounded-xl border border-[var(--border)] bg-white px-3 py-2.5 text-sm disabled:opacity-60"
				/>
			</div>
			<div>
				<label for="bk-industry" class="mb-1 block text-xs font-medium text-[var(--text-secondary)]"
					>Industry</label
				>
				<input
					id="bk-industry"
					bind:value={industry}
					placeholder="e.g. events, retail"
					disabled={generating}
					class="w-full rounded-xl border border-[var(--border)] bg-white px-3 py-2.5 text-sm disabled:opacity-60"
				/>
			</div>
			<div>
				<label for="bk-style" class="mb-1 block text-xs font-medium text-[var(--text-secondary)]"
					>Style</label
				>
				<input
					id="bk-style"
					bind:value={style}
					placeholder="e.g. modern, bold, minimal"
					disabled={generating}
					class="w-full rounded-xl border border-[var(--border)] bg-white px-3 py-2.5 text-sm disabled:opacity-60"
				/>
			</div>
			<div>
				<label for="bk-colors" class="mb-1 block text-xs font-medium text-[var(--text-secondary)]"
					>Brand colors</label
				>
				<input
					id="bk-colors"
					bind:value={colors}
					placeholder="e.g. navy, gold"
					disabled={generating}
					class="w-full rounded-xl border border-[var(--border)] bg-white px-3 py-2.5 text-sm disabled:opacity-60"
				/>
			</div>
			<div class="sm:col-span-2">
				<label for="bk-desc" class="mb-1 block text-xs font-medium text-[var(--text-secondary)]"
					>About the business</label
				>
				<textarea
					id="bk-desc"
					bind:value={description}
					rows="2"
					placeholder="What does the business do? Who is it for?"
					disabled={generating}
					class="w-full rounded-xl border border-[var(--border)] bg-white px-3 py-2.5 text-sm disabled:opacity-60"
				></textarea>
			</div>
			<div>
				<label for="bk-services" class="mb-1 block text-xs font-medium text-[var(--text-secondary)]"
					>Services / offerings</label
				>
				<textarea
					id="bk-services"
					bind:value={services}
					rows="2"
					placeholder="One per line"
					disabled={generating}
					class="w-full rounded-xl border border-[var(--border)] bg-white px-3 py-2.5 text-sm disabled:opacity-60"
				></textarea>
			</div>
			<div>
				<label for="bk-contact" class="mb-1 block text-xs font-medium text-[var(--text-secondary)]"
					>Contact info to show</label
				>
				<textarea
					id="bk-contact"
					bind:value={contact}
					rows="2"
					placeholder="Phone, email, address, hours…"
					disabled={generating}
					class="w-full rounded-xl border border-[var(--border)] bg-white px-3 py-2.5 text-sm disabled:opacity-60"
				></textarea>
			</div>
			<div class="sm:col-span-2">
				<label for="bk-prompt" class="mb-1 block text-xs font-medium text-[var(--text-secondary)]"
					>Describe the website you want *</label
				>
				<textarea
					id="bk-prompt"
					bind:value={prompt}
					rows="4"
					required
					placeholder="e.g. A warm, family-run bakery site with our menu, opening hours and a big order button. Keep it simple and mobile-friendly."
					disabled={generating}
					class="w-full rounded-xl border border-[var(--border)] bg-white px-3 py-2.5 text-sm disabled:opacity-60"
				></textarea>
			</div>
			<div class="sm:col-span-2">
				<button
					type="submit"
					disabled={generating}
					class="w-full rounded-xl bg-[var(--brand)] px-4 py-2.5 text-sm font-semibold text-white hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
				>
					{generating ? progress : 'Generate website'}
				</button>
				{#if generating}
					<p class="mt-2 text-xs text-[var(--text-muted)]">
						This can take a minute. Keep this tab open — {receivedKb.toFixed(1)} KB received so far.
					</p>
				{/if}
			</div>
		</form>
	</div>

	<div class="mt-6 rounded-2xl border border-[var(--border)] bg-white p-6">
		<h2 class="mb-4 text-sm font-semibold text-[var(--text-primary)]">Your websites</h2>
		{#if (data.projects ?? []).length === 0}
			<p
				class="rounded-xl border border-dashed border-[var(--border)] px-4 py-6 text-center text-sm text-[var(--text-muted)]"
			>
				No websites yet — describe one above to get started.
			</p>
		{:else}
			<div class="space-y-3">
				{#each data.projects as p}
					<a
						href="/dashboard/brand-kit/{p.id}"
						class="flex items-center justify-between gap-3 rounded-xl bg-[var(--surface)] p-4 transition-colors hover:bg-[var(--brand-muted)]"
					>
						<div>
							<p class="text-sm font-medium text-[var(--text-primary)]">{p.name}</p>
							<p class="mt-1 text-xs text-[var(--text-muted)]">
								{p.created_at ? new Date(p.created_at).toLocaleString() : ''}
							</p>
						</div>
						<span class="flex shrink-0 items-center gap-2">
							{#if p.is_published}
								<span
									class="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-medium text-emerald-700"
									>Live</span
								>
							{/if}
							<span
								class="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600"
								>{p.status}</span
							>
						</span>
					</a>
				{/each}
			</div>
		{/if}
	</div>
</div>
