<script lang="ts">
	interface Props {
		status: string;
		variant?: 'invoice' | 'project' | 'staff' | 'generic';
	}

	let { status, variant = 'generic' }: Props = $props();

	const map: Record<string, { bg: string; text: string }> = {
		unpaid: { bg: 'linear-gradient(135deg, #fef3c7 0%, #fde68a 100%)', text: '#92400e' },
		draft: { bg: 'linear-gradient(135deg, #f1f5f9 0%, #e2e8f0 100%)', text: '#475569' },
		sent: { bg: 'linear-gradient(135deg, #fef3c7 0%, #fde68a 100%)', text: '#92400e' },
		paid: { bg: 'linear-gradient(135deg, #d1fae5 0%, #a7f3d0 100%)', text: '#065f46' },
		planning: { bg: 'linear-gradient(135deg, #f1f5f9 0%, #e2e8f0 100%)', text: '#475569' },
		ongoing: { bg: 'linear-gradient(135deg, #dbeafe 0%, #bfdbfe 100%)', text: '#1e40af' },
		completed: { bg: 'linear-gradient(135deg, #d1fae5 0%, #a7f3d0 100%)', text: '#065f46' },
		'on-hold': { bg: 'linear-gradient(135deg, #fef3c7 0%, #fde68a 100%)', text: '#92400e' },
		active: { bg: 'linear-gradient(135deg, #d1fae5 0%, #a7f3d0 100%)', text: '#065f46' },
		inactive: { bg: 'linear-gradient(135deg, #f1f5f9 0%, #e2e8f0 100%)', text: '#64748b' },
		'full-time': { bg: 'linear-gradient(135deg, #dbeafe 0%, #bfdbfe 100%)', text: '#1e40af' },
		'part-time': { bg: 'linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%)', text: '#475569' },
		contract: { bg: 'linear-gradient(135deg, #fef3c7 0%, #fde68a 100%)', text: '#92400e' }
	};

	const style = $derived(map[status.toLowerCase()] ?? { bg: 'linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%)', text: '#475569' });
	const label = $derived(
		status.toLowerCase() === 'draft' ? 'Unpaid' : status.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
	);
</script>

<span
	class="inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold shadow-sm"
	style="background: {style.bg}; color: {style.text};"
>{label}</span>
