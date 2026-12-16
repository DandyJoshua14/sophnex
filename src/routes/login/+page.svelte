<script lang="ts">
	import { page } from '$app/stores';
	import { goto } from '$app/navigation';

	let { data } = $props();
	let email = $state('');
	let password = $state('');
	let showPassword = $state(false);
	let loading = $state(false);
	let message = $state<{ type: 'success' | 'error'; text: string } | null>(null);

	$effect(() => {
		if (data?.error === 'no-access')
			message = { type: 'error', text: 'You do not have access to this system.' };
		else if (data?.error) message = { type: 'error', text: data.error };
		else if (data?.notice) message = { type: 'success', text: data.notice };
	});

	async function handleSubmit(e: SubmitEvent) {
		e.preventDefault();
		message = null;
		loading = true;
		const supabase = (await import('$lib/supabase/client')).createClient();
		const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
		loading = false;
		if (error) {
			message = { type: 'error', text: error.message };
			return;
		}
		// Redirect by role is done in +page.server.ts on next load; go to root to get correct dashboard
		goto($page.url.searchParams.get('redirect') || '/', { replaceState: true });
	}
</script>

<svelte:head>
	<title>Log in – BizOne</title>
</svelte:head>

<div class="flex min-h-screen items-center justify-center bg-[var(--surface)] p-4">
	<div class="w-full max-w-md">
		<div
			class="rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)] p-8 shadow-[var(--shadow-lg)]"
		>
			<h1 class="text-center text-xl font-semibold text-[var(--text-primary)]">Sign in</h1>
			<p class="mt-1 text-center text-sm text-[var(--text-muted)]">Welcome back</p>

			<form onsubmit={handleSubmit} class="mt-6 space-y-4">
				<div>
					<label for="email" class="mb-1 block text-sm font-medium text-[var(--text-secondary)]"
						>Email</label
					>
					<input
						id="email"
						type="email"
						autocomplete="email"
						required
						bind:value={email}
						disabled={loading}
						class="w-full rounded-lg border border-[var(--border)] bg-white px-3 py-2.5 text-[var(--text-primary)] shadow-[var(--shadow-sm)] transition-[var(--transition)] focus:border-[var(--brand)] focus:ring-2 focus:ring-[var(--brand)]/20 focus:outline-none disabled:opacity-60"
					/>
				</div>
				<div>
					<label for="password" class="mb-1 block text-sm font-medium text-[var(--text-secondary)]"
						>Password</label
					>
					<div class="relative">
						<input
							id="password"
							type={showPassword ? 'text' : 'password'}
							autocomplete="current-password"
							required
							bind:value={password}
							disabled={loading}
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
				</div>
				{#if message}
					<div
						class="rounded-lg p-3 text-sm {message.type === 'error'
							? 'bg-red-50 text-red-800'
							: 'bg-emerald-50 text-emerald-800'}"
						role="alert"
					>
						{message.text}
					</div>
				{/if}
				<button
					type="submit"
					disabled={loading}
					class="w-full rounded-lg bg-[var(--brand)] px-4 py-2.5 text-sm font-semibold text-white shadow-[var(--shadow)] transition-[var(--transition)] hover:opacity-95 disabled:opacity-60"
					style="background: linear-gradient(135deg, var(--brand) 0%, var(--brand-light) 100%);"
				>
					{loading ? 'Signing in…' : 'Sign in'}
				</button>
			</form>

			<p class="mt-4 text-center text-sm text-[var(--text-muted)]">
				<a href="/forgot-password" class="font-medium text-[var(--brand)] hover:underline"
					>Forgot password?</a
				>
			</p>
			<p class="mt-2 text-center text-sm text-[var(--text-muted)]">
				No account yet?
				<a href="/signup" class="font-medium text-[var(--brand)] hover:underline">Sign up</a>
			</p>
		</div>
	</div>
</div>
