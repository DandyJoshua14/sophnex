const defaultLocale = 'en-NG';
const defaultCurrency = 'NGN';

const formatter = new Intl.NumberFormat(defaultLocale, {
	style: 'currency',
	currency: defaultCurrency,
	minimumFractionDigits: 2,
	maximumFractionDigits: 2
});

/**
 * Format a number as currency (e.g. NGN 1,234.56).
 */
export function formatCurrency(amount: number): string {
	return formatter.format(amount);
}

/**
 * Create a currency formatter with optional locale/currency override.
 */
export function createCurrencyFormatter(
	locale = defaultLocale,
	currency = defaultCurrency
): (amount: number) => string {
	const f = new Intl.NumberFormat(locale, {
		style: 'currency',
		currency,
		minimumFractionDigits: 2,
		maximumFractionDigits: 2
	});
	return (amount: number) => f.format(amount);
}
