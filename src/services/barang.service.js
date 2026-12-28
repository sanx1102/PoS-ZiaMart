import { Prisma } from "@prisma/client";
import prisma from "@/lib/prisma";
import { parsePositiveIntId, ServiceError } from "@/lib/service-error";

const EXPIRY_WARNING_DAYS = 30;
const MAX_DECIMAL_STR = "9999999999.99";
const DEFAULT_PAGE_SIZE = 15;
const MAX_PAGE_SIZE = 100;

const BARANG_INCLUDE = {
  kategori: {
    select: {
      id_kategori: true,
      nama_kategori: true,
    },
  },
  supplier: {
    select: {
      id_supplier: true,
      nama_supplier: true,
      jenis_supplier: true,
    },
  },
};

function parseNominalDecimal(raw, fieldLabel) {
  if (raw === undefined || raw === null || typeof raw === "boolean" || typeof raw === "object") {
    throw new ServiceError(`${fieldLabel} wajib diisi dengan angka yang valid.`, 400);
  }
  if (typeof raw === "number" && !Number.isFinite(raw)) {
    throw new ServiceError(`${fieldLabel} tidak valid.`, 400);
  }

  const trimmed = String(raw).trim();
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) {
    throw new ServiceError(`${fieldLabel} harus berupa angka non-negatif yang valid.`, 400);
  }

  const decimalValue = new Prisma.Decimal(trimmed);
  if (decimalValue.lt(0)) {
    throw new ServiceError(`${fieldLabel} tidak boleh bernilai negatif.`, 400);
  }
  if (decimalValue.gt(MAX_DECIMAL_STR)) {
    throw new ServiceError(`${fieldLabel} melebihi batas maksimum sistem.`, 400);
  }
  return decimalValue;
}

function decimalToSafeNumber(value) {
  if (value === undefined || value === null) return 0;
  return Number(value.toString());
}

function parseIntegerField(raw, fieldLabel, { min = 0, defaultValue = undefined } = {}) {
  if (raw === undefined || raw === null || String(raw).trim() === "") {
    if (defaultValue !== undefined) return defaultValue;
    throw new ServiceError(`${fieldLabel} wajib diisi.`, 400);
  }

  const trimmed = String(raw).trim();
  if (!/^\d+$/.test(trimmed)) {
    throw new ServiceError(`${fieldLabel} harus berupa bilangan bulat non-negatif.`, 400);
  }

  const parsed = Number.parseInt(trimmed, 10);
  if (!Number.isSafeInteger(parsed) || parsed < min || parsed > 2147483647) {
    throw new ServiceError(
      min > 0
        ? `${fieldLabel} harus bernilai lebih dari 0.`
        : `${fieldLabel} tidak boleh bernilai negatif.`,
      400
    );
  }
  return parsed;
}

function normalizeNamaBarang(raw) {
  const trimmed = typeof raw === "string" ? raw.trim() : "";
  if (!trimmed || trimmed.length < 2) {
    throw new ServiceError("Nama barang wajib diisi minimal 2 karakter.", 400);
  }
  if (trimmed.length > 200) {
    throw new ServiceError("Nama barang maksimal 200 karakter.", 400);
  }
  return trimmed;
}

function normalizeSatuan(raw) {
  const trimmed = typeof raw === "string" ? raw.trim() : "";
  if (!trimmed) {
    throw new ServiceError("Satuan barang wajib diisi.", 400);
  }
  if (trimmed.length > 50) {
    throw new ServiceError("Satuan barang maksimal 50 karakter.", 400);
  }
  return trimmed;
}

function normalizeBarcode(raw) {
  if (raw === undefined || raw === null) return null;
  const trimmed = String(raw).trim();
  if (!trimmed) return null;
  if (trimmed.length > 100) {
    throw new ServiceError("Kode barcode maksimal 100 karakter.", 400);
  }
  return trimmed;
}

