<script lang="ts">
	import { onMount, tick } from 'svelte';

	let { data } = $props();
	let inputValue = $state('');
	let result = $state<{ valid: boolean; student?: { student_id: string; full_name: string; email: string; status: string }; error?: string } | null>(null);
	let loading = $state(false);
	let stream: MediaStream | null = null;
	let videoEl = $state<HTMLVideoElement | null>(null);
	let scanModalOpen = $state(false);
	let scanError = $state<string | null>(null);
	let scanLoopId = $state<number | null>(null);

	const hasBarcodeDetector = typeof globalThis !== 'undefined' && 'BarcodeDetector' in globalThis;

	async function verifyById() {
		const id = inputValue.trim();
		if (!id) return;
		loading = true;
		result = null;
		try {
			const res = await fetch(`/api/academy/verify-student?student_id=${encodeURIComponent(id)}`);
			const json = await res.json();
			if (res.ok) {
				result = { valid: true, student: json };
			} else {
				result = { valid: false, error: json.error ?? 'Not found' };
			}
		} catch (e) {
			result = { valid: false, error: 'Request failed' };
		} finally {
			loading = false;
		}
	}

	async function openScanModal() {
		scanError = null;
		scanModalOpen = true;
		await tick();
		try {
			stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
			await tick();
			if (videoEl) {
				videoEl.srcObject = stream;
				await videoEl.play();
				if (hasBarcodeDetector) setTimeout(() => startScanLoop(), 300);
			}
		} catch (e) {
			scanError = 'Camera access denied or not available';
		}
	}

	function closeScanModal() {
		if (scanLoopId != null) {
			cancelAnimationFrame(scanLoopId);
			scanLoopId = null;
		}
		stream?.getTracks().forEach((t) => t.stop());
		stream = null;
		if (videoEl) videoEl.srcObject = null;
		scanModalOpen = false;
		scanError = null;
	}

	async function startScanLoop() {
		const detector = (globalThis as unknown as { BarcodeDetector: new () => { detect: (src: ImageBitmapSource) => Promise<{ rawValue: string }[]> } }).BarcodeDetector;
		if (!detector || !videoEl || !stream) return;
		const barcodeDetector = new detector();
		const video = videoEl;

		function loop() {
			if (!scanModalOpen || !video.videoWidth || video.readyState < 2) {
				scanLoopId = requestAnimationFrame(loop);
				return;
			}
			barcodeDetector
				.detect(video)
				.then((codes) => {
					const code = codes.find((c) => c.rawValue?.trim());
					if (code?.rawValue?.trim()) {
						inputValue = code.rawValue.trim();
						closeScanModal();
						verifyById();
						return;
					}
				})
				.catch(() => {});
			scanLoopId = requestAnimationFrame(loop);
		}
		scanLoopId = requestAnimationFrame(loop);
	}

	function onModalBackdropClick(e: MouseEvent) {
		if ((e.target as HTMLElement).getAttribute('data-backdrop') === 'scan') closeScanModal();
	}
	function onModalKeydown(e: KeyboardEvent) {
		if (e.key === 'Escape') closeScanModal();
	}

	onMount(() => {
		return () => closeScanModal();
	});
</script>

<svelte:head>
	<title>Verify QR – Sophnex Academy</title>
</svelte:head>

