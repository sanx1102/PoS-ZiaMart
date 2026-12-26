import { Prisma } from "@prisma/client";
import prisma from "@/lib/prisma";

function escapeSqlString(value) {
  const escaped = String(value)
    .replace(/\\/g, "\\\\")
    .replace(/\0/g, "\\0")
    .replace(/\n/g, "\\n")
    .replace(/\r/g, "\\r")
    .replace(/\x1a/g, "\\Z")
    .replace(/'/g, "\\'");
  return `'${escaped}'`;
}

function formatSqlValue(value) {
  if (value === null || value === undefined) {
    return "NULL";
  }
  if (typeof value === "boolean") {
    return value ? "1" : "0";
  }
  if (typeof value === "number") {
    return Number.isFinite(value) ? String(value) : "NULL";
  }
  if (Prisma.Decimal.isDecimal(value)) {
    return value.toString();
  }
  if (value instanceof Date) {
    const iso = value.toISOString();
    return `'${iso.slice(0, 23).replace("T", " ")}'`;
  }
  return escapeSqlString(value);
}

function buildInsertStatements(tableName, columns, rows) {
  const lines = [`-- Tabel \`${tableName}\` (${rows.length} baris)`];
  if (rows.length === 0) {
    return lines;
  }

  const columnList = columns.map((col) => `\`${col}\``).join(", ");
  const chunkSize = 100;

  for (let i = 0; i < rows.length; i += chunkSize) {
    const chunk = rows.slice(i, i + chunkSize);
    const valuesSql = chunk
      .map((row) => `(${columns.map((col) => formatSqlValue(row[col])).join(", ")})`)
      .join(",\n  ");
    lines.push(`INSERT INTO \`${tableName}\` (${columnList}) VALUES\n  ${valuesSql};`);
  }

  return lines;
}

function buildBackupFilename(now = new Date()) {
  const yyyy = String(now.getFullYear());
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const dd = String(now.getDate()).padStart(2, "0");
  const hh = String(now.getHours()).padStart(2, "0");
  const min = String(now.getMinutes()).padStart(2, "0");
  return `backup-pos-ziamart-${yyyy}${mm}${dd}-${hh}${min}.sql`;
}

export async function generateSqlBackup() {
  const [users, kategoris, suppliers, barangs, shifts, transaksis, detailTransaksis] =
    await Promise.all([
      prisma.user.findMany({ orderBy: { id_user: "asc" } }),
      prisma.kategori.findMany({ orderBy: { id_kategori: "asc" } }),
      prisma.supplier.findMany({ orderBy: { id_supplier: "asc" } }),
      prisma.barang.findMany({ orderBy: { id_barang: "asc" } }),
      prisma.shift.findMany({ orderBy: { id_shift: "asc" } }),
      prisma.transaksi.findMany({ orderBy: { id_transaksi: "asc" } }),
      prisma.detailTransaksi.findMany({ orderBy: { id_detail: "asc" } }),
    ]);

  const now = new Date();
  const lines = [
    "-- Backup Database PoS Kedai Zia Mart",
    `-- Waktu ekspor: ${now.toISOString()}`,
    '-- Format: MySQL INSERT INTO (7 tabel)',
    "",
    'SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";',
    "SET FOREIGN_KEY_CHECKS=0;",
    "START TRANSACTION;",
    "",
    ...buildInsertStatements(
      "users",
      [
        "id_user",
        "nama_lengkap",
        "no_telp",
        "username",
        "password",
        "role",
        "is_active",
        "created_at",
        "updated_at",
      ],
      users
    ),
    "",
    ...buildInsertStatements("kategori", ["id_kategori", "nama_kategori"], kategoris),
    "",
    ...buildInsertStatements(
      "supplier",
      ["id_supplier", "nama_supplier", "no_telp", "alamat", "jenis_supplier"],
      suppliers
    ),
    "",
    ...buildInsertStatements(
      "barang",
      [
        "id_barang",
        "id_kategori",
        "id_supplier",
        "barcode",
        "nama_barang",
        "satuan",
        "harga_modal",
        "harga_jual",
        "stok",
        "stok_minimum",
        "tanggal_kadaluarsa",
        "is_active",
        "created_at",
        "updated_at",
      ],
      barangs
    ),
    "",
    ...buildInsertStatements(
      "shift",
      [
        "id_shift",
        "id_user",
        "waktu_buka",
        "waktu_tutup",
        "saldo_awal",
        "total_penjualan_tunai",
        "saldo_fisik",
        "selisih",
        "status",
        "catatan",
      ],
      shifts
    ),
    "",
    ...buildInsertStatements(
      "transaksi",
      [
        "id_transaksi",
        "no_faktur",
        "id_user",
        "id_shift",
        "tanggal_transaksi",
        "total_harga",
        "total_bayar",
        "kembalian",
        "metode_pembayaran",
        "sumber_transaksi",
      ],
      transaksis
    ),
    "",
    ...buildInsertStatements(
      "detail_transaksi",
      [
        "id_detail",
        "id_transaksi",
        "id_barang",
        "jumlah",
        "harga_modal",
        "harga_satuan",
        "subtotal",
      ],
      detailTransaksis
    ),
    "",
    "COMMIT;",
    "SET FOREIGN_KEY_CHECKS=1;",
    "",
  ];

  return {
    filename: buildBackupFilename(now),
    content: lines.join("\n"),
    counts: {
      users: users.length,
      kategori: kategoris.length,
      supplier: suppliers.length,
      barang: barangs.length,
      shift: shifts.length,
      transaksi: transaksis.length,
      detail_transaksi: detailTransaksis.length,
    },
  };
}
