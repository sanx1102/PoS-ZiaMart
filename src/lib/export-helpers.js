/**
 * Mengamankan sel CSV dari formula injection (=, +, -, @, tab, CR) serta karakter kutip/baris baru.
 */
export function escapeCsvCell(value) {
  if (value === undefined || value === null) return "";
  if (typeof value === "number") return String(value);
  let str = String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function toCsvRow(cells) {
  return cells.map(escapeCsvCell).join(",");
}

export function escapeSqlString(value) {
  const escaped = String(value)
    .replace(/\\/g, "\\\\")
    .replace(/\0/g, "\\0")
    .replace(/\n/g, "\\n")
    .replace(/\r/g, "\\r")
    .replace(/\x1a/g, "\\Z")
    .replace(/'/g, "\\'");
  return `'${escaped}'`;
}

export function buildBackupHeaderLines(now = new Date()) {
  return [
    "-- Backup Database PoS Kedai Zia Mart",
    `-- Waktu ekspor: ${now.toISOString()}`,
    "-- Zona waktu ekspor: UTC (+00:00)",
    '-- Format: MySQL INSERT INTO (7 tabel)',
    "",
    'SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";',
    "SET TIME_ZONE = '+00:00';",
    "SET FOREIGN_KEY_CHECKS=0;",
    "START TRANSACTION;",
  ];
}
