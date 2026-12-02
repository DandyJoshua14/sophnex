<script lang="ts">
	import { enhance } from '$app/forms';
	import { goto, invalidateAll } from '$app/navigation';
	import { page } from '$app/stores';
	import { onDestroy } from 'svelte';
	import { streamGenerate } from '$lib/brandkit/generate-client';
	import { isValidSlug, slugify } from '$lib/brandkit/slug';

	let { data, form } = $props();

	let versions = $derived(data.versions ?? []);
	let project = $derived(data.project);
	let brief = $derived((project?.brief ?? {}) as Record<string, string>);

	let selectedVersionId = $state<string | null>(null);
	let autoSelectNewest = $state(true);
	let previewHtml = $state('');
	let previewLoading = $state(false);
	let previewError = $state<string | null>(null);
	let previewUrl = $state<string | null>(null);
	let previewKey = $state(0);
	let previewMode = $state<'desktop' | 'mobile'>('desktop');
	let regenPrompt = $state('');
	let regenerating = $state(false);
	let regenProgress = $state('');
	let regenError = $state<string | null>(null);
	let copied = $state<string | null>(null);

	let quota = $state<{ remaining: number; cap: number } | null>(null);

	$effect(() => {
		fetch('/api/brandkit/quota')
			.then((r) => r.json())
			.then((j) => {
				if (typeof j?.remaining === 'number' && typeof j?.cap === 'number') quota = j;
			})
			.catch(() => {});
	});

	// Publish slug: existing slug wins; otherwise auto-suggest from the
	// business name. The server re-validates and owns uniqueness.
	let slugInput = $state('');
	let slugTouched = $state(false);
	let slugInitialised = $state(false);
	let slugCheck = $state<{
		state: 'idle' | 'checking' | 'free' | 'taken' | 'invalid';
		suggestion?: string;
	}>({ state: 'idle' });
	let slugTimer: ReturnType<typeof setTimeout> | null = null;

	function revokePreview() {
		if (previewUrl) URL.revokeObjectURL(previewUrl);
		previewUrl = null;
	}
	onDestroy(revokePreview);

	async function loadVersion(id: string) {
		previewLoading = true;
		previewError = null;
		revokePreview();
		try {
			const res = await fetch(`/api/brandkit/versions/${id}`);
			const body = await res.json();
			if (!res.ok) throw new Error(body.error || 'Could not load this version.');
			previewHtml = body.html as string;
			previewUrl = URL.createObjectURL(new Blob([previewHtml], { type: 'text/html' }));
			previewKey += 1;
			selectedVersionId = id;
		} catch (e) {
			previewError = e instanceof Error ? e.message : 'Could not load this version.';
		} finally {
			previewLoading = false;
		}
	}

	// Auto-load the newest version on first visit and after a fresh
	// generation, until the user picks a version explicitly.
	$effect(() => {
		if (!autoSelectNewest || previewLoading) return;
		const newest = [...versions].sort((a, b) => (b.version_no ?? 0) - (a.version_no ?? 0))[0];
		if (newest && newest.id !== selectedVersionId) {
			autoSelectNewest = false;
			void loadVersion(newest.id);
		} else if (versions.length === 0) {
			autoSelectNewest = false;
		}
	});

	async function downloadCurrent() {
		if (!selectedVersionId) return;
		if (!previewHtml) await loadVersion(selectedVersionId);
		if (!previewHtml) return;
		const a = document.createElement('a');
		a.href = URL.createObjectURL(new Blob([previewHtml], { type: 'text/html' }));
		a.download = `${project?.slug || 'website'}.html`;
		document.body.appendChild(a);
		a.click();
		a.remove();
		setTimeout(() => URL.revokeObjectURL(a.href), 5000);
	}

	async function regenerate(e: SubmitEvent) {
		e.preventDefault();
		regenError = null;
		if (!regenPrompt.trim()) {
			regenError = 'Describe the changes you want first.';
			return;
		}
		regenerating = true;
		try {
			await streamGenerate(
				{
					projectId: project.id,
					name: brief.business_name || project.name,
					industry: brief.industry,
					style: brief.style,
					colors: brief.colors,
					description: brief.description,
					services: brief.services,
					contact: brief.contact,
					prompt: regenPrompt
				},
				(message) => {
					regenProgress = message;
				}
			);
			regenPrompt = '';
			await invalidateAll();
			// Newest version just landed — let the auto-select effect load it.
			autoSelectNewest = true;
		} catch (err) {
			regenError = err instanceof Error ? err.message : 'Website generation failed.';
		} finally {
			regenerating = false;
		}
	}

	// Auto-fill the slug once: existing slug first, else a suggestion from
	// the business name. Never clobbers the user's own edits.
	$effect(() => {
		if (!slugInitialised && project) {
			slugInput = project.slug ?? '';
			slugInitialised = true;
		}
		if (slugInitialised && !slugTouched && !slugInput && brief.business_name) {
			slugInput = slugify(brief.business_name);
		}
	});

	// Live availability check (debounced). Advisory — publish re-validates.
	$effect(() => {
		const value = slugInput;
		const pid = project?.id;
		if (slugTimer) clearTimeout(slugTimer);
		if (!value) {
			slugCheck = { state: 'idle' };
			return;
		}
		if (!isValidSlug(value)) {
			slugCheck = { state: 'invalid' };
			return;
		}
		slugCheck = { state: 'checking' };
		slugTimer = setTimeout(async () => {
			try {
				const res = await fetch(
					`/api/brandkit/slug?slug=${encodeURIComponent(value)}${pid ? `&projectId=${pid}` : ''}`
				);
				const body = await res.json();
				if (!res.ok) throw new Error(body.error || 'Check failed.');
				slugCheck = body.available
					? { state: 'free' }
					: { state: 'taken', suggestion: body.suggestion };
			} catch {
				slugCheck = { state: 'idle' };
			}
		});
		return () => {
			if (slugTimer) clearTimeout(slugTimer);
		};
	});

	function useSuggestion() {
		if (slugCheck.suggestion) {
			slugTouched = true;
			slugInput = slugCheck.suggestion;
		}
	}

	function copy(text: string, key: string) {
		navigator.clipboard.writeText(text).then(
			() => {
				copied = key;
				setTimeout(() => (copied = null), 1600);
			},
			() => (copied = null)
		);
	}

	const liveUrl = $derived(
		project?.is_published && project?.slug ? `${$page.url.origin}/sites/${project.slug}` : null
	);
