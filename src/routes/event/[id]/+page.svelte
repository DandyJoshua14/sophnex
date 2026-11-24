<script lang="ts">
	import { enhance } from '$app/forms';
	import { page } from '$app/stores';
	let { data, form } = $props();
	let selectedTicket = $state('');
	let submitting = $state(false);
	let showSuccess = $state(false);
	let redirecting = $state(false);
	let pendingEmail = $state('');

	let event = $derived(data.event);
	let themeColour = $derived(event.theme_colour);
	let ticketTypes = $derived((event.ticket_types ?? []).filter((t: { active: boolean }) => t.active));
	let isPaid = $derived(ticketTypes.some((t: { price: number }) => t.price > 0));

	let paidSuccess = $state<{ full_name?: string; email: string; check_in_code?: string | null } | null>(
		data.paymentStatus === 'success' && data.successRegistration
			? {
				full_name: data.successRegistration.full_name,
				email: data.successRegistration.email,
				check_in_code: data.successRegistration.check_in_code
			}
			: null
	);

	let qrCodeDataUrl = $state<string | null>(data.successQR ?? null);

	// Auto-show success screen when returning from payment
	if (paidSuccess) {
		showSuccess = true;
	}

	let selectedTicketObj = $derived(ticketTypes.find((t: { id: string }) => t.id === selectedTicket));
	let showPayButton = $derived(selectedTicketObj && selectedTicketObj.price > 0);
	let appliedPricing = $derived((form as any)?.pricing ?? null);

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

	let discountInput = $state('');
	let validatingDiscount = $state(false);
	let discountResult = $state<{
		ok: boolean;
		error?: string;
		discountCode?: string;
		discountType?: string;
		discountValue?: number;
		discountAmount?: number;
		finalAmount?: number;
		originalAmount?: number;
	} | null>(null);

	let inlinePricing = $derived.by(() => {
		const ticket = selectedTicketObj;
		if (!ticket) return null;
		const base = Number(ticket.price) || 0;
		if (discountResult?.ok && discountResult.discountAmount! > 0) {
			return {
				originalAmount: base,
				discountCode: discountResult.discountCode,
				discountType: discountResult.discountType,
				discountValue: discountResult.discountValue,
				discountAmount: discountResult.discountAmount,
				finalAmount: discountResult.finalAmount
			};
		}
		return { originalAmount: base, finalAmount: base, discountAmount: 0, discountCode: null, discountType: null, discountValue: null };
	});

	async function validateDiscount() {
		if (!discountInput.trim() || !selectedTicket || !pendingEmail) {
			validatingDiscount = false;
			return;
		}
		validatingDiscount = true;
		discountResult = null;
		try {
			const res = await fetch('/api/events/discount/validate', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					eventId: event.id,
					ticketTypeId: selectedTicket,
					email: pendingEmail,
					discountCode: discountInput.trim()
				})
			});
			const data = await res.json();
			discountResult = data;
		} catch {
			discountResult = { ok: false, error: 'Failed to validate discount code' };
		} finally {
			validatingDiscount = false;
		}
	}

	$effect(() => {
		// Clear discount when ticket or email changes
		if (selectedTicket || pendingEmail) {
			discountResult = null;
		}
	});

	$effect(() => {
		if (form?.needsPayment && form?.authorizationUrl) {
			redirecting = true;
			setTimeout(() => {
				window.location.href = form.authorizationUrl;
			}, 1200);
		}
		if (form?.success) {
			if (form.qrCode) qrCodeDataUrl = form.qrCode;
			setTimeout(() => { showSuccess = true; }, 100);
		}
		if (form?.error) {
			redirecting = false;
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
</svelte:head>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="event-page min-h-screen overflow-hidden" style="--theme: {themeColour}; --theme-light: {themeColour}18; --theme-medium: {themeColour}40; background: linear-gradient(160deg, #0a0a0a 0%, #111111 30%, #0d0d0d 60%, #141414 100%);">
	<!-- Animated gradient mesh background -->
	<div class="gradient-mesh" aria-hidden="true">
		<div class="mesh-orb mesh-orb-1" style="background: radial-gradient(circle, {themeColour}18 0%, transparent 70%);"></div>
		<div class="mesh-orb mesh-orb-2" style="background: radial-gradient(circle, {themeColour}10 0%, transparent 70%);"></div>
		<div class="mesh-orb mesh-orb-3" style="background: radial-gradient(circle, {themeColour}08 0%, transparent 70%);"></div>
		<div class="mesh-orb mesh-orb-4" style="background: radial-gradient(circle, {themeColour}14 0%, transparent 70%);"></div>
		<div class="mesh-orb mesh-orb-5" style="background: radial-gradient(circle, rgba(255,255,255,0.06) 0%, transparent 70%);"></div>
	</div>

	<!-- Header bar -->
	<div class="event-header sticky top-0 z-50 glass-header" style="--theme: {themeColour};">
		<div class="mx-auto flex max-w-2xl items-center justify-between px-4 py-3">
			<span class="text-sm font-bold tracking-wide text-white/95">BizOne</span>
			<span class="glass-badge rounded-full px-3 py-1 text-xs font-medium text-white/80">Register</span>
		</div>
	</div>

	<div class="mx-auto max-w-2xl px-4 py-8">
		{#if redirecting}
			<!-- Redirecting to Paystack -->
			<div class="glass-card rounded-3xl p-8 text-center" style="border-color: {themeColour}15;">
				<div class="redirect-spinner" style="--theme: {themeColour};">
					<div class="spinner-ring"></div>
					<div class="spinner-ring spinner-ring-2"></div>
					<div class="spinner-icon">
						<svg class="h-6 w-6" style="color: {themeColour};" fill="none" stroke="currentColor" viewBox="0 0 24 24">
							<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
						</svg>
					</div>
				</div>
				<p class="mt-6 text-lg font-bold text-white">Redirecting to payment</p>
				<p class="mt-2 text-sm text-white/50 text-center max-w-xs mx-auto">You'll be redirected to Paystack's secure checkout page in a moment...</p>
				<div class="mt-6 flex items-center justify-center gap-2 text-xs text-white/30">
					<div class="h-1.5 w-1.5 rounded-full animate-pulse" style="background: {themeColour};"></div>
					<span>Secure connection established</span>
				</div>
			</div>
		{:else if showSuccess && (form?.success || paidSuccess)}
			<!-- Success state -->
			<div class="success-card glass-card animate-success-in rounded-3xl p-8 text-center relative overflow-hidden" style="border-color: {themeColour}20;">
				<!-- Confetti dots -->
				<div class="pointer-events-none absolute inset-0 overflow-hidden rounded-3xl" style="z-index: 0;">
					{#each Array(20) as _, i}
						<div class="confetti-dot" style="
							left: {5 + Math.random() * 90}%;
							top: {5 + Math.random() * 30}%;
							animation-delay: {i * 0.06}s;
							animation-duration: {1 + Math.random() * 0.8}s;
							width: {4 + Math.random() * 4}px;
							height: {4 + Math.random() * 4}px;
							background: {['#ff6b6b', '#feca57', '#48dbfb', '#ff9ff3', '#54a0ff', '#5f27cd', '#01a3a4', '#f368e0', '#ff9f43', '#00d2d3'][i % 10]};
						"></div>
					{/each}
				</div>

				<!-- Content above confetti -->
				<div class="relative" style="z-index: 1;">
					<div class="glow-ring mx-auto mb-5" style="--theme: {themeColour};"></div>
					<div class="mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-full animate-check-bounce relative z-10" style="background: {themeColour}20; box-shadow: 0 0 40px {themeColour}30;">
						<svg class="h-10 w-10 animate-check-draw" style="color: {themeColour};" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24">
							<path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" class="check-path" />
						</svg>
					</div>

					<h2 class="text-2xl font-bold text-white animate-fade-up">Registration Confirmed!</h2>
					<p class="mt-2 text-sm text-white/50 animate-fade-up-delay">A confirmation email has been sent to <strong class="text-white/80">{form?.registration?.email ?? paidSuccess?.email ?? ''}</strong></p>

					<!-- Check-in Code -->
					<div class="mt-7 rounded-2xl p-5 animate-slide-up" style="border: 1px solid {themeColour}20; background: rgba(255,255,255,0.04);">
						<p class="text-xs font-medium uppercase tracking-wider text-white/40 mb-2">Your Check-in Code</p>
						<p class="text-3xl font-black font-mono tracking-[0.3em] animate-pulse-glow" style="color: {themeColour}; text-shadow: 0 0 20px {themeColour}30;">{form?.registration?.check_in_code ?? paidSuccess?.check_in_code ?? ''}</p>
						<p class="mt-2 text-xs text-white/40">Show this at the event entrance</p>

						<!-- QR Code -->
						{#if qrCodeDataUrl}
							<div class="mt-5 flex justify-center">
								<div class="qr-container rounded-2xl p-4 relative z-10" style="background: rgba(255,255,255,0.08); backdrop-filter: blur(20px) saturate(180%); -webkit-backdrop-filter: blur(20px) saturate(180%); border: 1px solid rgba(255,255,255,0.12); box-shadow: 0 8px 32px rgba(0,0,0,0.2), inset 0 1px 0 rgba(255,255,255,0.1);">
									<img src={qrCodeDataUrl} alt="Check-in QR Code" class="h-40 w-40" style="image-rendering: pixelated;" />
								</div>
							</div>
							<p class="mt-3 text-[11px] text-white/30">Scan this QR code at the entrance for quick check-in</p>
						{/if}
					</div>

					<!-- Event Details Card -->
					<div class="mt-5 glass-pill rounded-2xl p-5 text-left animate-slide-up-delay">
						<div class="flex items-start gap-3">
							<div class="shrink-0 mt-0.5 flex h-9 w-9 items-center justify-center rounded-xl" style="background: {themeColour}15;">
								<svg class="h-4.5 w-4.5" style="color: {themeColour};" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
							</div>
							<div>
								<h3 class="text-sm font-bold text-white">{event.title}</h3>
								<p class="mt-1 text-xs text-white/50">
									{new Date(event.event_date + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
									at {formatTime(event.event_time)}
								</p>
								{#if event.venue_name}
									<p class="mt-1 text-xs text-white/40">{event.venue_name}{event.venue_address ? `, ${event.venue_address}` : ''}</p>
								{/if}
							</div>
						</div>
					</div>

					<!-- What's Next -->
					<div class="mt-6 space-y-3 animate-slide-up-delay">
						<p class="text-xs font-semibold uppercase tracking-wider text-white/30">What's Next</p>
						<div class="grid grid-cols-1 gap-3">
							<div class="glass-pill flex items-center gap-3 rounded-xl p-3 text-left">
								<div class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg" style="background: {themeColour}12;">
									<svg class="h-4 w-4" style="color: {themeColour};" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" /></svg>
								</div>
								<div>
									<p class="text-xs font-semibold text-white/80">Check your email</p>
									<p class="text-[11px] text-white/40">Confirmation and ticket details sent</p>
								</div>
							</div>
							<div class="glass-pill flex items-center gap-3 rounded-xl p-3 text-left">
								<div class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg" style="background: {themeColour}12;">
									<svg class="h-4 w-4" style="color: {themeColour};" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 5v2m0 4v2m0 4v2M5 5a2 2 0 00-2 2v3a2 2 0 110 4v3a2 2 0 002 2h14a2 2 0 002-2v-3a2 2 0 110-4V7a2 2 0 00-2-2H5z" /></svg>
								</div>
								<div>
									<p class="text-xs font-semibold text-white/80">Save your check-in code</p>
									<p class="text-[11px] text-white/40">You'll need it at the event entrance</p>
								</div>
							</div>
						</div>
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

			<!-- Event info -->
			<div class="mb-8 animate-fade-up">
				<h1 class="text-3xl font-extrabold tracking-tight text-white">{event.title}</h1>
				<div class="mt-4 flex flex-wrap gap-3 text-sm text-white/60">
					<span class="glass-pill info-pill inline-flex items-center gap-1.5 rounded-full px-3 py-1.5" style="color: {themeColour};">
						<svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
						{new Date(event.event_date + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}
					</span>
					<span class="glass-pill info-pill inline-flex items-center gap-1.5 rounded-full px-3 py-1.5" style="color: {themeColour};">
						<svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
						{formatTime(event.event_time)}{event.event_end_time ? ` – ${formatTime(event.event_end_time)}` : ''}
					</span>
					{#if event.venue_name}
						<span class="glass-pill info-pill inline-flex items-center gap-1.5 rounded-full px-3 py-1.5" style="color: {themeColour};">
							<svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" /><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
							{event.venue_name}
						</span>
					{/if}
				</div>
				{#if event.description}
					<p class="mt-5 text-sm leading-relaxed text-white/50 whitespace-pre-wrap">{event.description}</p>
				{/if}
			</div>

			<!-- ═══ Registration form ═══ -->
			{#if form?.error}
				<div class="mb-4 animate-shake rounded-2xl px-5 py-3 text-sm font-medium text-red-400" style="border: 1px solid rgba(239, 68, 68, 0.3); background: rgba(239, 68, 68, 0.1);">
					{form.error}
				</div>
			{/if}

			{#if $page.url.searchParams.get('payment') === 'failed'}
				<div class="mb-4 animate-shake rounded-2xl px-5 py-3 text-sm font-medium text-amber-400" style="border: 1px solid rgba(245, 158, 11, 0.3); background: rgba(245, 158, 11, 0.1);">
					Payment was not completed. You can try again below.
				</div>
			{/if}

		<form
			method="POST"
			action="?/register"
	use:enhance={() => {
		submitting = true;
		const emailInput = document.getElementById('email') as HTMLInputElement;
		if (emailInput) pendingEmail = emailInput.value;
		return async ({ update }) => {
			await update();
			submitting = false;
		};
	}}
			class="glass-card form-card animate-slide-up rounded-3xl p-7 space-y-6"
			style="border-color: {themeColour}15;"
		>
				<div class="flex items-center justify-between">
					<h2 class="text-xl font-bold text-white">Register</h2>
					{#if isPaid}
						<span class="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium text-amber-400" style="background: rgba(245, 158, 11, 0.1); border: 1px solid rgba(245, 158, 11, 0.2);">
							<svg class="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
							Paid Event
						</span>
					{/if}
				</div>

				<!-- Ticket selection -->
				<div>
					<label class="mb-3 block text-sm font-semibold text-white/70">Select Ticket *</label>
					<div class="space-y-3">
						{#each ticketTypes as ticket, idx}
							{@const remaining = getRemaining(ticket)}
							{@const soldOut = isSoldOut(ticket)}
						<label
							class="ticket-card glass-ticket group relative flex items-center gap-4 rounded-2xl border-2 p-5 transition-all duration-300 cursor-pointer animate-stagger-{idx + 1} {soldOut ? 'opacity-40 cursor-not-allowed border-gray-200/50' : 'border-white/30 hover:border-white/50 hover:shadow-md'} {selectedTicket === ticket.id ? 'selected border-transparent shadow-lg scale-[1.01]' : ''}"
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
										<span class="text-sm font-bold text-white">{ticket.name}</span>
										<span class="text-base font-black" style="color: {themeColour};">
											{ticket.price > 0 ? `₦${ticket.price.toLocaleString()}` : 'Free'}
										</span>
									</div>
									{#if soldOut}
										<span class="mt-0.5 inline-flex items-center gap-1 text-xs font-semibold text-red-400">
											<span class="h-1.5 w-1.5 rounded-full bg-red-400"></span> Sold out
										</span>
									{:else if remaining !== null}
										<span class="mt-0.5 inline-flex items-center gap-1.5 text-xs {remaining <= 5 ? 'font-semibold text-amber-400' : 'text-white/40'}">
											<span class="relative flex h-2 w-2">
												{#if remaining <= 5}
													<span class="absolute inline-flex h-full w-full animate-ping rounded-full opacity-75" style="background: {remaining <= 5 ? '#f59e0b' : themeColour};"></span>
												{/if}
												<span class="relative inline-flex h-2 w-2 rounded-full" style="background: {remaining <= 5 ? '#f59e0b' : themeColour};"></span>
											</span>
											{remaining} spot{remaining !== 1 ? 's' : ''} left
										</span>
									{:else}
										<span class="mt-0.5 text-xs text-white/40">Unlimited spots</span>
									{/if}
								</div>
							</label>
						{/each}
					</div>
				</div>

				<!-- Form fields -->
				<div class="space-y-4">
					<div class="form-field animate-stagger-4">
						<label for="full_name" class="mb-1.5 block text-sm font-semibold text-white/70">Full Name *</label>
						<input id="full_name" name="full_name" type="text" required class="glass-input input-field w-full rounded-xl px-4 py-3 text-sm text-white placeholder-white/30 transition-all duration-300 focus:border-transparent focus:outline-none focus:ring-2" style="--focus-ring: {themeColour}40;" placeholder="John Doe" />
					</div>

					<div class="form-field animate-stagger-5">
						<label for="email" class="mb-1.5 block text-sm font-semibold text-white/70">Email *</label>
						<input id="email" name="email" type="email" required bind:value={pendingEmail} class="glass-input input-field w-full rounded-xl px-4 py-3 text-sm text-white placeholder-white/30 transition-all duration-300 focus:border-transparent focus:outline-none focus:ring-2" style="--focus-ring: {themeColour}40;" placeholder="you@example.com" />
					</div>

					<div class="form-field animate-stagger-6">
						<label for="phone" class="mb-1.5 block text-sm font-semibold text-white/70">Phone</label>
						<input id="phone" name="phone" type="tel" class="glass-input input-field w-full rounded-xl px-4 py-3 text-sm text-white placeholder-white/30 transition-all duration-300 focus:border-transparent focus:outline-none focus:ring-2" style="--focus-ring: {themeColour}40;" placeholder="+234..." />
					</div>

					<div class="form-field animate-stagger-7">
						<label for="discount_code" class="mb-1.5 block text-sm font-semibold text-white/70">Discount Code</label>
						<div class="flex gap-2">
							<input id="discount_code" name="discount_code" type="text" bind:value={discountInput} class="glass-input input-field flex-1 rounded-xl px-4 py-3 text-sm uppercase text-white placeholder-white/30 transition-all duration-300 focus:border-transparent focus:outline-none focus:ring-2" style="--focus-ring: {themeColour}40;" placeholder="Optional" />
							{#if discountInput.trim() && !discountResult?.ok}
								<button type="button" onclick={validateDiscount} disabled={validatingDiscount || !selectedTicket || !pendingEmail} class="shrink-0 rounded-xl px-4 py-3 text-sm font-semibold text-white transition-all duration-300 disabled:opacity-40 disabled:cursor-not-allowed hover:shadow-lg active:scale-[0.97]" style="background: linear-gradient(135deg, {themeColour}cc 0%, {themeColour} 100%);">
									{#if validatingDiscount}
										<svg class="h-4 w-4 animate-spin" fill="none" viewBox="0 0 24 24"><circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" /><path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" /></svg>
									{:else}
										Apply
									{/if}
								</button>
							{:else if discountResult?.ok}
								<button type="button" onclick={() => { discountResult = null; discountInput = ''; }} class="shrink-0 rounded-xl px-4 py-3 text-sm font-semibold text-white/60 transition-all duration-300 hover:text-white hover:bg-white/10">
									Remove
								</button>
							{/if}
						</div>
						{#if discountResult?.ok && discountResult.discountAmount! > 0}
							<p class="mt-2 text-xs text-emerald-400 flex items-center gap-1.5">
								<svg class="h-3.5 w-3.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7" /></svg>
								Code applied — you save ₦{Number(discountResult.discountAmount).toLocaleString()}
							</p>
						{:else if discountResult && !discountResult.ok}
							<p class="mt-2 text-xs text-red-400 flex items-center gap-1.5">
								<svg class="h-3.5 w-3.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" /></svg>
								{discountResult.error}
							</p>
						{/if}
					</div>
				</div>

				<!-- Custom fields -->
				{#each event.custom_fields ?? [] as cf, i}
					<div class="form-field animate-stagger-{Math.min(7 + i, 9)}">
						<label for="cf_{cf.id}" class="mb-1.5 block text-sm font-semibold text-white/70">
							{cf.label}{cf.required ? ' *' : ''}
						</label>
						{#if cf.field_type === 'textarea'}
							<textarea id="cf_{cf.id}" name="cf_{cf.label}" required={cf.required} rows="3" class="glass-input input-field w-full rounded-xl px-4 py-3 text-sm text-white placeholder-white/30 transition-all duration-300 focus:border-transparent focus:outline-none focus:ring-2" style="--focus-ring: {themeColour}40;"></textarea>
						{:else if cf.field_type === 'select'}
							<select id="cf_{cf.id}" name="cf_{cf.label}" required={cf.required} class="glass-input input-field w-full rounded-xl px-4 py-3 text-sm text-white transition-all duration-300 focus:border-transparent focus:outline-none focus:ring-2" style="--focus-ring: {themeColour}40;">
								<option value="">Select...</option>
								{#each (cf.options ?? []) as opt}
									<option value={opt}>{opt}</option>
								{/each}
							</select>
						{:else if cf.field_type === 'checkbox'}
							<label class="flex items-center gap-3 cursor-pointer group">
								<input type="checkbox" id="cf_{cf.id}" name="cf_{cf.label}" class="h-5 w-5 rounded border-gray-300 transition-all duration-200" style="accent-color: {themeColour};" />
								<span class="text-sm text-white/60 group-hover:text-white/80 transition-colors">{cf.label}</span>
							</label>
						{:else}
							<input id="cf_{cf.id}" name="cf_{cf.label}" type={cf.field_type === 'phone' ? 'tel' : cf.field_type} required={cf.required} class="glass-input input-field w-full rounded-xl px-4 py-3 text-sm text-white placeholder-white/30 transition-all duration-300 focus:border-transparent focus:outline-none focus:ring-2" style="--focus-ring: {themeColour}40;" placeholder={cf.label} />
						{/if}
					</div>
				{/each}

			<!-- Pricing summary -->
				{#if selectedTicketObj}
					<div class="glass-pill rounded-2xl p-4 space-y-3 animate-slide-up">
						<div class="flex items-center justify-between text-sm">
							<span class="text-white/60">{selectedTicketObj.name}</span>
							<span class="font-semibold text-white">
								{selectedTicketObj.price > 0 ? `₦${selectedTicketObj.price.toLocaleString()}` : 'Free'}
							</span>
						</div>
						{#if inlinePricing?.discountAmount && inlinePricing.discountAmount > 0}
							<div class="flex items-center justify-between text-sm">
								<span class="text-emerald-400 flex items-center gap-1.5">
									<svg class="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A2 2 0 013 12V7a4 4 0 014-4z" /></svg>
									{inlinePricing.discountCode}
								</span>
								<span class="font-semibold text-emerald-400">-₦{Number(inlinePricing.discountAmount).toLocaleString()}</span>
							</div>
							<div class="border-t border-white/10 pt-3 flex items-center justify-between">
								<span class="text-sm font-bold text-white">Total</span>
								<span class="text-lg font-black" style="color: {themeColour};">
									₦{Number(inlinePricing.finalAmount).toLocaleString()}
								</span>
							</div>
						{:else if selectedTicketObj.price > 0}
							<div class="border-t border-white/10 pt-3 flex items-center justify-between">
								<span class="text-sm font-bold text-white">Total</span>
								<span class="text-lg font-black" style="color: {themeColour};">
									₦{selectedTicketObj.price.toLocaleString()}
								</span>
							</div>
						{/if}
					</div>
				{/if}

					<!-- Submit button -->
				<div class="pt-2">
					<button
						type="submit"
						disabled={submitting || (ticketTypes.length > 0 && !selectedTicket)}
						class="submit-btn relative w-full overflow-hidden rounded-2xl py-4 text-sm font-bold text-white transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed hover:shadow-xl hover:scale-[1.02] active:scale-[0.98]"
						style="background: linear-gradient(135deg, {themeColour} 0%, {themeColour}cc 50%, {themeColour}ee 100%); box-shadow: 0 8px 32px {themeColour}50, inset 0 1px 0 rgba(255,255,255,0.15);"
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
										Register & Pay
									</span>
								{:else}
									Register
								{/if}
							{/if}
						</span>
					</button>
				</div>

				<p class="text-center text-xs text-white/30">
					By registering you agree to the event terms. A confirmation email will be sent to your inbox.
				</p>
			</form>

			<!-- Footer -->
			<p class="mt-10 text-center text-xs text-white/30 animate-fade-in-delay">
				Powered by <strong style="color: {themeColour};">BizOne</strong>
			</p>
		{/if}
	</div>
</div>

<style>
	/* ═══ Liquid Glass Utilities ═══ */
	.glass-card {
		background: rgba(255, 255, 255, 0.06);
		backdrop-filter: blur(24px) saturate(180%);
		-webkit-backdrop-filter: blur(24px) saturate(180%);
		border: 1px solid rgba(255, 255, 255, 0.08);
		box-shadow:
			0 8px 32px rgba(0, 0, 0, 0.3),
			inset 0 1px 0 rgba(255, 255, 255, 0.1),
			inset 0 -1px 0 rgba(255, 255, 255, 0.02);
	}

	.glass-pill {
		background: rgba(255, 255, 255, 0.05);
		backdrop-filter: blur(16px) saturate(160%);
		-webkit-backdrop-filter: blur(16px) saturate(160%);
		border: 1px solid rgba(255, 255, 255, 0.07);
		box-shadow:
			0 2px 8px rgba(0, 0, 0, 0.2),
			inset 0 1px 0 rgba(255, 255, 255, 0.08);
	}

	.glass-ticket {
		background: rgba(255, 255, 255, 0.05);
		backdrop-filter: blur(20px) saturate(170%);
		-webkit-backdrop-filter: blur(20px) saturate(170%);
		box-shadow:
			0 4px 16px rgba(0, 0, 0, 0.2),
			inset 0 1px 0 rgba(255, 255, 255, 0.08),
			inset 0 -1px 0 rgba(255, 255, 255, 0.02);
	}
	.glass-ticket:hover {
		background: rgba(255, 255, 255, 0.08);
	}

	.glass-input {
		background: rgba(255, 255, 255, 0.06);
		backdrop-filter: blur(12px);
		-webkit-backdrop-filter: blur(12px);
		border: 1.5px solid rgba(255, 255, 255, 0.1);
		box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.2);
	}
	.glass-input:hover:not(:focus) {
		border-color: rgba(255, 255, 255, 0.18);
		background: rgba(255, 255, 255, 0.08);
	}
	.glass-input:focus {
		background: rgba(255, 255, 255, 0.1);
		border-color: transparent;
	}

	.glass-header {
		background: rgba(10, 10, 10, 0.7);
		backdrop-filter: blur(24px) saturate(200%);
		-webkit-backdrop-filter: blur(24px) saturate(200%);
		border-bottom: 1px solid rgba(255, 255, 255, 0.08);
		box-shadow: 0 4px 30px rgba(0, 0, 0, 0.4);
	}

	.glass-badge {
		background: rgba(255, 255, 255, 0.1);
		backdrop-filter: blur(8px);
		-webkit-backdrop-filter: blur(8px);
		border: 1px solid rgba(255, 255, 255, 0.12);
	}

	/* ═══ Gradient Mesh Background ═══ */
	.gradient-mesh {
		position: fixed;
		inset: 0;
		overflow: hidden;
		z-index: 0;
		pointer-events: none;
	}

	.mesh-orb {
		position: absolute;
		border-radius: 50%;
		filter: blur(80px);
		will-change: transform;
	}

	.mesh-orb-1 {
		width: 600px;
		height: 600px;
		top: -15%;
		right: -10%;
		animation: meshDrift1 22s ease-in-out infinite;
	}

	.mesh-orb-2 {
		width: 500px;
		height: 500px;
		bottom: 5%;
		left: -15%;
		animation: meshDrift2 28s ease-in-out infinite;
	}

	.mesh-orb-3 {
		width: 350px;
		height: 350px;
		top: 35%;
		right: 15%;
		animation: meshDrift3 25s ease-in-out infinite;
	}

	.mesh-orb-4 {
		width: 400px;
		height: 400px;
		top: -5%;
		left: 20%;
		animation: meshDrift4 30s ease-in-out infinite;
	}

	.mesh-orb-5 {
		width: 300px;
		height: 300px;
		bottom: 20%;
		right: 30%;
		animation: meshDrift5 20s ease-in-out infinite;
	}

	@keyframes meshDrift1 {
		0%, 100% { transform: translate(0, 0) scale(1); }
		25% { transform: translate(-40px, 30px) scale(1.08); }
		50% { transform: translate(20px, -20px) scale(0.95); }
		75% { transform: translate(-15px, -35px) scale(1.03); }
	}
	@keyframes meshDrift2 {
		0%, 100% { transform: translate(0, 0) scale(1); }
		33% { transform: translate(35px, -25px) scale(1.06); }
		66% { transform: translate(-25px, 30px) scale(0.94); }
	}
	@keyframes meshDrift3 {
		0%, 100% { transform: translate(0, 0) scale(1); }
		50% { transform: translate(-30px, 25px) scale(1.1); }
	}
	@keyframes meshDrift4 {
		0%, 100% { transform: translate(0, 0) scale(1); }
		40% { transform: translate(25px, 20px) scale(0.92); }
		80% { transform: translate(-20px, -15px) scale(1.05); }
	}
	@keyframes meshDrift5 {
		0%, 100% { transform: translate(0, 0) scale(1); }
		30% { transform: translate(-15px, -25px) scale(1.07); }
		70% { transform: translate(20px, 15px) scale(0.96); }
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
		background: linear-gradient(135deg, rgba(255,255,255,0.1) 0%, transparent 40%, rgba(255,255,255,0.04) 100%);
		pointer-events: none;
	}

	/* ═══ Info pills ═══ */
	.info-pill {
		transition: transform 0.2s ease, box-shadow 0.2s ease, background 0.2s ease;
	}
	.info-pill:hover {
		transform: translateY(-1px);
		box-shadow: 0 4px 16px rgba(0,0,0,0.3);
		background: rgba(255, 255, 255, 0.1);
	}

	/* ═══ Ticket card ═══ */
	.ticket-card.selected {
		transform: translateY(-2px);
	}
	.ticket-card.selected::before {
		content: '';
		position: absolute;
		inset: -1px;
		border-radius: inherit;
		padding: 2px;
		background: linear-gradient(135deg, var(--theme) 0%, var(--theme-medium, rgba(0,0,0,0.1)) 100%);
		-webkit-mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0);
		mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0);
		-webkit-mask-composite: xor;
		mask-composite: exclude;
		pointer-events: none;
	}

	/* ═══ Input focus ═══ */
	.input-field:focus {
		box-shadow: 0 0 0 3px var(--focus-ring, rgba(0,0,0,0.08));
	}

	/* ═══ Submit button shimmer ═══ */
	.btn-shimmer {
		position: absolute;
		inset: 0;
		background: linear-gradient(105deg, transparent 40%, rgba(255,255,255,0.15) 45%, rgba(255,255,255,0.25) 50%, rgba(255,255,255,0.15) 55%, transparent 60%);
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

	/* ═══ Redirect spinner ═══ */
	.redirect-spinner {
		position: relative;
		width: 80px;
		height: 80px;
	}
	.spinner-ring {
		position: absolute;
		inset: 0;
		border-radius: 50%;
		border: 3px solid transparent;
		border-top-color: var(--theme);
		animation: spinRing 1.2s linear infinite;
	}
	.spinner-ring-2 {
		inset: 6px;
		border-top-color: transparent;
		border-right-color: var(--theme);
		animation-direction: reverse;
		animation-duration: 1.8s;
	}
	.spinner-icon {
		position: absolute;
		inset: 0;
		display: flex;
		align-items: center;
		justify-content: center;
	}
	@keyframes spinRing {
		to { transform: rotate(360deg); }
	}

	/* ═══ Glow ring on success ═══ */
	.glow-ring {
		width: 100px;
		height: 100px;
		border-radius: 50%;
		position: absolute;
		top: 50%;
		left: 50%;
		transform: translate(-50%, -60%);
		background: radial-gradient(circle, var(--theme) 0%, transparent 70%);
		opacity: 0.15;
		animation: glowPulse 2.5s ease-in-out infinite;
	}
	@keyframes glowPulse {
		0%, 100% { transform: translate(-50%, -60%) scale(1); opacity: 0.15; }
		50% { transform: translate(-50%, -60%) scale(1.3); opacity: 0.25; }
	}

	/* ═══ QR Code container ═══ */
	.qr-container {
		transition: transform 0.3s ease, box-shadow 0.3s ease;
	}
	.qr-container:hover {
		transform: scale(1.05);
		box-shadow: 0 8px 40px rgba(0,0,0,0.3), inset 0 1px 0 rgba(255,255,255,0.15);
		background: rgba(255,255,255,0.12) !important;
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