<div class="min-w-0 space-y-6">
	<h1 class="text-xl font-bold tracking-tight text-white sm:text-2xl" style="font-family: var(--academy-font-heading);">Verify Student</h1>
	<p class="text-sm text-white/70">Enter student ID or scan QR code</p>

	<div class="flex flex-col gap-4 sm:flex-row sm:items-end">
		<div class="min-w-0 flex-1">
			<label for="student_id" class="mb-1 block text-sm font-medium text-white/80">Student ID</label>
			<input
				id="student_id"
				type="text"
				bind:value={inputValue}
				placeholder="e.g. SA00001"
				class="academy-input w-full rounded-xl border border-white/20 bg-white/5 px-4 py-2.5 text-white placeholder-white/40 focus:border-[var(--academy-steel)] focus:outline-none focus:ring-2 focus:ring-[var(--academy-steel)]/40"
			/>
		</div>
		<div class="flex gap-2">
			<button
				type="button"
				onclick={verifyById}
				disabled={loading}
				class="academy-btn-primary rounded-xl bg-[var(--academy-coral)] px-4 py-2.5 text-sm font-semibold text-white shadow-lg disabled:opacity-60"
			>
				{loading ? 'Checking…' : 'Verify'}
			</button>
			<button
				type="button"
				onclick={openScanModal}
				class="academy-btn-secondary rounded-xl border border-white/20 bg-white/5 px-4 py-2.5 text-sm font-medium text-white"
			>
				Scan QR
			</button>
		</div>
	</div>

	{#if result !== null}
		<div
			class="rounded-2xl border-2 p-6 {result.valid
				? 'border-[var(--academy-aqua)] bg-[var(--academy-aqua)]/10'
				: 'border-[var(--academy-coral)] bg-[var(--academy-coral)]/10'}"
		>
			{#if result.valid && result.student}
				<p class="text-lg font-semibold text-[var(--academy-aqua)]">Valid student</p>
				<p class="mt-1 font-mono text-white">{result.student.student_id}</p>
				<p class="text-white">{result.student.full_name}</p>
				<p class="text-sm text-white/80">{result.student.email}</p>
				<p class="mt-2 text-sm text-white/70">Status: {result.student.status}</p>
			{:else}
				<p class="text-lg font-semibold text-[var(--academy-coral)]">Invalid / not found</p>
				<p class="mt-1 text-white/90">{result.error ?? 'Student ID not found or archived.'}</p>
			{/if}
		</div>
	{/if}
</div>

<!-- Video preview modal for QR scanning -->
{#if scanModalOpen}
	<div
		role="dialog"
		aria-modal="true"
		aria-labelledby="scan-modal-title"
		tabindex="-1"
		class="fixed inset-0 z-[100] flex items-center justify-center p-4"
		data-backdrop="scan"
		onclick={onModalBackdropClick}
		onkeydown={onModalKeydown}
	>
		<div class="absolute inset-0 bg-black/70" data-backdrop="scan" role="presentation"></div>
		<div
			class="relative z-10 w-full max-w-lg overflow-hidden rounded-2xl border border-white/20 shadow-2xl"
			style="background: var(--academy-navy);"
			role="document"
			onclick={(e) => e.stopPropagation()}
			onkeydown={(e) => e.stopPropagation()}
		>
			<div class="border-b border-white/10 px-4 py-3 flex items-center justify-between">
				<h2 id="scan-modal-title" class="text-lg font-semibold text-white" style="font-family: var(--academy-font-heading);">Scan student QR code</h2>
				<button
					type="button"
					onclick={closeScanModal}
					class="rounded-lg p-2 text-white/70 hover:bg-white/10 hover:text-white"
					aria-label="Close"
				>
					<svg class="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" /></svg>
				</button>
			</div>
			<div class="p-4">
				{#if scanError}
					<p class="rounded-xl bg-[var(--academy-coral)]/20 px-4 py-3 text-sm text-[var(--academy-coral)]">{scanError}</p>
				{:else}
					<div class="relative aspect-[4/3] overflow-hidden rounded-xl bg-black">
						<video
							bind:this={videoEl}
							autoplay
							playsinline
							muted
							class="h-full w-full object-cover"
						></video>
						<div class="absolute inset-0 flex items-center justify-center pointer-events-none">
							<div class="h-48 w-48 rounded-xl border-2 border-white/50 border-dashed"></div>
						</div>
					</div>
					<p class="mt-3 text-center text-sm text-white/70">
						{hasBarcodeDetector ? 'Point the camera at the student\'s QR code. It will verify automatically.' : 'Position the student ID QR code in the frame. Use manual entry if scanning is not supported.'}
					</p>
				{/if}
			</div>
			<div class="border-t border-white/10 px-4 py-3 flex justify-end">
				<button
					type="button"
					onclick={closeScanModal}
					class="rounded-xl border border-white/20 bg-white/5 px-4 py-2 text-sm font-medium text-white hover:bg-white/10"
				>
					Close
				</button>
			</div>
		</div>
	</div>
{/if}
