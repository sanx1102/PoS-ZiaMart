export const STORE_RECEIPT_INFO = {
  name: "ZIA MART",
  address: "Jl. Raya Utama No. 12 Padang",
  phone: "0812-3456-7890",
};

export const RECEIPT_PAPER_STORAGE_KEY = "ziamart:receipt_paper_size";
export const DEFAULT_PAPER_SIZE = "58mm";
export const PAPER_SIZE_OPTIONS = ["58mm", "80mm"];

export function normalizePaperSize(value) {
  return value === "80mm" ? "80mm" : "58mm";
}

export function readSavedPaperSize() {
  if (typeof window === "undefined") return DEFAULT_PAPER_SIZE;
  try {
    return normalizePaperSize(window.localStorage.getItem(RECEIPT_PAPER_STORAGE_KEY));
  } catch {
    return DEFAULT_PAPER_SIZE;
  }
}

export function savePaperSize(value) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(RECEIPT_PAPER_STORAGE_KEY, normalizePaperSize(value));
  } catch {
    // Abaikan jika penyimpanan lokal diblokir browser.
  }
}

/**
 * Format angka bulat ke pemisah ribuan Indonesia tanpa prefix "Rp" untuk kolom item struk.
 */
export function formatPlainRupiah(amount) {
  return new Intl.NumberFormat("id-ID", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount || 0);
}

/**
 * Format tanggal dan jam ringkas DD/MM/YYYY HH:mm untuk header struk thermal.
 */
export function formatReceiptDateTime(dateValue) {
  if (!dateValue) return "-";
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return "-";
  const dd = String(date.getDate()).padStart(2, "0");
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const yyyy = String(date.getFullYear());
  const hh = String(date.getHours()).padStart(2, "0");
  const min = String(date.getMinutes()).padStart(2, "0");
  return `${dd}/${mm}/${yyyy} ${hh}:${min}`;
}
