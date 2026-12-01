import prisma from "@/lib/prisma";
import { parsePositiveIntId, ServiceError } from "@/lib/service-error";

export const VALID_JENIS_SUPPLIER = ["Biasa", "Konsinyasi"];

function normalizeNamaSupplier(raw) {
  const trimmed = typeof raw === "string" ? raw.trim() : "";
  if (!trimmed || trimmed.length < 2) {
    throw new ServiceError("Nama supplier wajib diisi minimal 2 karakter.", 400);
  }
  if (trimmed.length > 150) {
    throw new ServiceError("Nama supplier maksimal 150 karakter.", 400);
  }
  return trimmed;
}

function normalizeNoTelp(raw) {
  if (raw === undefined || raw === null) return null;
  const trimmed = String(raw).trim();
  if (!trimmed) return null;
  if (trimmed.length > 20) {
    throw new ServiceError("Nomor telepon supplier maksimal 20 karakter.", 400);
  }
  return trimmed;
}

function normalizeAlamat(raw) {
  if (raw === undefined || raw === null) return null;
  const trimmed = String(raw).trim();
  return trimmed || null;
}

function normalizeJenisSupplier(raw) {
  const value = typeof raw === "string" ? raw.trim() : "";
  if (!VALID_JENIS_SUPPLIER.includes(value)) {
    throw new ServiceError('Jenis supplier wajib dipilih: "Biasa" atau "Konsinyasi".', 400);
  }
  return value;
}

async function assertUniqueSupplierName(namaSupplier, excludeId = null) {
  const existingRows = await prisma.supplier.findMany({
    select: { id_supplier: true, nama_supplier: true },
  });
  const targetLower = namaSupplier.toLowerCase();
  const duplicate = existingRows.find(
    (row) =>
      row.nama_supplier.trim().toLowerCase() === targetLower &&
      (excludeId === null || row.id_supplier !== excludeId)
  );
  if (duplicate) {
    throw new ServiceError(
      `Supplier "${namaSupplier}" sudah terdaftar. Gunakan nama mitra lain.`,
      409
    );
  }
}

function formatSupplierRow(row) {
  return {
    id_supplier: row.id_supplier,
    nama_supplier: row.nama_supplier,
    no_telp: row.no_telp,
    alamat: row.alamat,
    jenis_supplier: row.jenis_supplier,
    jumlahProduk: row._count?.barangs ?? 0,
  };
}

export async function listSuppliers({ search = "", jenis = "" } = {}) {
  const trimmedJenis = typeof jenis === "string" ? jenis.trim() : "";
  if (trimmedJenis && trimmedJenis !== "Semua" && !VALID_JENIS_SUPPLIER.includes(trimmedJenis)) {
    throw new ServiceError('Filter jenis supplier hanya boleh "Biasa" atau "Konsinyasi".', 400);
  }

  const allRows = await prisma.supplier.findMany({
    include: {
      _count: {
        select: { barangs: true },
      },
    },
    orderBy: { nama_supplier: "asc" },
  });

  const formattedAll = allRows.map(formatSupplierRow);

  const stats = {
    totalMitra: formattedAll.length,
    totalBiasa: formattedAll.filter((s) => s.jenis_supplier === "Biasa").length,
    totalKonsinyasi: formattedAll.filter((s) => s.jenis_supplier === "Konsinyasi").length,
  };

  const query = typeof search === "string" ? search.trim().toLowerCase() : "";
  const suppliers = formattedAll.filter((item) => {
    if (trimmedJenis && trimmedJenis !== "Semua" && item.jenis_supplier !== trimmedJenis) {
      return false;
    }
    if (!query) return true;
    const haystack = [item.nama_supplier, item.no_telp || "", item.alamat || ""]
      .join(" ")
      .toLowerCase();
    return haystack.includes(query);
  });

  return {
    suppliers,
    stats,
  };
}

export async function createSupplier({ nama_supplier, no_telp, alamat, jenis_supplier }) {
  const nama = normalizeNamaSupplier(nama_supplier);
  const telp = normalizeNoTelp(no_telp);
  const addr = normalizeAlamat(alamat);
  const jenis = normalizeJenisSupplier(jenis_supplier);

  await assertUniqueSupplierName(nama);

  const created = await prisma.supplier.create({
    data: {
      nama_supplier: nama,
      no_telp: telp,
      alamat: addr,
      jenis_supplier: jenis,
    },
    include: {
      _count: {
        select: { barangs: true },
      },
    },
  });

  return formatSupplierRow(created);
}

export async function updateSupplier(
  idSupplier,
  { nama_supplier, no_telp, alamat, jenis_supplier }
) {
  const targetId = parsePositiveIntId(idSupplier, "ID supplier");

  const existing = await prisma.supplier.findUnique({
    where: { id_supplier: targetId },
    select: { id_supplier: true },
  });
  if (!existing) {
    throw new ServiceError("Data supplier tidak ditemukan.", 404);
  }

  const updateData = {};

  if (nama_supplier !== undefined) {
    const nama = normalizeNamaSupplier(nama_supplier);
    await assertUniqueSupplierName(nama, targetId);
    updateData.nama_supplier = nama;
  }

  if (no_telp !== undefined) {
    updateData.no_telp = normalizeNoTelp(no_telp);
  }

  if (alamat !== undefined) {
    updateData.alamat = normalizeAlamat(alamat);
  }

  if (jenis_supplier !== undefined) {
    updateData.jenis_supplier = normalizeJenisSupplier(jenis_supplier);
  }

  if (Object.keys(updateData).length === 0) {
    throw new ServiceError("Tidak ada data supplier yang diperbarui.", 400);
  }

  const updated = await prisma.supplier.update({
    where: { id_supplier: targetId },
    data: updateData,
    include: {
      _count: {
        select: { barangs: true },
      },
    },
  });

  return formatSupplierRow(updated);
}

export async function deleteSupplier(idSupplier) {
  const targetId = parsePositiveIntId(idSupplier, "ID supplier");

  const existing = await prisma.supplier.findUnique({
    where: { id_supplier: targetId },
    select: { id_supplier: true, nama_supplier: true },
  });
  if (!existing) {
    throw new ServiceError("Data supplier tidak ditemukan.", 404);
  }

  // Sesuai SD-O-04C: blokir penghapusan jika masih memasok barang di katalog.
  const jumlahProduk = await prisma.barang.count({
    where: { id_supplier: targetId },
  });

  if (jumlahProduk > 0) {
    throw new ServiceError(
      `Supplier "${existing.nama_supplier}" tidak dapat dihapus karena masih terhubung dengan ${jumlahProduk} produk. Alihkan supplier produk terkait terlebih dahulu.`,
      409
    );
  }

  await prisma.supplier.delete({
    where: { id_supplier: targetId },
  });

  return {
    id_supplier: existing.id_supplier,
    nama_supplier: existing.nama_supplier,
  };
}
