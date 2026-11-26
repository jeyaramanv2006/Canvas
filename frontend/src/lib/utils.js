import { clsx } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs) {
  return twMerge(clsx(inputs))
}

/**
 * Formats a date string (YYYY-MM-DD or ISO) so that:
 * - If the date's year matches the current year, format as e.g. "Nov 11" (or "Nov 25")
 * - If from previous years (or different year than current year), format as full date "YYYY-MM-DD"
 * Dynamic based on system clock (e.g. when 2027 happens, 2026 dates automatically show "2026-11-25").
 */
export function formatRelativeExpenseDate(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr.length === 10 ? `${dateStr}T00:00:00` : dateStr);
  if (isNaN(d.getTime())) return dateStr;
  
  const currentYear = new Date().getFullYear();
  const dateYear = d.getFullYear();

  if (dateYear === currentYear) {
    const monthName = d.toLocaleDateString('en-US', { month: 'short' });
    const day = d.getDate();
    return `${monthName} ${day}`;
  }

  // Format as YYYY-MM-DD for previous or different years
  const yyyy = dateYear;
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