function normalizeTanggalKadaluarsa(raw) {
  if (raw === undefined || raw === null || String(raw).trim() === "") {
    return null;
  }

  if (raw instanceof Date) {
    if (Number.isNaN(raw.getTime())) {
      throw new ServiceError("Format tanggal kadaluarsa tidak valid.", 400);
    }
    return raw;
  }

  const trimmed = String(raw).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const parsed = new Date(`${trimmed}T00:00:00.000Z`);
    if (Number.isNaN(parsed.getTime()) || !parsed.toISOString().startsWith(trimmed)) {
      throw new ServiceError("Tanggal kadaluarsa tidak valid.", 400);
    }
    return parsed;
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    throw new ServiceError("Format tanggal kadaluarsa tidak valid.", 400);
  }
  return parsed;
}

function computeExpiryMeta(tanggalKadaluarsa, referenceDate) {
  if (!tanggalKadaluarsa) {
    return {
      is_expired: false,
      is_mendekati_kadaluarsa: false,
      hari_menuju_kadaluarsa: null,
    };
  }

  const expUtcDay = Math.floor(
    Date.UTC(
      tanggalKadaluarsa.getUTCFullYear(),
      tanggalKadaluarsa.getUTCMonth(),
      tanggalKadaluarsa.getUTCDate()
    ) / 86400000
  );
  const todayUtcDay = Math.floor(
    Date.UTC(
      referenceDate.getFullYear(),
      referenceDate.getMonth(),
      referenceDate.getDate()
    ) / 86400000
  );
  const diffDays = expUtcDay - todayUtcDay;

  return {
    is_expired: diffDays < 0,
    is_mendekati_kadaluarsa: diffDays <= EXPIRY_WARNING_DAYS,
    hari_menuju_kadaluarsa: diffDays,
  };
}

function formatBarangRow(row, { includeHargaModal = true, referenceDate = new Date() } = {}) {
  const expiryMeta = computeExpiryMeta(row.tanggal_kadaluarsa, referenceDate);
  const isKonsinyasi = row.supplier?.jenis_supplier === "Konsinyasi";

  const formatted = {
    id_barang: row.id_barang,
    id_kategori: row.id_kategori,
    id_supplier: row.id_supplier,
    barcode: row.barcode,
    nama_barang: row.nama_barang,
    satuan: row.satuan,
    harga_jual: decimalToSafeNumber(row.harga_jual),
    stok: row.stok,
    stok_minimum: row.stok_minimum,
    tanggal_kadaluarsa: row.tanggal_kadaluarsa ? row.tanggal_kadaluarsa.toISOString() : null,
    is_active: row.is_active,
    created_at: row.created_at ? row.created_at.toISOString() : null,
    updated_at: row.updated_at ? row.updated_at.toISOString() : null,
    kategori: row.kategori || null,
    supplier: row.supplier || null,
    is_konsinyasi: isKonsinyasi,
    is_stok_habis: row.stok === 0,
    is_stok_menipis: row.stok <= row.stok_minimum,
    ...expiryMeta,
  };

  // SKPL-NF-06: hanya role OWNER yang boleh menerima field harga_modal.
  if (includeHargaModal) {
    formatted.harga_modal = decimalToSafeNumber(row.harga_modal);
  }

  return formatted;
}

async function assertUniqueBarcode(barcode, excludeId = null) {
  if (!barcode) return;
  const existing = await prisma.barang.findFirst({
    where: { barcode },
    select: { id_barang: true, nama_barang: true, is_active: true },
  });
  if (existing && (excludeId === null || existing.id_barang !== excludeId)) {
    const statusNote = existing.is_active ? "" : " (arsip nonaktif)";
    throw new ServiceError(
      `Kode barcode "${barcode}" sudah terdaftar pada produk "${existing.nama_barang}"${statusNote}.`,
      409
    );
  }
}

async function assertCategoryAndSupplierExist(idKategori, idSupplier) {
  const [kategori, supplier] = await Promise.all([
    prisma.kategori.findUnique({
      where: { id_kategori: idKategori },
      select: { id_kategori: true },
    }),
    prisma.supplier.findUnique({
      where: { id_supplier: idSupplier },
      select: { id_supplier: true },
    }),
  ]);

  if (!kategori) {
    throw new ServiceError("Kategori produk yang dipilih tidak ditemukan.", 404);
  }
  if (!supplier) {
    throw new ServiceError("Supplier mitra yang dipilih tidak ditemukan.", 404);
  }
}

