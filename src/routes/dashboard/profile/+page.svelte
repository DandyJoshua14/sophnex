<script lang="ts">
	import { enhance } from '$app/forms';
	import { invalidateAll } from '$app/navigation';
	import { resetAllTours } from '$lib/onboarding/tour-state';

	let { data, form } = $props();
	let canManage = $derived(data.orgRole === 'owner' || data.orgRole === 'admin');
	let replaying = $state(false);
	let replayNotice = $state<string | null>(null);

	// Banking details (owner-set, shown on invoices when no virtual
	// terminal is assigned). Verify resolves the holder name via Paystack.
	let bankCode = $state(data.org?.bank_code ?? '');
	let bankNumber = $state(data.org?.bank_account_number ?? '');
	let resolvedName = $state(data.org?.bank_account_name ?? '');
	let verifying = $state(false);
	let verifyError = $state('');
	const selectedBankName = $derived(
		(data.banks ?? []).find((b: { code: string }) => b.code === bankCode)?.name ?? ''
	);

	async function verifyAccount() {
		verifyError = '';
		resolvedName = '';
		if (!bankCode || !/^\d{10}$/.test(bankNumber.trim())) {
			verifyError = 'Select a bank and enter a 10-digit account number first.';
			return;
		}
		verifying = true;
		try {
			const res = await fetch(
				`/api/paystack/resolve-account?bank_code=${encodeURIComponent(bankCode)}&account_number=${encodeURIComponent(bankNumber.trim())}`
			);
			const body = await res.json().catch(() => ({}));
			if (!res.ok) throw new Error(body.error || 'Verification failed.');
			resolvedName = body.account_name ?? '';
		} catch (e) {
			verifyError = e instanceof Error ? e.message : 'Verification failed.';
		} finally {
			verifying = false;
		}
	}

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
			Organisation details are set when the organisation is created and can't be changed afterwards.
			Only owners can view the organisation ID.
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
					{#if data.org.default_phone_number}
						<p class="text-xs text-[var(--text-muted)]">
							Default WhatsApp: {data.org.default_phone_number}
						</p>
					{/if}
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
			<p class="mb-4 text-[11px] text-[var(--text-muted)]">
				{#if canManage}Owners and admins can update the logo. The logo appears on your invoices.{:else}The
					logo appears on your invoices.{/if}
			</p>
			{#if canManage}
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
	{#if data.org}
		<div class="rounded-2xl border border-[var(--border)] bg-white p-6" data-tour="banking">
			<h2 class="mb-1 text-sm font-semibold text-[var(--text-primary)]">Banking details</h2>
			<p class="mb-4 text-xs text-[var(--text-muted)]">
				Shown on invoices that aren't assigned a virtual terminal. Only the organisation owner can
				change these.
			</p>
			{#if data.org.bank_account_number}
				<dl class="mb-4 space-y-2 text-sm">
					<div class="flex gap-3">
						<dt class="w-28 shrink-0 text-[var(--text-muted)]">Bank</dt>
						<dd class="text-[var(--text-primary)]">
							{data.org.bank_name ?? data.org.bank_code ?? '—'}
						</dd>
					</div>
					<div class="flex gap-3">
						<dt class="w-28 shrink-0 text-[var(--text-muted)]">Account number</dt>
						<dd class="font-mono text-[var(--text-primary)]">{data.org.bank_account_number}</dd>
					</div>
					{#if data.org.bank_account_name}
						<div class="flex gap-3">
							<dt class="w-28 shrink-0 text-[var(--text-muted)]">Account name</dt>
							<dd class="text-[var(--text-primary)]">{data.org.bank_account_name}</dd>
						</div>
					{/if}
				</dl>
			{:else}
				<p class="mb-4 text-sm text-[var(--text-muted)]">No banking details saved yet.</p>
			{/if}
			{#if data.isOwner}
				<form method="POST" action="?/updateBanking" use:enhance class="space-y-3">
					<div>
						<label
							for="bank-code"
							class="mb-1 block text-sm font-medium text-[var(--text-secondary)]">Bank</label
						>
						<select
							id="bank-code"
							name="bank_code"
							bind:value={bankCode}
							onchange={() => (resolvedName = '')}
							disabled={data.banksUnavailable}
							class="w-full rounded-xl border border-[var(--border)] bg-white px-3 py-2.5 text-sm disabled:opacity-60"
						>
							<option value="">Select a Nigerian bank</option>
							{#each data.banks ?? [] as b (b.code)}
								<option value={b.code}>{b.name}</option>
							{/each}
						</select>
						<input type="hidden" name="bank_name" value={selectedBankName} />
						{#if data.banksUnavailable}
							<p class="mt-1 text-xs text-amber-700">
								Bank list unavailable right now — try again shortly.
							</p>
						{/if}
					</div>
					<div>
						<label
							for="bank-number"
							class="mb-1 block text-sm font-medium text-[var(--text-secondary)]"
							>Account number</label
						>
						<div class="flex gap-2">
							<input
								id="bank-number"
								name="account_number"
								type="text"
								inputmode="numeric"
								maxlength="10"
								bind:value={bankNumber}
								oninput={() => (resolvedName = '')}
								placeholder="10-digit account number"
								class="flex-1 rounded-xl border border-[var(--border)] bg-white px-3 py-2.5 text-sm"
							/>
							<button
								type="button"
								onclick={verifyAccount}
								disabled={verifying || !bankCode || !/^\d{10}$/.test(bankNumber.trim())}
								class="shrink-0 rounded-xl border border-[var(--border)] px-4 py-2 text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--surface)] disabled:opacity-60"
							>
								{verifying ? 'Verifying…' : 'Verify account'}
							</button>
						</div>
						{#if resolvedName}
							<p class="mt-1 text-sm font-medium text-emerald-700">✓ {resolvedName}</p>
						{/if}
						{#if verifyError}
							<p class="mt-1 text-sm text-red-600">{verifyError}</p>
						{/if}
					</div>
					<div class="flex gap-2">
						<button
							type="submit"
							class="rounded-xl bg-[var(--brand)] px-4 py-2.5 text-sm font-semibold text-white hover:opacity-95"
							>Save banking details</button
						>
					</div>
					<p class="text-[11px] text-[var(--text-muted)]">
						Leave both fields empty and save to clear the saved details.
					</p>
				</form>
			{:else}
				<p class="text-xs text-[var(--text-muted)]">
					Only the organisation owner can update banking details.
				</p>
			{/if}
		</div>
	{/if}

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
