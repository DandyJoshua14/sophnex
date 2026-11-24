<script lang="ts">
	import { enhance } from '$app/forms';

	let { form } = $props();
	let pending = $state(false);
	let resending = $state(false);
	let showPassword = $state(false);
</script>

<svelte:head>
	<title>Sign up</title>
</svelte:head>

<div class="flex min-h-screen items-center justify-center bg-[var(--surface)] p-4">
	<div class="w-full max-w-md">
		<div
			class="rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)] p-8 shadow-[var(--shadow-lg)]"
		>
			<h1 class="text-center text-xl font-semibold text-[var(--text-primary)]">Create account</h1>
			<p class="mt-1 text-center text-sm text-[var(--text-muted)]">
				Sign up with email and password. You'll verify your email, then create your organisation
				from the dashboard.
			</p>

			{#if form?.error}
				<div class="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-800" role="alert">
					{form.error}
				</div>
			{/if}

			{#if form?.emailed}
				<div class="mt-6 rounded-xl border border-emerald-200 bg-emerald-50 p-5 text-center">
					<p class="text-sm font-semibold text-emerald-800">Check your inbox</p>
					<p class="mt-1 text-sm text-emerald-700">
						We sent a verification link to <strong>{form.email}</strong>. Click it, then sign in to
						create your organisation.
					</p>
					{#if form?.resent}
						<p class="mt-2 text-sm font-medium text-emerald-800">Verification email resent.</p>
					{/if}
					<form
						method="POST"
						action="?/resend"
						use:enhance={() => {
							resending = true;
							return async ({ update }) => {
								await update();
								resending = false;
							};
						}}
						class="mt-4"
					>
						<input type="hidden" name="email" value={form.email} />
						<button
							type="submit"
							disabled={resending}
							class="w-full rounded-lg border border-emerald-300 bg-white px-4 py-2.5 text-sm font-semibold text-emerald-800 transition-[var(--transition)] hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-60"
						>
							{resending ? 'Resending…' : "Didn't get it? Resend email"}
						</button>
					</form>
				</div>
			{:else}
				<form
					method="POST"
					action="?/signup"
					use:enhance={() => {
						pending = true;
						return async ({ update }) => {
							await update();
							pending = false;
						};
					}}
					class="mt-6 space-y-4"
				>
					<div>
						<label
							for="full_name"
							class="mb-1 block text-sm font-medium text-[var(--text-secondary)]">Full name</label
						>
						<input
							id="full_name"
							name="full_name"
							type="text"
							autocomplete="name"
							required
							class="w-full rounded-lg border border-[var(--border)] bg-white px-3 py-2.5 text-[var(--text-primary)] shadow-[var(--shadow-sm)] focus:border-[var(--brand)] focus:ring-2 focus:ring-[var(--brand)]/20 focus:outline-none"
						/>
					</div>
					<div>
						<label for="email" class="mb-1 block text-sm font-medium text-[var(--text-secondary)]"
							>Email</label
						>
						<input
							id="email"
							name="email"
							type="email"
							autocomplete="email"
							required
							class="w-full rounded-lg border border-[var(--border)] bg-white px-3 py-2.5 text-[var(--text-primary)] shadow-[var(--shadow-sm)] focus:border-[var(--brand)] focus:ring-2 focus:ring-[var(--brand)]/20 focus:outline-none"
						/>
					</div>
					<div>
						<label
							for="password"
							class="mb-1 block text-sm font-medium text-[var(--text-secondary)]">Password</label
						>
						<div class="relative">
							<input
								id="password"
								name="password"
								type={showPassword ? 'text' : 'password'}
								autocomplete="new-password"
								required
								minlength="8"
								disabled={pending}
								class="w-full rounded-lg border border-[var(--border)] bg-white py-2.5 pr-10 pl-3 text-[var(--text-primary)] shadow-[var(--shadow-sm)] transition-[var(--transition)] focus:border-[var(--brand)] focus:ring-2 focus:ring-[var(--brand)]/20 focus:outline-none disabled:opacity-60"
							/>
							<button
								type="button"
								onclick={() => (showPassword = !showPassword)}
								class="absolute top-1/2 right-2 -translate-y-1/2 rounded p-1.5 text-[var(--text-muted)] transition-[var(--transition)] hover:bg-[var(--brand-muted)] hover:text-[var(--text-primary)]"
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
						<p class="mt-1 text-xs text-[var(--text-muted)]">Minimum 8 characters.</p>
					</div>
					<button
						type="submit"
						disabled={pending}
						class="w-full rounded-lg px-4 py-2.5 text-sm font-semibold text-white shadow-[var(--shadow)] transition-[var(--transition)] hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-60"
						style="background: linear-gradient(135deg, var(--brand) 0%, var(--brand-light) 100%);"
					>
						{pending ? 'Creating account…' : 'Sign up'}
					</button>
				</form>
			{/if}

			<p class="mt-4 text-center text-sm text-[var(--text-muted)]">
				Already have an account?
				<a href="/login" class="font-medium text-[var(--brand)] hover:underline">Sign in</a>
			</p>
		</div>
	</div>
</div>
