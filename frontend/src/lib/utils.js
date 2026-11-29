import { clsx } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs) {
  return twMerge(clsx(inputs))
}

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * Formats any date string (YYYY-MM-DD, ISO, or Date) into "DD Mon YYYY" (e.g., "29 Nov 2026").
 */
export function formatAppDate(dateStr, fallback = '') {
  if (!dateStr) return fallback;
  const raw = String(dateStr).trim();
  if (!raw) return fallback;
  const d = raw instanceof Date
    ? raw
    : new Date(/^\d{4}-\d{2}-\d{2}$/.test(raw) ? `${raw}T00:00:00` : raw);
  if (isNaN(d.getTime())) return raw;
  const dd = String(d.getDate()).padStart(2, '0');
  const mon = SHORT_MONTHS[d.getMonth()];
  const yyyy = d.getFullYear();
  return `${dd} ${mon} ${yyyy}`;
}

/**
 * Formats a date string into "DD Mon YYYY" for consistent app-wide display.
 */
export function formatRelativeExpenseDate(dateStr) {
  return formatAppDate(dateStr, '');
}