</script>

<svelte:head>
	<title>{project?.name ?? 'Website'} – Brand Kit</title>
</svelte:head>

<div class="mx-auto max-w-6xl">
	<a href="/dashboard/brand-kit" class="text-sm text-[var(--text-muted)] hover:text-[var(--brand)]"
		>← All websites</a
	>
	<div class="mt-2 flex flex-wrap items-center gap-3">
		<h1 class="font-display text-2xl font-bold text-[var(--text-primary)]">
			{project?.name ?? 'Website'}
		</h1>
		{#if project?.is_published}
			<span class="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-700"
				>Live</span
			>
		{:else}
			<span class="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600"
				>{project?.status}</span
			>
		{/if}
	</div>

	{#if form?.error}
		<div class="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{form.error}</div>
	{/if}
	{#if form?.success}
		<div class="mt-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
			{form.success}
		</div>
	{/if}

	<div class="mt-6 grid gap-6 lg:grid-cols-3">
		<!-- In-app browser (spans 2/3 — a website preview needs the width) -->
		<div
			data-tour="site-preview"
			class="overflow-hidden rounded-2xl border border-[var(--border)] bg-white shadow-[var(--shadow)] lg:col-span-2"
		>
			<div
				class="flex items-center gap-3 border-b border-[var(--border)] bg-[var(--surface)] px-4 py-2.5"
			>
				<span class="flex gap-1.5" aria-hidden="true">
					<span class="h-2.5 w-2.5 rounded-full bg-red-400/80"></span>
					<span class="h-2.5 w-2.5 rounded-full bg-amber-400/80"></span>
					<span class="h-2.5 w-2.5 rounded-full bg-emerald-400/80"></span>
				</span>
				<span
					class="flex min-w-0 flex-1 items-center gap-2 rounded-lg bg-white px-3 py-1.5 text-xs text-[var(--text-muted)]"
				>
					<svg
						class="h-3.5 w-3.5 shrink-0"
						fill="none"
						stroke="currentColor"
						viewBox="0 0 24 24"
						aria-hidden="true"
						><path
							stroke-linecap="round"
							stroke-linejoin="round"
							stroke-width="2"
							d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v2"
						/></svg
					>
					<span class="truncate">{liveUrl ?? 'preview.local'}</span>
				</span>
				{#if regenerating}
					<span
						class="pulse-glow hidden h-2 w-2 shrink-0 rounded-full bg-[var(--ai-violet)] sm:inline-block"
						aria-hidden="true"
					></span>
				{/if}
			</div>
			<div class="flex flex-wrap items-center gap-2 p-4 pb-0">
				<div class="flex rounded-xl bg-[var(--surface)] p-1 text-xs font-medium">
					<button
						type="button"
						onclick={() => (previewMode = 'desktop')}
						class="rounded-lg px-3 py-1.5 {previewMode === 'desktop'
							? 'bg-white text-[var(--text-primary)] shadow-sm'
							: 'text-[var(--text-muted)]'}">Desktop</button
					>
					<button
						type="button"
						onclick={() => (previewMode = 'mobile')}
						class="rounded-lg px-3 py-1.5 {previewMode === 'mobile'
							? 'bg-white text-[var(--text-primary)] shadow-sm'
							: 'text-[var(--text-muted)]'}">Mobile</button
					>
				</div>
				<span class="text-xs text-[var(--text-muted)]">
					{#if previewHtml}{(new Blob([previewHtml]).size / 1024).toFixed(1)} KB{/if}
				</span>
				<div class="ml-auto flex gap-2">
					<button
						type="button"
						onclick={() => previewKey++}
						disabled={!previewUrl}
						class="rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--surface)] disabled:opacity-40"
						>Reload</button
					>
					{#if previewUrl}
						<a
							href={previewUrl}
							target="_blank"
							rel="noopener"
							class="rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--surface)]"
							>Open in new tab</a
						>
					{/if}
					<button
						type="button"
						onclick={downloadCurrent}
						disabled={!selectedVersionId || !data.canWrite}
						class="btn-ai rounded-lg px-3 py-1.5 text-xs font-semibold">Download .html</button
					>
				</div>
			</div>
			<div class="flex justify-center bg-slate-950/[0.97] p-3 sm:p-4">
				{#if previewLoading}
					<div class="flex h-80 flex-col items-center justify-center gap-3 text-sm text-white/70">
						<span class="relative flex h-10 w-10 items-center justify-center">
							<span class="absolute inset-0 rounded-full border-2 border-white/10"></span>
							<span
								class="absolute inset-0 animate-spin rounded-full border-2 border-transparent border-t-[var(--ai-violet)]"
							></span>
						</span>
						Loading preview…
					</div>
				{:else if previewError}
					<div class="flex h-80 items-center justify-center px-6 text-center text-sm text-red-300">
						{previewError}
					</div>
				{:else if previewUrl}
					{#key previewKey}
						<iframe
							title="Website preview"
							src={previewUrl}
							sandbox="allow-scripts"
							class="h-[560px] w-full rounded-lg bg-white transition-all {previewMode === 'mobile'
								? 'max-w-[390px]'
								: ''}"
						></iframe>
					{/key}
				{:else}
					<div class="flex h-80 flex-col items-center justify-center gap-2 px-6 text-center">
						<p class="text-sm font-medium text-white/80">No version selected</p>
						<p class="text-xs text-white/50">
							Pick a version below to render it in the in-app browser.
						</p>
					</div>
				{/if}
			</div>
			<p class="px-4 pt-2 pb-4 text-[11px] text-[var(--text-muted)]">
				Preview runs isolated in a sandboxed frame — generated scripts can't touch your dashboard
				session.
			</p>
		</div>

		<!-- Versions + publish -->
		<div class="space-y-6">
			<div class="rounded-2xl border border-[var(--border)] bg-white p-5" data-tour="versions-list">
				<h2 class="mb-3 text-sm font-semibold text-[var(--text-primary)]">Versions</h2>
				{#if versions.length === 0}
					<p class="text-sm text-[var(--text-muted)]">No versions yet. Generate one below.</p>
				{:else}
					<ul class="space-y-2">
						{#each versions as v}
							<li>
								<button
									type="button"
									onclick={() => {
										autoSelectNewest = false;
										loadVersion(v.id);
									}}
									class="flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left text-sm transition-colors {selectedVersionId ===
									v.id
										? 'bg-[var(--brand-muted)] font-semibold text-[var(--brand)]'
										: 'bg-[var(--surface)] text-[var(--text-primary)] hover:bg-[var(--brand-muted)]'}"
								>
									<span>Version {v.version_no}</span>
									<span class="text-xs font-normal text-[var(--text-muted)]"
										>{v.created_at ? new Date(v.created_at).toLocaleString() : ''}</span
									>
								</button>
							</li>
						{/each}
					</ul>
				{/if}
			</div>

			{#if data.canWrite}
				<div
					class="rounded-2xl border border-[var(--border)] bg-white p-5"
					data-tour="publish-panel"
				>
					<h2 class="mb-1 text-sm font-semibold text-[var(--text-primary)]">Publish live</h2>
					{#if liveUrl}
						<div class="mb-3 flex items-center gap-2">
							<code
								class="flex-1 truncate rounded-xl bg-[var(--surface)] px-3 py-2 font-mono text-xs text-[var(--text-primary)]"
								>{liveUrl}</code
							>
							<button
								type="button"
								onclick={() => liveUrl && copy(liveUrl, 'url')}
								class="shrink-0 rounded-lg border border-[var(--border)] px-3 py-2 text-xs font-medium hover:bg-[var(--surface)]"
								>{copied === 'url' ? 'Copied' : 'Copy'}</button
							>
						</div>
					{/if}
					<form method="POST" action="?/publish" use:enhance class="flex gap-2">
						<input
							name="slug"
							bind:value={slugInput}
							oninput={() => (slugTouched = true)}
							placeholder="acme-bakery"
							pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
							maxlength="60"
							title="Lowercase letters, numbers and hyphens"
							aria-describedby="slug-status"
							class="min-w-0 flex-1 rounded-xl border border-[var(--border)] bg-white px-3 py-2 text-sm"
						/>
						<button type="submit" class="btn-ai shrink-0 rounded-xl px-4 py-2 text-sm font-semibold"
							>{project?.is_published ? 'Republish' : 'Publish'}</button
						>
					</form>
					<div id="slug-status" class="mt-2 text-[11px]" aria-live="polite">
						{#if slugCheck.state === 'checking'}
							<span class="text-[var(--text-muted)]">Checking availability…</span>
						{:else if slugCheck.state === 'free' && slugInput}
							<span class="font-medium text-emerald-700"
								>✓ Available — your site will live at /sites/{slugInput}</span
							>
						{:else if slugCheck.state === 'taken'}
							<span class="font-medium text-red-600"
								>That address is taken.{#if slugCheck.suggestion}
									<button
										type="button"
										onclick={useSuggestion}
										class="ml-1 underline hover:no-underline"
										>Use {slugCheck.suggestion} instead</button
									>{/if}</span
							>
						{:else if slugCheck.state === 'invalid'}
							<span class="text-[var(--text-muted)]"
								>Lowercase letters, numbers and hyphens only.</span
							>
						{:else}
							<span class="text-[var(--text-muted)]">
								Goes live at {`${$page.url.origin}/sites/[slug]`}. Republishing points it at the
								newest version.
							</span>
						{/if}
					</div>
					{#if project?.is_published}
						<form method="POST" action="?/unpublish" use:enhance class="mt-2">
							<button
								type="submit"
								class="w-full rounded-xl border border-red-200 bg-white px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50"
								>Unpublish</button
							>
						</form>
					{/if}
				</div>
			{/if}
		</div>
	</div>

	<!-- Regenerate -->
	{#if data.canWrite}
		<div class="mt-6 rounded-2xl border border-[var(--border)] bg-white p-6">
			<h2 class="text-sm font-semibold text-[var(--text-primary)]">Generate a new version</h2>
			<p class="mt-1 text-xs text-[var(--text-muted)]">
				Describe the changes — the AI edits the current page in place. Say “start over” for a
				brand-new design.
			</p>
			{#if regenError}
				<div class="mt-3 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{regenError}</div>
			{/if}
			<form onsubmit={regenerate} class="mt-3">
				<textarea
					bind:value={regenPrompt}
					rows="3"
					required
					disabled={regenerating}
					placeholder="e.g. Make the hero section darker with a bigger order button, and add a gallery section…"
					class="w-full rounded-xl border border-[var(--border)] bg-white px-3 py-2.5 text-sm disabled:opacity-60"
				></textarea>
				<button
					type="submit"
					disabled={regenerating}
					class="btn-ai mt-3 rounded-xl px-4 py-2.5 text-sm font-semibold"
				>
					{regenerating ? regenProgress || 'Generating…' : 'Generate new version'}
				</button>
				{#if quota}
					<p class="mt-2 text-[11px] text-[var(--text-muted)]">
						{(quota.remaining / 1000).toFixed(0)}K of {(quota.cap / 1000).toFixed(0)}K free tokens
						left today.
					</p>
				{/if}
			</form>
		</div>
	{/if}

	<!-- Brief summary + danger zone -->
	<div class="mt-6 grid gap-6 lg:grid-cols-2">
		<div class="rounded-2xl border border-[var(--border)] bg-white p-6">
			<h2 class="mb-3 text-sm font-semibold text-[var(--text-primary)]">Brief</h2>
			<dl class="space-y-2 text-sm">
				{#each Object.entries(brief).filter(([k, v]) => v && k !== 'name_source') as [k, v]}
					<div class="flex gap-3">
						<dt class="w-28 shrink-0 text-[var(--text-muted)] capitalize">
							{k.replace(/_/g, ' ')}
						</dt>
						<dd class="text-[var(--text-primary)]">{v}</dd>
					</div>
				{/each}
			</dl>
		</div>
		{#if data.canWrite}
			<div class="rounded-2xl border border-red-200 bg-white p-6">
				<h2 class="mb-1 text-sm font-semibold text-red-700">Danger zone</h2>
				<p class="mb-3 text-xs text-[var(--text-muted)]">
					Deletes every version, stored file and the live page (if published).
				</p>
				<form
					method="POST"
					action="?/delete"
					use:enhance
					onsubmit={(e) => {
						if (!confirm(`Delete "${project?.name}" and all its versions?`)) e.preventDefault();
					}}
				>
					<button
						type="submit"
						class="rounded-xl border border-red-200 bg-white px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50"
						>Delete website</button
					>
				</form>
			</div>
		{/if}
	</div>
</div>
