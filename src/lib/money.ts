/**
 * Money utilities for PaisaTrack.
 * All monetary values in the database and state are represented as 64-bit integers
 * in paisas (1 PKR = 100 paisas) to eliminate floating point inaccuracies.
 */

export const PAISA_PER_PKR = 100;

export interface FormatPaisaOptions {
  symbol?: string;
  showSign?: boolean;
  showDecimalsIfZero?: boolean;
  hideAmount?: boolean;
}

/**
 * Converts a PKR value (number or string) to integer paisas.
 * Example: "1250.50" -> 125050, 100 -> 10000
 */
export function pkrToPaisa(pkr: number | string): number {
  if (typeof pkr === 'string') {
    // Remove currency symbols, commas, spaces
    const sanitized = pkr.replace(/[^0-9.-]+/g, '').trim();
    if (!sanitized || isNaN(Number(sanitized))) return 0;
    const floatVal = parseFloat(sanitized);
    return Math.round(floatVal * PAISA_PER_PKR);
  }
  if (isNaN(pkr)) return 0;
  return Math.round(pkr * PAISA_PER_PKR);
}

/**
 * Converts paisas to PKR floating number for display/calculations.
 */
export function paisaToPkr(paisa: number): number {
  if (!Number.isFinite(paisa)) return 0;
  return paisa / PAISA_PER_PKR;
}

/**
 * Formats a paisa integer into localized Pakistani Rupee string.
 * Example: 1250000 -> "Rs 12,500"
 * Example with decimals: 1250050 -> "Rs 12,500.50"
 */
export function formatPaisa(paisa: number, options: FormatPaisaOptions = {}): string {
  const {
    symbol = 'Rs',
    showSign = false,
    showDecimalsIfZero = false,
    hideAmount = false,
  } = options;

  if (hideAmount) {
    return symbol ? `${symbol} ••••••` : '••••••';
  }

  const safePaisa = (typeof paisa === 'number' && Number.isFinite(paisa)) ? paisa : 0;
  const isNegative = safePaisa < 0;
  const absPaisa = Math.abs(safePaisa);
  const pkrValue = absPaisa / PAISA_PER_PKR;

  // Determine whether to display decimal places
  const hasDecimals = absPaisa % PAISA_PER_PKR !== 0;
  const fractionDigits = hasDecimals || showDecimalsIfZero ? 2 : 0;

  const formattedNumber = pkrValue.toLocaleString('en-PK', {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  });

  const sign = isNegative ? '-' : showSign && paisa > 0 ? '+' : '';
  const prefix = symbol ? `${symbol} ` : '';

  return `${sign}${prefix}${formattedNumber}`;
}

/**
 * Safely sums an array of paisas.
 */
export function sumPaisa(amounts: number[]): number {
  return amounts.reduce((acc, curr) => acc + (Number.isFinite(curr) ? Math.round(curr) : 0), 0);
}
