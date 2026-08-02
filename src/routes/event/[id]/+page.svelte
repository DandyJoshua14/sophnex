<script lang="ts">
	import { enhance } from '$app/forms';
	import { page } from '$app/stores';
	import { onMount } from 'svelte';
	let { data, form } = $props();
	let selectedTicket = $state('');
	let submitting = $state(false);
	let showSuccess = $state(false);
	let paying = $state(false);
	let pendingEmail = $state('');
	let verifying = $state(false);

	let event = $derived(data.event);
	let themeColour = $derived(event.theme_colour);
	let ticketTypes = $derived((event.ticket_types ?? []).filter((t: { active: boolean }) => t.active));
	let isPaid = $derived(ticketTypes.some((t: { price: number }) => t.price > 0));

	// For paid tickets: show success if returning from payment verify
	let paidSuccess = $derived(data.paymentStatus === 'success' && data.successRegistration);

	let selectedTicketObj = $derived(ticketTypes.find((t: { id: string }) => t.id === selectedTicket));
	let showPayButton = $derived(selectedTicketObj && selectedTicketObj.price > 0);

	function getRemaining(ticket: { capacity: number | null; sold_count: number }) {
		if (!ticket.capacity) return null;
		return ticket.capacity - ticket.sold_count;
	}

	function isSoldOut(ticket: { capacity: number | null; sold_count: number }) {
		if (!ticket.capacity) return false;
		return ticket.sold_count >= ticket.capacity;
	}

	function formatTime(t: string) {
		const [h, m] = t.split(':').map(Number);
		return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`;
	}

	function initPaystackPop(accessCode: string, email: string, amount: number, reference: string) {
		const handler = (window as any).PaystackPop?.setup({
			key: "pk_test_96a7912fcb12f511f66ae8548ad8f61a2e1a3515",
			email,
			amount: amount * 100,
			currency: 'NGN',
			ref: reference,
			access_code: accessCode,
			onSuccess: (transaction: any) => {
				verifying = true;
				window.location.href = `/api/events/paystack/verify?ref=${transaction.reference}`;
			},
			onClose: () => {
				if (!verifying) {
					paying = false;
				}
			}
		});
		handler.openIframe();
	}

	onMount(() => {
		// Check for payment result in URL
		const paymentResult = $page.url.searchParams.get('payment');
		if (paymentResult === 'success') {
			showSuccess = true;
		}
	});

	$effect(() => {
		if (form?.needsPayment && form?.accessCode) {
			paying = true;
			initPaystackPop(
				form.accessCode,
				pendingEmail || ((form as any).pendingEmail ?? ''),
				form.amount ?? 0,
				form.reference ?? ''
			);
		}
		if (form?.success) {
			setTimeout(() => { showSuccess = true; }, 100);
		}
		if (form?.error) {
			paying = false;
		}
	});
</script>

<svelte:head>
	<title>{event.title} – Register</title>
	<meta property="og:title" content={event.title} />
	{#if event.description}
		<meta property="og:description" content={event.description.slice(0, 160)} />
	{/if}
	{#if event.flyer_url}
		<meta property="og:image" content={event.flyer_url} />
	{/if}
	<script src="https://js.paystack.co/v1/inline.js"></script>
</svelte:head>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="event-page min-h-screen overflow-hidden" style="--theme: {themeColour}; --theme-light: {themeColour}18; --theme-medium: {themeColour}40;">
	<!-- Animated background blobs -->
	<div class="pointer-events-none fixed inset-0 overflow-hidden">
		<div class="blob blob-1" style="background: {themeColour}12;"></div>
		<div class="blob blob-2" style="background: {themeColour}0a;"></div>
		<div class="blob blob-3" style="background: {themeColour}08;"></div>
	</div>

	<!-- Header bar -->
	<div class="event-header sticky top-0 z-50 backdrop-blur-md" style="background: {themeColour}f0; box-shadow: 0 4px 30px {themeColour}30;">
		<div class="mx-auto flex max-w-2xl items-center justify-between px-4 py-3">
			<span class="text-sm font-bold tracking-wide text-white/95">Sophnex One</span>
			<span class="rounded-full bg-white/15 px-3 py-1 text-xs font-medium text-white/80 backdrop-blur-sm">Register</span>
		</div>
	</div>

	<div class="mx-auto max-w-2xl px-4 py-8">
		{#if paying && !verifying}
			<!-- ═══ Waiting for payment ═══ -->
			<div class="flex flex-col items-center justify-center py-20">
				<div class="relative">
					<div class="h-16 w-16 animate-spin rounded-full border-4 border-gray-200" style="border-top-color: {themeColour};"></div>
					<div class="absolute inset-0 flex items-center justify-center">
						<svg class="h-6 w-6" style="color: {themeColour};" fill="none" stroke="currentColor" viewBox="0 0 24 24">
							<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
						</svg>
					</div>
				</div>
				<p class="mt-6 text-lg font-semibold text-gray-900">Complete your payment</p>
				<p class="mt-2 text-sm text-gray-500">A Paystack payment window has opened. Complete the payment to finish registration.</p>
				<button type="button" onclick={() => { paying = false; }} class="mt-6 rounded-xl border border-gray-200 bg-white px-6 py-2.5 text-sm font-medium text-gray-600 hover:bg-gray-50 transition-colors">
					Cancel
				</button>
			</div>
		{:else if verifying}
			<!-- ═══ Verifying payment ═══ -->
			<div class="flex flex-col items-center justify-center py-20">
				<div class="relative">
					<div class="h-16 w-16 animate-spin rounded-full border-4 border-gray-200" style="border-top-color: #10b981;"></div>
					<div class="absolute inset-0 flex items-center justify-center">
						<svg class="h-6 w-6 text-emerald-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
							<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7" />
						</svg>
					</div>
				</div>
				<p class="mt-6 text-lg font-semibold text-gray-900">Verifying your payment</p>
				<p class="mt-2 text-sm text-gray-500">Please wait while we confirm your payment...</p>
			</div>
		{:else if showSuccess && (form?.success || paidSuccess)}
			<!-- ═══ Success state ═══ -->
			<div class="success-card animate-success-in rounded-3xl border bg-white p-8 text-center" style="border-color: {themeColour}20; box-shadow: 0 20px 60px {themeColour}15;">
				<!-- Confetti dots -->
				<div class="pointer-events-none absolute inset-0 overflow-hidden rounded-3xl">
					{#each Array(12) as _, i}
						<div class="confetti-dot" style="
							left: {10 + Math.random() * 80}%;
							top: {10 + Math.random() * 80}%;
							animation-delay: {i * 0.08}s;
							background: {['#ff6b6b', '#feca57', '#48dbfb', '#ff9ff3', '#54a0ff', '#5f27cd', '#01a3a4', '#f368e0'][i % 8]};
						"></div>
					{/each}
				</div>

				<div class="relative">
					<div class="mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-full animate-check-bounce" style="background: {themeColour}15;">
						<svg class="h-10 w-10 animate-check-draw" style="color: {themeColour};" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24">
							<path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" class="check-path" />
						</svg>
					</div>

					<h2 class="text-2xl font-bold text-gray-900 animate-fade-up">Registration {form?.waitlisted ? 'Waitlisted' : 'Confirmed'}!</h2>
					{#if form?.waitlisted}
						<p class="mt-2 text-sm text-gray-500 animate-fade-up-delay">You're on the waitlist. We'll notify you if a spot opens up.</p>
					{:else}
						<p class="mt-2 text-sm text-gray-500 animate-fade-up-delay">A confirmation email has been sent to <strong class="text-gray-700">{form?.registration?.email ?? paidSuccess?.email ?? ''}</strong></p>
					{/if}

					<div class="mt-7 rounded-2xl p-5 animate-slide-up" style="background: {themeColour}08; border: 1px solid {themeColour}15;">
						<p class="text-xs font-medium uppercase tracking-wider text-gray-400 mb-2">Your Check-in Code</p>
						<p class="text-3xl font-black font-mono tracking-[0.3em] animate-pulse-glow" style="color: {themeColour}; text-shadow: 0 0 20px {themeColour}30;">{form?.registration?.check_in_code ?? paidSuccess?.check_in_code ?? ''}</p>
						<p class="mt-2 text-xs text-gray-400">Show this at the event entrance</p>
					</div>

					<div class="mt-6 rounded-2xl bg-gray-50 p-5 text-left animate-slide-up-delay">
						<h3 class="text-sm font-bold text-gray-900">{event.title}</h3>
						<p class="mt-1.5 text-xs text-gray-500">
							{new Date(event.event_date + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
							at {formatTime(event.event_time)}
						</p>
						{#if event.venue_name}
							<p class="mt-1 text-xs text-gray-500">{event.venue_name}{event.venue_address ? `, ${event.venue_address}` : ''}</p>
						{/if}
					</div>
				</div>
			</div>
		{:else}
			<!-- ═══ Event flyer ═══ -->
			{#if event.flyer_url}
				<div class="flyer-wrapper mb-7 animate-fade-down">
					<img src={event.flyer_url} alt={event.title} class="flyer-img w-full rounded-3xl object-cover" />
					<div class="flyer-shine"></div>
				</div>
			{/if}

			<!-- ═══ Event info ═══ -->
			<div class="mb-8 animate-fade-up">
				<h1 class="text-3xl font-extrabold tracking-tight text-gray-900">{event.title}</h1>
				<div class="mt-4 flex flex-wrap gap-3 text-sm text-gray-500">
					<span class="info-pill inline-flex items-center gap-1.5 rounded-full px-3 py-1.5" style="background: {themeColour}0a; color: {themeColour};">
						<svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
						{new Date(event.event_date + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}
					</span>
					<span class="info-pill inline-flex items-center gap-1.5 rounded-full px-3 py-1.5" style="background: {themeColour}0a; color: {themeColour};">
						<svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
						{formatTime(event.event_time)}{event.event_end_time ? ` – ${formatTime(event.event_end_time)}` : ''}
					</span>
					{#if event.venue_name}
						<span class="info-pill inline-flex items-center gap-1.5 rounded-full px-3 py-1.5" style="background: {themeColour}0a; color: {themeColour};">
							<svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" /><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
							{event.venue_name}
						</span>
					{/if}
				</div>
				{#if event.description}
					<p class="mt-5 text-sm leading-relaxed text-gray-600 whitespace-pre-wrap">{event.description}</p>
				{/if}
			</div>

			<!-- ═══ Registration form ═══ -->
			{#if form?.error}
				<div class="mb-4 animate-shake rounded-2xl bg-red-50 px-5 py-3 text-sm font-medium text-red-600" style="border: 1px solid #fecaca;">
					{form.error}
				</div>
			{/if}

			{#if $page.url.searchParams.get('payment') === 'failed'}
				<div class="mb-4 animate-shake rounded-2xl bg-amber-50 px-5 py-3 text-sm font-medium text-amber-700" style="border: 1px solid #fde68a;">
					Payment was not completed. You can try again below.
				</div>
			{/if}

			<form
				method="POST"
				action="?/register"
				use:enhance={() => {
					submitting = true;
					// Capture email before submission for Paystack
					const emailInput = document.getElementById('email') as HTMLInputElement;
					if (emailInput) pendingEmail = emailInput.value;
					return async ({ update }) => {
						await update();
						submitting = false;
					};
				}}
				class="form-card animate-slide-up rounded-3xl border bg-white p-7 space-y-6"
				style="border-color: {themeColour}15; box-shadow: 0 8px 40px {themeColour}08;"
			>
				<div class="flex items-center justify-between">
					<h2 class="text-xl font-bold text-gray-900">Register</h2>
					{#if isPaid}
						<span class="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-xs font-medium text-amber-700">
							<svg class="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
							Paid Event
						</span>
					{/if}
				</div>

				<!-- Ticket selection -->
				<div>
					<label class="mb-3 block text-sm font-semibold text-gray-700">Select Ticket *</label>
					<div class="space-y-3">
						{#each ticketTypes as ticket, idx}
							{@const remaining = getRemaining(ticket)}
							{@const soldOut = isSoldOut(ticket)}
							<label
								class="ticket-card group relative flex items-center gap-4 rounded-2xl border-2 p-5 transition-all duration-300 cursor-pointer animate-stagger-{idx + 1} {soldOut ? 'opacity-40 cursor-not-allowed border-gray-200 bg-gray-50' : 'border-gray-200 bg-white hover:border-gray-300 hover:shadow-md'} {selectedTicket === ticket.id ? 'selected border-transparent bg-gray-50 shadow-lg scale-[1.01]' : ''}"
								style={selectedTicket === ticket.id ? `border-color: ${themeColour}40; box-shadow: 0 8px 30px ${themeColour}15;` : ''}
							>
								<input
									type="radio"
									name="ticket_type_id"
									value={ticket.id}
									bind:group={selectedTicket}
									disabled={soldOut}
									required
									class="sr-only"
								/>
								<!-- Custom radio -->
								<div class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 transition-all duration-300 {selectedTicket === ticket.id ? 'border-transparent' : soldOut ? 'border-gray-300' : 'border-gray-300 group-hover:border-gray-400'}" style={selectedTicket === ticket.id ? `background: ${themeColour}; border-color: ${themeColour};` : ''}>
									{#if selectedTicket === ticket.id}
										<svg class="h-3.5 w-3.5 text-white" fill="currentColor" viewBox="0 0 20 20"><path d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" /></svg>
									{/if}
								</div>
								<div class="flex-1">
									<div class="flex items-center justify-between">
										<span class="text-sm font-bold text-gray-900">{ticket.name}</span>
										<span class="text-base font-black" style="color: {themeColour};">
											{ticket.price > 0 ? `₦${ticket.price.toLocaleString()}` : 'Free'}
										</span>
									</div>
									{#if soldOut}
										<span class="mt-0.5 inline-flex items-center gap-1 text-xs font-semibold text-red-500">
											<span class="h-1.5 w-1.5 rounded-full bg-red-400"></span> Sold out
										</span>
									{:else if remaining !== null}
										<span class="mt-0.5 inline-flex items-center gap-1.5 text-xs {remaining <= 5 ? 'font-semibold text-amber-600' : 'text-gray-400'}">
											<span class="relative flex h-2 w-2">
												{#if remaining <= 5}
													<span class="absolute inline-flex h-full w-full animate-ping rounded-full opacity-75" style="background: {remaining <= 5 ? '#f59e0b' : themeColour};"></span>
												{/if}
												<span class="relative inline-flex h-2 w-2 rounded-full" style="background: {remaining <= 5 ? '#f59e0b' : themeColour};"></span>
											</span>
											{remaining} spot{remaining !== 1 ? 's' : ''} left
										</span>
									{:else}
										<span class="mt-0.5 text-xs text-gray-400">Unlimited spots</span>
									{/if}
								</div>
							</label>
						{/each}
					</div>
				</div>

				<!-- Form fields -->
				<div class="space-y-4">
					<div class="form-field animate-stagger-4">
						<label for="full_name" class="mb-1.5 block text-sm font-semibold text-gray-700">Full Name *</label>
						<input id="full_name" name="full_name" type="text" required class="input-field w-full rounded-xl border-2 border-gray-200 bg-gray-50/50 px-4 py-3 text-sm text-gray-900 placeholder-gray-400 transition-all duration-300 focus:border-transparent focus:bg-white focus:outline-none focus:ring-2" style="--focus-ring: {themeColour}40;" placeholder="John Doe" />
					</div>

					<div class="form-field animate-stagger-5">
						<label for="email" class="mb-1.5 block text-sm font-semibold text-gray-700">Email *</label>
						<input id="email" name="email" type="email" required class="input-field w-full rounded-xl border-2 border-gray-200 bg-gray-50/50 px-4 py-3 text-sm text-gray-900 placeholder-gray-400 transition-all duration-300 focus:border-transparent focus:bg-white focus:outline-none focus:ring-2" style="--focus-ring: {themeColour}40;" placeholder="you@example.com" />
					</div>

					<div class="form-field animate-stagger-6">
						<label for="phone" class="mb-1.5 block text-sm font-semibold text-gray-700">Phone</label>
						<input id="phone" name="phone" type="tel" class="input-field w-full rounded-xl border-2 border-gray-200 bg-gray-50/50 px-4 py-3 text-sm text-gray-900 placeholder-gray-400 transition-all duration-300 focus:border-transparent focus:bg-white focus:outline-none focus:ring-2" style="--focus-ring: {themeColour}40;" placeholder="+234..." />
					</div>
				</div>

				<!-- Custom fields -->
				{#each event.custom_fields ?? [] as cf, i}
					<div class="form-field animate-stagger-{Math.min(7 + i, 9)}">
						<label for="cf_{cf.id}" class="mb-1.5 block text-sm font-semibold text-gray-700">
							{cf.label}{cf.required ? ' *' : ''}
						</label>
						{#if cf.field_type === 'textarea'}
							<textarea id="cf_{cf.id}" name="cf_{cf.label}" required={cf.required} rows="3" class="input-field w-full rounded-xl border-2 border-gray-200 bg-gray-50/50 px-4 py-3 text-sm text-gray-900 placeholder-gray-400 transition-all duration-300 focus:border-transparent focus:bg-white focus:outline-none focus:ring-2" style="--focus-ring: {themeColour}40;"></textarea>
						{:else if cf.field_type === 'select'}
							<select id="cf_{cf.id}" name="cf_{cf.label}" required={cf.required} class="input-field w-full rounded-xl border-2 border-gray-200 bg-gray-50/50 px-4 py-3 text-sm text-gray-900 transition-all duration-300 focus:border-transparent focus:bg-white focus:outline-none focus:ring-2" style="--focus-ring: {themeColour}40;">
								<option value="">Select...</option>
								{#each (cf.options ?? []) as opt}
									<option value={opt}>{opt}</option>
								{/each}
							</select>
						{:else if cf.field_type === 'checkbox'}
							<label class="flex items-center gap-3 cursor-pointer group">
								<input type="checkbox" id="cf_{cf.id}" name="cf_{cf.label}" class="h-5 w-5 rounded border-gray-300 transition-all duration-200" style="accent-color: {themeColour};" />
								<span class="text-sm text-gray-600 group-hover:text-gray-900 transition-colors">{cf.label}</span>
							</label>
						{:else}
							<input id="cf_{cf.id}" name="cf_{cf.label}" type={cf.field_type === 'phone' ? 'tel' : cf.field_type} required={cf.required} class="input-field w-full rounded-xl border-2 border-gray-200 bg-gray-50/50 px-4 py-3 text-sm text-gray-900 placeholder-gray-400 transition-all duration-300 focus:border-transparent focus:bg-white focus:outline-none focus:ring-2" style="--focus-ring: {themeColour}40;" placeholder={cf.label} />
						{/if}
					</div>
				{/each}

				<!-- Submit button -->
				<div class="pt-2">
					<button
						type="submit"
						disabled={submitting || (ticketTypes.length > 0 && !selectedTicket)}
						class="submit-btn relative w-full overflow-hidden rounded-2xl py-4 text-sm font-bold text-white transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed hover:shadow-xl hover:scale-[1.02] active:scale-[0.98]"
						style="background: linear-gradient(135deg, {themeColour} 0%, {themeColour}dd 100%); box-shadow: 0 8px 30px {themeColour}40;"
					>
						<div class="btn-shimmer"></div>
						<span class="relative z-10">
							{#if submitting}
								<span class="inline-flex items-center gap-2">
									<svg class="h-4 w-4 animate-spin" fill="none" viewBox="0 0 24 24"><circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" /><path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" /></svg>
									{showPayButton ? 'Preparing payment...' : 'Processing...'}
								</span>
							{:else}
								{#if showPayButton}
									<span class="inline-flex items-center gap-2">
										<svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" /></svg>
										Register & Pay ₦{selectedTicketObj?.price.toLocaleString()}
									</span>
								{:else}
									Register
								{/if}
							{/if}
						</span>
					</button>
				</div>

				<p class="text-center text-xs text-gray-400">
					By registering you agree to the event terms. A confirmation email will be sent to your inbox.
				</p>
			</form>

			<!-- Footer -->
			<p class="mt-10 text-center text-xs text-gray-400 animate-fade-in-delay">
				Powered by <strong style="color: {themeColour};">Sophnex One</strong>
			</p>
		{/if}
	</div>
</div>

<style>
	/* ═══ Background blobs ═══ */
	.blob {
		position: absolute;
		border-radius: 50%;
		filter: blur(80px);
		animation: blobFloat 20s ease-in-out infinite;
	}
	.blob-1 { width: 500px; height: 500px; top: -10%; right: -10%; animation-delay: 0s; }
	.blob-2 { width: 400px; height: 400px; bottom: 10%; left: -15%; animation-delay: -7s; }
	.blob-3 { width: 300px; height: 300px; top: 40%; right: 20%; animation-delay: -14s; }

	@keyframes blobFloat {
		0%, 100% { transform: translate(0, 0) scale(1); }
		33% { transform: translate(30px, -30px) scale(1.05); }
		66% { transform: translate(-20px, 20px) scale(0.95); }
	}

	/* ═══ Flyer ═══ */
	.flyer-wrapper {
		position: relative;
		perspective: 1000px;
	}
	.flyer-img {
		transition: transform 0.5s cubic-bezier(0.25, 0.46, 0.45, 0.94), box-shadow 0.5s ease;
		box-shadow: 0 10px 40px rgba(0,0,0,0.12);
	}
	.flyer-wrapper:hover .flyer-img {
		transform: scale(1.02) translateY(-4px);
		box-shadow: 0 20px 60px rgba(0,0,0,0.18);
	}
	.flyer-shine {
		position: absolute;
		inset: 0;
		border-radius: 1.5rem;
		background: linear-gradient(135deg, rgba(255,255,255,0.15) 0%, transparent 50%, rgba(255,255,255,0.05) 100%);
		pointer-events: none;
	}

	/* ═══ Info pills ═══ */
	.info-pill {
		transition: transform 0.2s ease, box-shadow 0.2s ease;
	}
	.info-pill:hover {
		transform: translateY(-1px);
		box-shadow: 0 4px 12px rgba(0,0,0,0.06);
	}

	/* ═══ Ticket card ═══ */
	.ticket-card.selected {
		transform: translateY(-2px);
	}

	/* ═══ Input focus ═══ */
	.input-field:focus {
		box-shadow: 0 0 0 3px var(--focus-ring, rgba(0,0,0,0.08));
	}
	.input-field:hover:not(:focus) {
		border-color: #d1d5db;
	}

	/* ═══ Submit button shimmer ═══ */
	.btn-shimmer {
		position: absolute;
		inset: 0;
		background: linear-gradient(105deg, transparent 40%, rgba(255,255,255,0.2) 45%, rgba(255,255,255,0.3) 50%, rgba(255,255,255,0.2) 55%, transparent 60%);
		background-size: 250% 100%;
		animation: shimmer 3s ease-in-out infinite;
	}
	@keyframes shimmer {
		0% { background-position: 200% 0; }
		100% { background-position: -200% 0; }
	}
	.submit-btn:hover .btn-shimmer {
		animation-duration: 1.5s;
	}

	/* ═══ Animations ═══ */
	@keyframes fadeDown {
		from { opacity: 0; transform: translateY(-20px); }
		to { opacity: 1; transform: translateY(0); }
	}
	@keyframes fadeUp {
		from { opacity: 0; transform: translateY(20px); }
		to { opacity: 1; transform: translateY(0); }
	}
	@keyframes slideUp {
		from { opacity: 0; transform: translateY(40px); }
		to { opacity: 1; transform: translateY(0); }
	}
	@keyframes successIn {
		from { opacity: 0; transform: scale(0.8) translateY(30px); }
		to { opacity: 1; transform: scale(1) translateY(0); }
	}
	@keyframes checkBounce {
		0% { transform: scale(0); }
		50% { transform: scale(1.2); }
		70% { transform: scale(0.9); }
		100% { transform: scale(1); }
	}
	@keyframes checkDraw {
		from { stroke-dasharray: 24; stroke-dashoffset: 24; }
		to { stroke-dasharray: 24; stroke-dashoffset: 0; }
	}
	@keyframes pulseGlow {
		0%, 100% { text-shadow: 0 0 20px currentColor; }
		50% { text-shadow: 0 0 40px currentColor, 0 0 60px currentColor; }
	}
	@keyframes confettiDrop {
		0% { transform: translateY(-10px) rotate(0deg); opacity: 0; }
		20% { opacity: 1; }
		100% { transform: translateY(20px) rotate(360deg); opacity: 0; }
	}
	@keyframes shake {
		0%, 100% { transform: translateX(0); }
		20% { transform: translateX(-8px); }
		40% { transform: translateX(8px); }
		60% { transform: translateX(-4px); }
		80% { transform: translateX(4px); }
	}

	.animate-fade-down { animation: fadeDown 0.6s ease-out both; }
	.animate-fade-up { animation: fadeUp 0.6s ease-out 0.1s both; }
	.animate-slide-up { animation: slideUp 0.7s ease-out 0.2s both; }
	.animate-slide-up-delay { animation: slideUp 0.7s ease-out 0.35s both; }
	.animate-success-in { animation: successIn 0.6s cubic-bezier(0.34, 1.56, 0.64, 1) both; }
	.animate-check-bounce { animation: checkBounce 0.6s ease-out 0.2s both; }
	.animate-check-draw { animation: checkDraw 0.4s ease-out 0.5s both; }
	.animate-pulse-glow { animation: pulseGlow 2s ease-in-out infinite; }
	.animate-fade-in-delay { animation: fadeUp 0.5s ease-out 0.6s both; }
	.animate-shake { animation: shake 0.4s ease-out; }

	.confetti-dot {
		position: absolute;
		width: 6px;
		height: 6px;
		border-radius: 50%;
		animation: confettiDrop 1.2s ease-out both;
	}

	/* Staggered entrance for ticket cards and form fields */
	@keyframes staggerIn {
		from { opacity: 0; transform: translateY(16px); }
		to { opacity: 1; transform: translateY(0); }
	}
	.animate-stagger-1 { animation: staggerIn 0.5s ease-out 0.15s both; }
	.animate-stagger-2 { animation: staggerIn 0.5s ease-out 0.25s both; }
	.animate-stagger-3 { animation: staggerIn 0.5s ease-out 0.35s both; }
	.animate-stagger-4 { animation: staggerIn 0.5s ease-out 0.4s both; }
	.animate-stagger-5 { animation: staggerIn 0.5s ease-out 0.45s both; }
	.animate-stagger-6 { animation: staggerIn 0.5s ease-out 0.5s both; }
	.animate-stagger-7 { animation: staggerIn 0.5s ease-out 0.55s both; }
	.animate-stagger-8 { animation: staggerIn 0.5s ease-out 0.6s both; }
	.animate-stagger-9 { animation: staggerIn 0.5s ease-out 0.65s both; }

	/* Reduce motion for accessibility */
	@media (prefers-reduced-motion: reduce) {
		*, *::before, *::after {
			animation-duration: 0.01ms !important;
			animation-iteration-count: 1 !important;
			transition-duration: 0.01ms !important;
		}
	}
</style>