function normalizeTipeFilter(raw) {
  const value = typeof raw === "string" ? raw.trim() : "";
  if (!value || value === "Semua") return "Semua";
  if (value === "Reguler" || value === "Reguler Toko" || value === "Biasa") return "Reguler";
  if (value === "Konsinyasi") return "Konsinyasi";
  throw new ServiceError('Filter tipe produk hanya boleh "Semua", "Reguler", atau "Konsinyasi".', 400);
}

function normalizeStatusStokFilter(raw) {
  const value = typeof raw === "string" ? raw.trim() : "";
  if (!value || value === "Semua") return "Semua";
  const upper = value.toUpperCase();
  if (upper === "MENIPIS" || upper === "STOK MENIPIS" || upper === "STOK_MENIPIS") return "MENIPIS";
  if (upper === "HABIS") return "HABIS";
  if (upper === "KADALUARSA" || upper === "MENDEKATI KADALUARSA" || upper === "MENDEKATI_KADALUARSA") {
    return "KADALUARSA";
  }
  throw new ServiceError("Filter status stok tidak valid.", 400);
}

function normalizePagination(pageRaw, limitRaw) {
  const parsedPage = Number.parseInt(String(pageRaw ?? "1"), 10);
  const parsedLimit = Number.parseInt(String(limitRaw ?? String(DEFAULT_PAGE_SIZE)), 10);

  const page = Number.isInteger(parsedPage) && parsedPage > 0 ? parsedPage : 1;
  const limit =
    Number.isInteger(parsedLimit) && parsedLimit > 0
      ? Math.min(parsedLimit, MAX_PAGE_SIZE)
      : DEFAULT_PAGE_SIZE;

  return { page, limit };
}

export async function listBarang({
  search = "",
  idKategori = "",
  tipe = "Semua",
  statusStok = "Semua",
  page = 1,
  limit = DEFAULT_PAGE_SIZE,
  includeHargaModal = true,
} = {}) {
  const normalizedTipe = normalizeTipeFilter(tipe);
  const normalizedStatusStok = normalizeStatusStokFilter(statusStok);
  const paginationParams = normalizePagination(page, limit);

  let kategoriFilterId = null;
  if (idKategori !== undefined && idKategori !== null && String(idKategori).trim() !== "") {
    kategoriFilterId = parsePositiveIntId(idKategori, "ID kategori");
  }

  const allActiveRows = await prisma.barang.findMany({
    where: { is_active: true },
    include: BARANG_INCLUDE,
    orderBy: [{ nama_barang: "asc" }, { id_barang: "asc" }],
  });

  const referenceDate = new Date();
  const formattedAll = allActiveRows.map((row) =>
    formatBarangRow(row, { includeHargaModal, referenceDate })
  );

  const stats = {
    totalProduk: formattedAll.length,
    totalReguler: formattedAll.filter((item) => !item.is_konsinyasi).length,
    totalKonsinyasi: formattedAll.filter((item) => item.is_konsinyasi).length,
    totalStokMenipis: formattedAll.filter((item) => item.is_stok_menipis).length,
    totalStokHabis: formattedAll.filter((item) => item.is_stok_habis).length,
    totalMendekatiKadaluarsa: formattedAll.filter((item) => item.is_mendekati_kadaluarsa).length,
  };

  const query = typeof search === "string" ? search.trim().toLowerCase() : "";

  let filtered = formattedAll.filter((item) => {
    if (kategoriFilterId !== null && item.id_kategori !== kategoriFilterId) {
      return false;
    }
    if (normalizedTipe === "Reguler" && item.is_konsinyasi) {
      return false;
    }
    if (normalizedTipe === "Konsinyasi" && !item.is_konsinyasi) {
      return false;
    }
    if (normalizedStatusStok === "MENIPIS" && !item.is_stok_menipis) {
      return false;
    }
    if (normalizedStatusStok === "HABIS" && !item.is_stok_habis) {
      return false;
    }
    if (normalizedStatusStok === "KADALUARSA" && !item.is_mendekati_kadaluarsa) {
      return false;
    }
    if (query) {
      const namaMatch = item.nama_barang.toLowerCase().includes(query);
      const barcodeMatch = item.barcode ? item.barcode.toLowerCase().includes(query) : false;
      return namaMatch || barcodeMatch;
    }
    return true;
  });

  // Prioritaskan hasil barcode eksak saat kasir/owner memindai barcode.
  if (query) {
    filtered = filtered.sort((a, b) => {
      const aExact = a.barcode && a.barcode.toLowerCase() === query ? 0 : 1;
      const bExact = b.barcode && b.barcode.toLowerCase() === query ? 0 : 1;
      return aExact - bExact;
    });
  }

  const totalItems = filtered.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / paginationParams.limit));
  const currentPage = Math.min(paginationParams.page, totalPages);
  const startIndex = (currentPage - 1) * paginationParams.limit;
  const barangs = filtered.slice(startIndex, startIndex + paginationParams.limit);

  return {
    barangs,
    pagination: {
      page: currentPage,
      limit: paginationParams.limit,
      totalItems,
      totalPages,
    },
    stats,
  };
}

