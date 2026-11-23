import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";

/**
 * Menggabungkan utility class Tailwind dengan aman
 */
export function cn(...inputs) {
  return twMerge(clsx(inputs));
}

/**
 * Format angka ke mata uang Rupiah (IDR)
 */
export function formatRupiah(amount) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount || 0);
}

/**
 * Format tanggal standar Indonesia
 */
export function formatDate(date) {
  if (!date) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(date));
}
