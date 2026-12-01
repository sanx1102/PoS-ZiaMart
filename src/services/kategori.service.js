import prisma from "@/lib/prisma";
import { parsePositiveIntId, ServiceError } from "@/lib/service-error";

function normalizeNamaKategori(raw) {
  const trimmed = typeof raw === "string" ? raw.trim() : "";
  if (!trimmed || trimmed.length < 2) {
    throw new ServiceError("Nama kategori wajib diisi minimal 2 karakter.", 400);
  }
  if (trimmed.length > 100) {
    throw new ServiceError("Nama kategori maksimal 100 karakter.", 400);
  }
  return trimmed;
}

async function assertUniqueKategoriName(namaKategori, excludeId = null) {
  const existingRows = await prisma.kategori.findMany({
    select: { id_kategori: true, nama_kategori: true },
  });
  const targetLower = namaKategori.toLowerCase();
  const duplicate = existingRows.find(
    (row) =>
      row.nama_kategori.trim().toLowerCase() === targetLower &&
      (excludeId === null || row.id_kategori !== excludeId)
  );
  if (duplicate) {
    throw new ServiceError(
      `Kategori "${namaKategori}" sudah terdaftar. Gunakan nama kategori lain.`,
      409
    );
  }
}

function formatKategoriRow(row) {
  return {
    id_kategori: row.id_kategori,
    nama_kategori: row.nama_kategori,
    jumlahProduk: row._count?.barangs ?? 0,
  };
}

export async function listKategori({ search = "" } = {}) {
  const allRows = await prisma.kategori.findMany({
    include: {
      _count: {
        select: { barangs: true },
      },
    },
    orderBy: { nama_kategori: "asc" },
  });

  const formattedAll = allRows.map(formatKategoriRow);

  const totalKategori = formattedAll.length;
  const totalBarangTerkategori = formattedAll.reduce((sum, item) => sum + item.jumlahProduk, 0);

  let kategoriTerbanyak = null;
  for (const item of formattedAll) {
    if (
      item.jumlahProduk > 0 &&
      (!kategoriTerbanyak || item.jumlahProduk > kategoriTerbanyak.jumlahProduk)
    ) {
      kategoriTerbanyak = {
        id_kategori: item.id_kategori,
        nama_kategori: item.nama_kategori,
        jumlahProduk: item.jumlahProduk,
      };
    }
  }

  const query = typeof search === "string" ? search.trim().toLowerCase() : "";
  const kategoris = query
    ? formattedAll.filter((item) => item.nama_kategori.toLowerCase().includes(query))
    : formattedAll;

  return {
    kategoris,
    stats: {
      totalKategori,
      totalBarangTerkategori,
      kategoriTerbanyak,
    },
  };
}

export async function createKategori({ nama_kategori }) {
  const nama = normalizeNamaKategori(nama_kategori);
  await assertUniqueKategoriName(nama);

  const created = await prisma.kategori.create({
    data: { nama_kategori: nama },
    include: {
      _count: {
        select: { barangs: true },
      },
    },
  });

  return formatKategoriRow(created);
}

export async function updateKategori(idKategori, { nama_kategori }) {
  const targetId = parsePositiveIntId(idKategori, "ID kategori");

  const existing = await prisma.kategori.findUnique({
    where: { id_kategori: targetId },
    select: { id_kategori: true },
  });
  if (!existing) {
    throw new ServiceError("Kategori barang tidak ditemukan.", 404);
  }

  const nama = normalizeNamaKategori(nama_kategori);
  await assertUniqueKategoriName(nama, targetId);

  const updated = await prisma.kategori.update({
    where: { id_kategori: targetId },
    data: { nama_kategori: nama },
    include: {
      _count: {
        select: { barangs: true },
      },
    },
  });

  return formatKategoriRow(updated);
}

export async function deleteKategori(idKategori) {
  const targetId = parsePositiveIntId(idKategori, "ID kategori");

  const existing = await prisma.kategori.findUnique({
    where: { id_kategori: targetId },
    select: { id_kategori: true, nama_kategori: true },
  });
  if (!existing) {
    throw new ServiceError("Kategori barang tidak ditemukan.", 404);
  }

  // Sesuai UC-O-03 & SD-O-03C: blokir penghapusan jika masih ada produk berelasi.
  const jumlahProduk = await prisma.barang.count({
    where: { id_kategori: targetId },
  });

  if (jumlahProduk > 0) {
    throw new ServiceError(
      `Kategori "${existing.nama_kategori}" tidak dapat dihapus karena masih digunakan oleh ${jumlahProduk} produk. Pindahkan produk ke kategori lain terlebih dahulu.`,
      409
    );
  }

  await prisma.kategori.delete({
    where: { id_kategori: targetId },
  });

  return {
    id_kategori: existing.id_kategori,
    nama_kategori: existing.nama_kategori,
  };
}
