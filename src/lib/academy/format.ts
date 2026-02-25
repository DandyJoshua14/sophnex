/**
 * Format a number with thousand separators for plain-text display (e.g. 200000 → "200,000.00").
 */
export function formatNumberWithSeparators(
	num: number,
	options?: { decimals?: number; locale?: string }
): string {
	const decimals = options?.decimals ?? 2;
	const locale = options?.locale ?? 'en-NG';
	return new Intl.NumberFormat(locale, {
		minimumFractionDigits: decimals,
		maximumFractionDigits: decimals
	}).format(num);
}

/**
 * Format as currency for display (e.g. "NGN 200,000.00").
 */
export function formatCurrencyDisplay(amount: number, currency = 'NGN'): string {
	return new Intl.NumberFormat('en-NG', {
		style: 'currency',
		currency,
		minimumFractionDigits: 2,
		maximumFractionDigits: 2
	}).format(amount);
}