export async function createBarang({
  barcode,
  nama_barang,
  id_kategori,
  id_supplier,
  satuan,
  harga_modal,
  harga_jual,
  stok,
  stok_minimum,
  tanggal_kadaluarsa,
}) {
  const normalizedBarcode = normalizeBarcode(barcode);
  const normalizedNama = normalizeNamaBarang(nama_barang);
  const idKategori = parsePositiveIntId(id_kategori, "Kategori produk");
  const idSupplier = parsePositiveIntId(id_supplier, "Supplier mitra");
  const normalizedSatuan = normalizeSatuan(satuan);
  const hargaModal = parseNominalDecimal(harga_modal, "Harga modal");
  const hargaJual = parseNominalDecimal(harga_jual, "Harga jual");
  const stokAwal = parseIntegerField(stok, "Stok awal", { min: 0 });
  const stokMinimum = parseIntegerField(stok_minimum, "Batas minimum stok", {
    min: 0,
    defaultValue: 5,
  });
  const expiredAt = normalizeTanggalKadaluarsa(tanggal_kadaluarsa);

  await assertUniqueBarcode(normalizedBarcode);
  await assertCategoryAndSupplierExist(idKategori, idSupplier);

  try {
    const created = await prisma.barang.create({
      data: {
        barcode: normalizedBarcode,
        nama_barang: normalizedNama,
        id_kategori: idKategori,
        id_supplier: idSupplier,
        satuan: normalizedSatuan,
        harga_modal: hargaModal,
        harga_jual: hargaJual,
        stok: stokAwal,
        stok_minimum: stokMinimum,
        tanggal_kadaluarsa: expiredAt,
        is_active: true,
      },
      include: BARANG_INCLUDE,
    });

    return formatBarangRow(created, { includeHargaModal: true });
  } catch (error) {
    if (error?.code === "P2002") {
      throw new ServiceError(`Kode barcode "${normalizedBarcode}" sudah terdaftar.`, 409);
    }
    throw error;
  }
}

