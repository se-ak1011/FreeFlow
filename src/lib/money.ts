/** "£1,234.50", or "£1,234" for whole pounds. */
export function pounds(amount: number): string {
  const cents = Math.round(Math.abs(amount) * 100);
  const whole = String(Math.floor(cents / 100)).replace(/\B(?=(\d{3})+$)/g, ',');
  const rest = cents % 100 ? `.${String(cents % 100).padStart(2, '0')}` : '';
  return `${amount < 0 && cents ? '-' : ''}£${whole}${rest}`;
}

/** Reads what someone typed as an amount: "1,234.50", "£12", "9,99". Null when it isn't a positive amount. */
export function parseAmount(text: string): number | null {
  const clean = text.replace(/[£\s]/g, '').replace(/,(?=\d{3}(\D|$))/g, '').replace(',', '.');
  if (!/^\d{0,9}(\.\d{1,2})?$/.test(clean) || !Number(clean)) return null;
  return Number(clean);
}

/** For estimates and charts: "£12,300", "£1.2m". Exact pence would promise too much. */
export function roughly(amount: number): string {
  const size = Math.abs(amount);
  if (size >= 999_500) return `${amount < 0 ? '-' : ''}£${(size / 1_000_000).toFixed(size < 9_950_000 ? 1 : 0).replace('.0', '')}m`;
  const step = size >= 10_000 ? 100 : size >= 1_000 ? 10 : 1;
  return pounds(Math.round(amount / step) * step);
}

export const sum = (amounts: number[]) => Math.round(amounts.reduce((total, n) => total + n * 100, 0)) / 100;
