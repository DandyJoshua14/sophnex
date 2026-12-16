<script lang="ts">
	let { form } = $props();
	let password = $state('');
	let confirm = $state('');
	let showPassword = $state(false);
	let pending = $state(false);
	let mismatch = $derived(password !== '' && confirm !== '' && password !== confirm);
</script>

<svelte:head>
	<title>Set new password – BizOne</title>
</svelte:head>

<div class="mx-auto flex min-h-[70vh] max-w-md items-center px-4">
	<div class="w-full rounded-2xl border border-[var(--border)] bg-white p-8 shadow-[var(--shadow)]">
		<h1 class="text-xl font-bold text-[var(--text-primary)]">Set a new password</h1>
		<p class="mt-3 text-sm text-[var(--text-secondary)]">
			Choose a new password for your account (at least 8 characters).
		</p>
		{#if form?.error}
			<p class="mt-3 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{form.error}</p>
		{/if}
		<form
			method="POST"
			class="mt-6 space-y-4"
			onsubmit={() => {
				pending = true;
			}}
		>
			<div>
				<label for="rp-password" class="mb-1 block text-sm font-medium text-[var(--text-secondary)]"
					>New password</label
				>
				<div class="relative">
					<input
						id="rp-password"
						name="password"
						type={showPassword ? 'text' : 'password'}
						bind:value={password}
						required
						minlength="8"
						autocomplete="new-password"
						readonly={pending}
						class="w-full rounded-xl border border-[var(--border)] bg-white py-2.5 pr-10 pl-3 text-sm disabled:opacity-60"
					/>
					<button
						type="button"
						onclick={() => (showPassword = !showPassword)}
						class="absolute top-1/2 right-2 -translate-y-1/2 rounded p-1.5 text-[var(--text-muted)] hover:bg-[var(--brand-muted)] hover:text-[var(--text-primary)]"
						aria-label={showPassword ? 'Hide password' : 'Show password'}
						tabindex="-1"
					>
						{#if showPassword}
							<svg
								xmlns="http://www.w3.org/2000/svg"
								class="h-5 w-5"
								fill="none"
								viewBox="0 0 24 24"
								stroke="currentColor"
								stroke-width="1.5"
								><path
									stroke-linecap="round"
									stroke-linejoin="round"
									d="M3.98 8.223A10.477 10.477 0 001.934 12C3.226 16.338 7.244 19.5 12 19.5c4.73 0 8.847-2.902 10.054-7.086.064-.187.064-.374 0-.561C20.846 7.903 16.73 5 12 5M15 12a3 3 0 11-6 0 3 3 0 016 0"
								/></svg
							>
						{:else}
							<svg
								xmlns="http://www.w3.org/2000/svg"
								class="h-5 w-5"
								fill="none"
								viewBox="0 0 24 24"
								stroke="currentColor"
								stroke-width="1.5"
								><path
									stroke-linecap="round"
									stroke-linejoin="round"
									d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z"
								/><path
									stroke-linecap="round"
									stroke-linejoin="round"
									d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
								/></svg
							>
						{/if}
					</button>
				</div>
			</div>
			<div>
				<label for="rp-confirm" class="mb-1 block text-sm font-medium text-[var(--text-secondary)]"
					>Confirm new password</label
				>
				<div class="relative">
					<input
						id="rp-confirm"
						name="confirm"
						type={showPassword ? 'text' : 'password'}
						bind:value={confirm}
						required
						minlength="8"
						autocomplete="new-password"
						readonly={pending}
						class="w-full rounded-xl border border-[var(--border)] bg-white py-2.5 pr-10 pl-3 text-sm disabled:opacity-60"
					/>
					<button
						type="button"
						onclick={() => (showPassword = !showPassword)}
						class="absolute top-1/2 right-2 -translate-y-1/2 rounded p-1.5 text-[var(--text-muted)] hover:bg-[var(--brand-muted)] hover:text-[var(--text-primary)]"
						aria-label={showPassword ? 'Hide password' : 'Show password'}
						tabindex="-1"
					>
						{#if showPassword}
							<svg
								xmlns="http://www.w3.org/2000/svg"
								class="h-5 w-5"
								fill="none"
								viewBox="0 0 24 24"
								stroke="currentColor"
								stroke-width="1.5"
								><path
									stroke-linecap="round"
									stroke-linejoin="round"
									d="M3.98 8.223A10.477 10.477 0 001.934 12C3.226 16.338 7.244 19.5 12 19.5c4.73 0 8.847-2.902 10.054-7.086.064-.187.064-.374 0-.561C20.846 7.903 16.73 5 12 5M15 12a3 3 0 11-6 0 3 3 0 016 0"
								/></svg
							>
						{:else}
							<svg
								xmlns="http://www.w3.org/2000/svg"
								class="h-5 w-5"
								fill="none"
								viewBox="0 0 24 24"
								stroke="currentColor"
								stroke-width="1.5"
								><path
									stroke-linecap="round"
									stroke-linejoin="round"
									d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0 8.573-3.007 9.963 7.178z"
								/><path
									stroke-linecap="round"
									stroke-linejoin="round"
									d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
								/></svg
							>
						{/if}
					</button>
				</div>
				{#if mismatch}
					<p class="mt-1 text-xs text-red-600">Passwords do not match.</p>
				{/if}
			</div>
			<button
				type="submit"
				disabled={pending || mismatch || !password || !confirm}
				class="w-full rounded-xl bg-[var(--brand)] px-4 py-2.5 text-sm font-semibold text-white hover:opacity-95 disabled:opacity-60"
			>
				{pending ? 'Saving…' : 'Set new password'}
			</button>
		</form>
	</div>
</div>