export async function updateBarang(
  idBarang,
  {
    barcode,
    nama_barang,
    id_kategori,
    id_supplier,
    satuan,
    harga_modal,
    harga_jual,
    stok,
    stok_minimum,
    tanggal_kadaluarsa,
  }
) {
  const targetId = parsePositiveIntId(idBarang, "ID barang");

  const existing = await prisma.barang.findUnique({
    where: { id_barang: targetId },
    select: {
      id_barang: true,
      id_kategori: true,
      id_supplier: true,
      is_active: true,
    },
  });

  if (!existing || !existing.is_active) {
    throw new ServiceError("Data barang tidak ditemukan atau sudah dinonaktifkan.", 404);
  }

  const updateData = {};

  if (barcode !== undefined) {
    const normalizedBarcode = normalizeBarcode(barcode);
    await assertUniqueBarcode(normalizedBarcode, targetId);
    updateData.barcode = normalizedBarcode;
  }

  if (nama_barang !== undefined) {
    updateData.nama_barang = normalizeNamaBarang(nama_barang);
  }

  if (satuan !== undefined) {
    updateData.satuan = normalizeSatuan(satuan);
  }

  if (harga_modal !== undefined) {
    updateData.harga_modal = parseNominalDecimal(harga_modal, "Harga modal");
  }

  if (harga_jual !== undefined) {
    updateData.harga_jual = parseNominalDecimal(harga_jual, "Harga jual");
  }

  if (stok !== undefined) {
    updateData.stok = parseIntegerField(stok, "Stok barang", { min: 0 });
  }

  if (stok_minimum !== undefined) {
    updateData.stok_minimum = parseIntegerField(stok_minimum, "Batas minimum stok", { min: 0 });
  }

  if (tanggal_kadaluarsa !== undefined) {
    updateData.tanggal_kadaluarsa = normalizeTanggalKadaluarsa(tanggal_kadaluarsa);
  }

  const nextKategoriId =
    id_kategori !== undefined ? parsePositiveIntId(id_kategori, "Kategori produk") : existing.id_kategori;
  const nextSupplierId =
    id_supplier !== undefined ? parsePositiveIntId(id_supplier, "Supplier mitra") : existing.id_supplier;

  if (id_kategori !== undefined || id_supplier !== undefined) {
    await assertCategoryAndSupplierExist(nextKategoriId, nextSupplierId);
    if (id_kategori !== undefined) updateData.id_kategori = nextKategoriId;
    if (id_supplier !== undefined) updateData.id_supplier = nextSupplierId;
  }

  if (Object.keys(updateData).length === 0) {
    throw new ServiceError("Tidak ada data barang yang diperbarui.", 400);
  }

  try {
    const updated = await prisma.barang.update({
      where: { id_barang: targetId },
      data: updateData,
      include: BARANG_INCLUDE,
    });

    return formatBarangRow(updated, { includeHargaModal: true });
  } catch (error) {
    if (error?.code === "P2002") {
      throw new ServiceError("Kode barcode sudah digunakan oleh produk lain.", 409);
    }
    throw error;
  }
}

export async function restockBarang(idBarang, { qtyMasuk }, { includeHargaModal = true } = {}) {
  const targetId = parsePositiveIntId(idBarang, "ID barang");
  const qty = parseIntegerField(qtyMasuk, "Jumlah stok masuk", { min: 1 });

  const updated = await prisma.$transaction(async (tx) => {
    const existing = await tx.barang.findUnique({
      where: { id_barang: targetId },
      select: { id_barang: true, stok: true, is_active: true },
    });

    if (!existing || !existing.is_active) {
      throw new ServiceError("Data barang tidak ditemukan atau sudah dinonaktifkan.", 404);
    }

    if (existing.stok + qty > 2147483647) {
      throw new ServiceError("Total stok melebihi batas maksimum sistem.", 400);
    }

    return tx.barang.update({
      where: { id_barang: targetId },
      data: {
        stok: { increment: qty },
      },
      include: BARANG_INCLUDE,
    });
  });

  return formatBarangRow(updated, { includeHargaModal });
}

export async function softDeleteBarang(idBarang) {
  const targetId = parsePositiveIntId(idBarang, "ID barang");

  const existing = await prisma.barang.findUnique({
    where: { id_barang: targetId },
    select: { id_barang: true, nama_barang: true, is_active: true },
  });

  if (!existing || !existing.is_active) {
    throw new ServiceError("Data barang tidak ditemukan atau sudah dinonaktifkan.", 404);
  }

  // SKPL-F-08 & SD-O-02C: soft-delete agar histori DetailTransaksi tetap aman.
  await prisma.barang.update({
    where: { id_barang: targetId },
    data: { is_active: false },
  });

  return {
    id_barang: existing.id_barang,
    nama_barang: existing.nama_barang,
  };
}

export async function scanBarangByBarcode(rawCode, { includeHargaModal = false } = {}) {
  const code = typeof rawCode === "string" ? rawCode.trim() : "";
  if (!code) {
    throw new ServiceError("Kode barcode wajib diisi untuk pemindaian.", 400);
  }
  if (code.length > 100) {
    throw new ServiceError("Kode barcode maksimal 100 karakter.", 400);
  }

  const row = await prisma.barang.findFirst({
    where: {
      barcode: code,
      is_active: true,
    },
    include: BARANG_INCLUDE,
  });

  if (!row) {
    throw new ServiceError(`Barang dengan barcode "${code}" tidak ditemukan.`, 404);
  }

  return formatBarangRow(row, { includeHargaModal });
}
