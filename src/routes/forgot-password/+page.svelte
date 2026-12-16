<script lang="ts">
	import { enhance } from '$app/forms';

	let { form } = $props();
	let email = $state((form as { email?: string } | null)?.email ?? '');
	let code = $state('');
	// Independent loading flags per action: a resend in flight must never
	// freeze the Verify button (and vice versa).
	let sendPending = $state(false);
	let verifyPending = $state(false);
	let timedOut = $state(false);
	const sent = $derived(form?.sent === true);
	// Accept whatever length this Supabase project issues (6 default, 8 common).
	const codeValid = $derived(/^\d{6,10}$/.test(code.trim()));

	// The Supabase Auth call can hang when the mail pipeline is slow.
	// Bound every submit to 25s: on timeout we release the UI with a clear
	// message; a late server response still applies normally underneath.
	function enhanceWithTimeout(kind: 'send' | 'verify') {
		if (kind === 'send') sendPending = true;
		else verifyPending = true;
		timedOut = false;
		const timer = setTimeout(() => {
			if (kind === 'send') sendPending = false;
			else verifyPending = false;
			timedOut = true;
		}, 25000);
		return async ({ update }: { update: () => Promise<void> }) => {
			clearTimeout(timer);
			if (kind === 'send') sendPending = false;
			else verifyPending = false;
			await update();
		};
	}
	const enhanceSend = () => enhanceWithTimeout('send');
	const enhanceVerify = () => enhanceWithTimeout('verify');

	// Resend cooldown: protects Supabase's per-email rate limits (hammering
	// the button is a common cause of delayed/failed codes). Driven ONLY by
	// successful sends (emailedAt) — verify attempts never touch it. The
	// ticking interval is independent of form updates and cleared only on
	// unmount, so a failed verify can never freeze the countdown mid-way.
	let cooldown = $state(0);
	let cooldownTimer: ReturnType<typeof setInterval> | null = null;
	let lastEmailedAt = $state(0);
	function startCooldown(seconds = 60) {
		cooldown = seconds;
		if (cooldownTimer) clearInterval(cooldownTimer);
		cooldownTimer = setInterval(() => {
			cooldown -= 1;
			if (cooldown <= 0 && cooldownTimer) {
				clearInterval(cooldownTimer);
				cooldownTimer = null;
			}
		}, 1000);
	}
	$effect(() => {
		const stamp = (form as { emailedAt?: number } | null)?.emailedAt;
		if (typeof stamp === 'number' && stamp !== lastEmailedAt) {
			lastEmailedAt = stamp;
			startCooldown();
		}
	});
	$effect(() => {
		return () => {
			if (cooldownTimer) clearInterval(cooldownTimer);
		};
	});
</script>

<svelte:head>
	<title>Forgot password – BizOne</title>
</svelte:head>

<div class="mx-auto flex min-h-[70vh] max-w-md items-center px-4">
	<div class="w-full rounded-2xl border border-[var(--border)] bg-white p-8 shadow-[var(--shadow)]">
		<h1 class="text-xl font-bold text-[var(--text-primary)]">Forgot password</h1>
		{#if !sent}
			<p class="mt-3 text-sm text-[var(--text-secondary)]">
				Enter your account email. We'll send a verification code — enter it here to prove it's
				yours, then set a new password. No links to click.
			</p>
			{#if form?.error}
				<p class="mt-3 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{form.error}</p>
			{/if}
			{#if timedOut}
				<p class="mt-3 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
					Taking too long — the email service may be slow. Wait a minute, check your inbox, then try
					again.
				</p>
			{/if}
			<form method="POST" action="?/send" class="mt-6 space-y-4" use:enhance={enhanceSend}>
				<div>
					<label for="fp-email" class="mb-1 block text-sm font-medium text-[var(--text-secondary)]"
						>Email</label
					>
					<input
						id="fp-email"
						name="email"
						type="email"
						required
						bind:value={email}
						autocomplete="email"
						class="w-full rounded-xl border border-[var(--border)] bg-white px-3 py-2.5 text-sm"
					/>
				</div>
				<button
					type="submit"
					disabled={sendPending || !email.trim()}
					class="w-full rounded-xl bg-[var(--brand)] px-4 py-2.5 text-sm font-semibold text-white hover:opacity-95 disabled:opacity-60"
				>
					{sendPending ? 'Sending…' : 'Send verification code'}
				</button>
			</form>
		{:else}
			<p class="mt-3 text-sm text-[var(--text-secondary)]">
				We sent a verification code to <strong>{form?.email ?? email}</strong>. Enter it below (it
				can take a minute to arrive — check spam if you don't see it).
			</p>
			{#if form?.error}
				<p class="mt-3 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{form.error}</p>
			{/if}
			{#if timedOut}
				<p class="mt-3 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
					Taking too long — the email service may be slow. Wait a minute, check your inbox, then try
					again or use Resend below.
				</p>
			{/if}
			<form method="POST" action="?/verify" class="mt-6 space-y-4" use:enhance={enhanceVerify}>
				<input type="hidden" name="email" value={form?.email ?? email} />
				<div>
					<label for="fp-code" class="mb-1 block text-sm font-medium text-[var(--text-secondary)]"
						>Verification code</label
					>
					<input
						id="fp-code"
						name="code"
						type="text"
						required
						bind:value={code}
						inputmode="numeric"
						maxlength="10"
						autocomplete="one-time-code"
						placeholder="123456"
						class="w-full rounded-xl border border-[var(--border)] bg-white px-3 py-2.5 text-center font-mono text-xl tracking-[0.5em] disabled:opacity-60"
					/>
				</div>
				<button
					type="submit"
					disabled={!codeValid || verifyPending}
					class="w-full rounded-xl bg-[var(--brand)] px-4 py-2.5 text-sm font-semibold text-white hover:opacity-95 disabled:opacity-60"
				>
					{verifyPending ? 'Verifying…' : 'Verify code'}
				</button>
			</form>
			<form method="POST" action="?/send" class="mt-3 text-center" use:enhance={enhanceSend}>
				<input type="hidden" name="email" value={form?.email ?? email} />
				<button
					type="submit"
					disabled={cooldown > 0 || sendPending}
					onclick={() => {
						// A resend invalidates the previous code server-side,
						// so drop any stale input immediately.
						code = '';
					}}
					class="text-sm font-medium text-[var(--brand)] hover:underline disabled:cursor-not-allowed disabled:no-underline disabled:opacity-50"
				>
					{sendPending ? 'Sending…' : cooldown > 0 ? `Resend code in ${cooldown}s` : 'Resend code'}
				</button>
			</form>
		{/if}
		<p class="mt-4 text-center text-sm text-[var(--text-muted)]">
			<a href="/login" class="font-medium text-[var(--brand)] hover:underline">Back to sign in</a>
		</p>
	</div>
</div>
