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

const ALLOWED_INTEGER_NAV_KEYS = new Set([
  "Backspace",
  "Delete",
  "Tab",
  "Escape",
  "Enter",
  "ArrowLeft",
  "ArrowRight",
  "ArrowUp",
  "ArrowDown",
  "Home",
  "End",
]);

/**
 * Menghapus karakter non-angka dan merapikan nol di depan (mis. "05" -> "5", "0" tetap "0").
 */
export function sanitizeIntegerInput(rawValue) {
  const digits = String(rawValue ?? "").replace(/\D/g, "");
  if (digits.length > 1) {
    return digits.replace(/^0+(?=\d)/, "");
  }
  return digits;
}

/**
 * Mencegah pengetikan huruf atau simbol pada input angka bulat.
 */
export function handleIntegerKeyDown(event) {
  if (event.ctrlKey || event.metaKey) return;
  if (ALLOWED_INTEGER_NAV_KEYS.has(event.key)) return;
  if (!event.altKey && /^\d$/.test(event.key)) return;
  event.preventDefault();
}
