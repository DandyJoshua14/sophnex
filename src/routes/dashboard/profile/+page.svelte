<script lang="ts">
	import { enhance } from '$app/forms';
	import { invalidateAll } from '$app/navigation';
	import { resetAllTours } from '$lib/onboarding/tour-state';

	let { data, form } = $props();
	let canManage = $derived(data.orgRole === 'owner' || data.orgRole === 'admin');
	let replaying = $state(false);
	let replayNotice = $state<string | null>(null);

	async function replayTours() {
		replaying = true;
		replayNotice = null;
		try {
			await resetAllTours();
			await invalidateAll();
			replayNotice = 'Tours reset — the guide for this page will play again now.';
		} catch (e) {
			replayNotice = e instanceof Error ? e.message : 'Could not reset tours.';
		} finally {
			replaying = false;
		}
	}
</script>

<svelte:head>
	<title>Profile – Dashboard</title>
</svelte:head>

<div class="mx-auto max-w-3xl" data-tour="page-intro">
	<h1 class="mb-6 text-2xl font-bold text-[var(--text-primary)]">Profile</h1>

	{#if form?.error}
		<div class="mb-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{form.error}</div>
	{/if}
	{#if form?.success}
		<div class="mb-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
			{form.success}
		</div>
	{/if}

	<div class="mb-6 rounded-2xl border border-[var(--border)] bg-white p-6" data-tour="my-profile">
		<h2 class="mb-1 text-sm font-semibold text-[var(--text-primary)]">My profile</h2>
		<p class="mb-4 text-xs text-[var(--text-muted)]">Signed in as {data.email}</p>
		<form
			method="POST"
			action="?/updateProfile"
			use:enhance
			class="flex flex-col gap-3 sm:flex-row"
		>
			<input
				name="full_name"
				required
				value={data.profile?.full_name ?? ''}
				placeholder="Full name"
				class="flex-1 rounded-xl border border-[var(--border)] bg-white px-3 py-2.5 text-sm text-[var(--text-primary)]"
			/>
			<button
				type="submit"
				class="rounded-xl bg-[var(--brand)] px-4 py-2.5 text-sm font-semibold text-white hover:opacity-95"
				>Save</button
			>
		</form>
		<dl class="mt-4 space-y-2 border-t border-[var(--border)] pt-4 text-sm">
			<div class="flex gap-3">
				<dt class="w-28 shrink-0 text-[var(--text-muted)]">User ID</dt>
				<dd class="truncate font-mono text-xs text-[var(--text-primary)]">{data.userId}</dd>
			</div>
			<div class="flex gap-3">
				<dt class="w-28 shrink-0 text-[var(--text-muted)]">Role</dt>
				<dd class="text-[var(--text-primary)] capitalize">{data.orgRole ?? '—'}</dd>
			</div>
			<div class="flex gap-3">
				<dt class="w-28 shrink-0 text-[var(--text-muted)]">Member since</dt>
				<dd class="text-[var(--text-primary)]">
					{data.memberSince ? new Date(data.memberSince).toLocaleDateString() : '—'}
				</dd>
			</div>
		</dl>
	</div>

	<div class="rounded-2xl border border-[var(--border)] bg-white p-6">
		<h2 class="mb-1 text-sm font-semibold text-[var(--text-primary)]">Organisation profile</h2>
		<p class="mb-4 text-xs text-[var(--text-muted)]">
			{#if canManage}Owners and admins can edit this.{:else}Only owners and admins can edit this.{/if}
		</p>
		{#if data.org}
			<div class="mb-4 flex items-center gap-3">
				{#if data.org.logo_url}
					<img
						src={data.org.logo_url}
						alt="Organisation logo"
						class="h-12 w-12 rounded-xl object-cover"
					/>
				{:else}
					<div
						class="flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--brand-muted)] text-lg font-bold text-[var(--brand)]"
					>
						{(data.org.name || 'O').slice(0, 1).toUpperCase()}
					</div>
				{/if}
				<div>
					<p class="text-sm font-semibold text-[var(--text-primary)]">{data.org.name}</p>
					<p class="text-xs text-[var(--text-muted)]">/{data.org.slug}</p>
				</div>
			</div>
			{#if data.orgIdForDisplay}
				<dl class="mb-4 space-y-2 border-t border-[var(--border)] pt-4 text-sm">
					<div class="flex gap-3">
						<dt class="w-28 shrink-0 text-[var(--text-muted)]">Organisation ID</dt>
						<dd class="truncate font-mono text-xs text-[var(--text-primary)]">
							{data.orgIdForDisplay}
						</dd>
					</div>
				</dl>
				<p class="mb-4 text-[11px] text-[var(--text-muted)]">
					The organisation ID is only visible to owners.
				</p>
			{/if}
			<p class="mb-4 text-[11px] text-[var(--text-muted)]">The logo appears on your invoices.</p>
			{#if canManage}
				<form
					method="POST"
					action="?/updateOrg"
					use:enhance
					class="flex flex-col gap-3 sm:flex-row"
				>
					<input
						name="name"
						required
						value={data.org.name}
						placeholder="Organisation name"
						class="flex-1 rounded-xl border border-[var(--border)] bg-white px-3 py-2.5 text-sm text-[var(--text-primary)]"
					/>
					<button
						type="submit"
						class="rounded-xl bg-[var(--brand)] px-4 py-2.5 text-sm font-semibold text-white hover:opacity-95"
						>Save</button
					>
				</form>
				<form
					method="POST"
					action="?/uploadLogo"
					use:enhance
					enctype="multipart/form-data"
					class="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center"
				>
					<input
						name="logo"
						type="file"
						accept="image/*"
						class="flex-1 text-sm text-[var(--text-secondary)]"
					/>
					<button
						type="submit"
						class="rounded-xl border border-[var(--border)] px-4 py-2.5 text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--surface)]"
						>Upload logo</button
					>
				</form>
			{/if}
		{:else}
			<p class="text-sm text-[var(--text-muted)]">No organisation linked yet.</p>
		{/if}
	</div>
	<div class="rounded-2xl border border-[var(--border)] bg-white p-6" data-tour="replay-tours">
		<h2 class="mb-1 text-sm font-semibold text-[var(--text-primary)]">Page tours</h2>
		<p class="mb-4 text-xs text-[var(--text-muted)]">
			Short guided tours explain each page on your first visit. Reset them here to watch again.
		</p>
		{#if replayNotice}
			<p class="mb-3 text-sm font-medium text-emerald-700">{replayNotice}</p>
		{/if}
		<button
			type="button"
			onclick={replayTours}
			disabled={replaying}
			class="rounded-xl border border-[var(--border)] px-4 py-2.5 text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--surface)] disabled:opacity-60"
		>
			{replaying ? 'Resetting…' : 'Replay all page tours'}
		</button>
	</div>
</div>
