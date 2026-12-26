import { Prisma } from "@prisma/client";
import prisma from "@/lib/prisma";
import { parsePositiveIntId, ServiceError } from "@/lib/service-error";

const ALLOWED_PAYMENT_METHODS = new Set(["Semua", "Tunai", "QRIS", "Transfer"]);
const SHORT_DAY_NAMES = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];

function decimalToSafeNumber(value) {
  if (value === undefined || value === null) return 0;
  return Number(value.toString());
}

function toLocalDateKey(date) {
  const yyyy = String(date.getFullYear());
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function parseYmdDate(rawDate, fieldLabel) {
  const trimmed = typeof rawDate === "string" ? rawDate.trim() : "";
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (!match) {
    throw new ServiceError(`Format ${fieldLabel} harus YYYY-MM-DD.`, 400);
  }

  const year = Number.parseInt(match[1], 10);
  const month = Number.parseInt(match[2], 10);
  const day = Number.parseInt(match[3], 10);
  const parsed = new Date(year, month - 1, day, 0, 0, 0, 0);

  if (
    Number.isNaN(parsed.getTime()) ||
    parsed.getFullYear() !== year ||
    parsed.getMonth() !== month - 1 ||
    parsed.getDate() !== day
  ) {
    throw new ServiceError(`${fieldLabel} tidak valid.`, 400);
  }

  return parsed;
}

export function resolveDateRange({ startDate = "", endDate = "", preset = "hari_ini" } = {}) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const hasStart = typeof startDate === "string" && startDate.trim() !== "";
  const hasEnd = typeof endDate === "string" && endDate.trim() !== "";

  let start;
  let end;

  if (hasStart || hasEnd) {
    start = hasStart ? parseYmdDate(startDate, "tanggal mulai") : new Date(today);
    end = hasEnd ? parseYmdDate(endDate, "tanggal akhir") : new Date(start);
  } else if (preset === "7_hari") {
    start = new Date(today);
    start.setDate(start.getDate() - 6);
    end = new Date(today);
  } else if (preset === "bulan_ini") {
    start = new Date(today.getFullYear(), today.getMonth(), 1, 0, 0, 0, 0);
    end = new Date(today);
  } else {
    start = new Date(today);
    end = new Date(today);
  }

  if (start.getTime() > end.getTime()) {
    throw new ServiceError("Tanggal mulai tidak boleh melebihi tanggal akhir.", 400);
  }

  const endBoundary = new Date(end);
  endBoundary.setHours(23, 59, 59, 999);

  return {
    start,
    end: endBoundary,
    startDateStr: toLocalDateKey(start),
    endDateStr: toLocalDateKey(end),
  };
}

function normalizeMetodeFilter(raw) {
  const value = typeof raw === "string" ? raw.trim() : "";
  if (!value || value === "Semua") return "Semua";
  if (!ALLOWED_PAYMENT_METHODS.has(value)) {
    throw new ServiceError(
      'Filter metode pembayaran harus berupa "Semua", "Tunai", "QRIS", atau "Transfer".',
      400
    );
  }
  return value;
}

function computeDetailProfitDecimals(detail) {
  const qty = Number(detail.jumlah || 0);
  const hargaSatuanDec = new Prisma.Decimal(detail.harga_satuan ?? 0);
  const hargaModalDec = new Prisma.Decimal(detail.harga_modal ?? 0);
  const subtotalDec = new Prisma.Decimal(detail.subtotal ?? hargaSatuanDec.mul(qty));
  const modalTotalDec = hargaModalDec.mul(qty);
  const labaDec = subtotalDec.minus(modalTotalDec);
  return { subtotalDec, modalTotalDec, labaDec };
}

export async function getDashboardRingkasan() {
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  const startOf7Days = new Date(startOfToday);
  startOf7Days.setDate(startOf7Days.getDate() - 6);

  const [
    transaksiHariIniRows,
    transaksi7HariRows,
    shiftAktifRows,
    totalProdukAktif,
    totalKategori,
    totalSupplier,
    barangAktifRows,
    topProdukGroups,
    transaksiTerbaruRows,
    daftarPetugasRows,
  ] = await Promise.all([
    prisma.transaksi.findMany({
      where: { tanggal_transaksi: { gte: startOfToday } },
      select: {
        id_transaksi: true,
        total_harga: true,
        detail_transaksis: {
          select: {
            jumlah: true,
            harga_modal: true,
            harga_satuan: true,
            subtotal: true,
          },
        },
      },
    }),
    prisma.transaksi.findMany({
      where: { tanggal_transaksi: { gte: startOf7Days } },
      select: {
        tanggal_transaksi: true,
        total_harga: true,
      },
    }),
    prisma.shift.findMany({
      where: { status: "AKTIF" },
      orderBy: { waktu_buka: "desc" },
      include: {
        user: {
          select: {
            id_user: true,
            nama_lengkap: true,
            username: true,
          },
        },
        _count: {
          select: { transaksis: true },
        },
      },
    }),
    prisma.barang.count({ where: { is_active: true } }),
    prisma.kategori.count(),
    prisma.supplier.count(),
    prisma.barang.findMany({
      where: { is_active: true },
      include: {
        kategori: { select: { id_kategori: true, nama_kategori: true } },
        supplier: { select: { id_supplier: true, nama_supplier: true, jenis_supplier: true } },
      },
      orderBy: [{ stok: "asc" }, { nama_barang: "asc" }],
    }),
    prisma.detailTransaksi.groupBy({
      by: ["id_barang"],
      _sum: {
        jumlah: true,
        subtotal: true,
      },
      orderBy: {
        _sum: {
          jumlah: "desc",
        },
      },
      take: 5,
    }),
    prisma.transaksi.findMany({
      take: 6,
      orderBy: [{ tanggal_transaksi: "desc" }, { id_transaksi: "desc" }],
      include: {
        user: {
          select: {
            id_user: true,
            nama_lengkap: true,
            username: true,
          },
        },
        detail_transaksis: {
          select: {
            jumlah: true,
          },
        },
      },
    }),
    prisma.user.findMany({
      orderBy: [{ role: "asc" }, { created_at: "desc" }],
      take: 8,
      select: {
        id_user: true,
        nama_lengkap: true,
        username: true,
        role: true,
        is_active: true,
        shifts: {
          where: { status: "AKTIF" },
          orderBy: { waktu_buka: "desc" },
          take: 1,
          select: {
            id_shift: true,
            waktu_buka: true,
            total_penjualan_tunai: true,
            _count: { select: { transaksis: true } },
          },
        },
      },
    }),
  ]);

  let omzetHariIniDec = new Prisma.Decimal(0);
  let modalHariIniDec = new Prisma.Decimal(0);
  let labaKotorHariIniDec = new Prisma.Decimal(0);

  for (const tx of transaksiHariIniRows) {
    omzetHariIniDec = omzetHariIniDec.plus(new Prisma.Decimal(tx.total_harga ?? 0));
    for (const detail of tx.detail_transaksis) {
      const { modalTotalDec, labaDec } = computeDetailProfitDecimals(detail);
      modalHariIniDec = modalHariIniDec.plus(modalTotalDec);
      labaKotorHariIniDec = labaKotorHariIniDec.plus(labaDec);
    }
  }

  // Susun tren 7 hari terakhir secara berurutan (hari ini di paling kanan).
  const dayMap = new Map();
  for (let offset = 6; offset >= 0; offset -= 1) {
    const d = new Date(startOfToday);
    d.setDate(d.getDate() - offset);
    const dateKey = toLocalDateKey(d);
    dayMap.set(dateKey, {
      dateKey,
      dayLabel: SHORT_DAY_NAMES[d.getDay()],
      dateLabel: new Intl.DateTimeFormat("id-ID", {
        day: "2-digit",
        month: "short",
      }).format(d),
      omzetDec: new Prisma.Decimal(0),
      jumlahTransaksi: 0,
    });
  }

  for (const tx of transaksi7HariRows) {
    const key = toLocalDateKey(new Date(tx.tanggal_transaksi));
    const bucket = dayMap.get(key);
    if (bucket) {
      bucket.omzetDec = bucket.omzetDec.plus(new Prisma.Decimal(tx.total_harga ?? 0));
      bucket.jumlahTransaksi += 1;
    }
  }

  const tren7Hari = Array.from(dayMap.values()).map((bucket) => ({
    dateKey: bucket.dateKey,
    dayLabel: bucket.dayLabel,
    dateLabel: bucket.dateLabel,
    totalOmzet: decimalToSafeNumber(bucket.omzetDec),
    jumlahTransaksi: bucket.jumlahTransaksi,
  }));

  // SKPL-F-18: stok <= stok_minimum
  const lowStockAll = barangAktifRows.filter((item) => item.stok <= item.stok_minimum);
  const stokMenipisItems = lowStockAll.slice(0, 8).map((item) => ({
    id_barang: item.id_barang,
    barcode: item.barcode,
    nama_barang: item.nama_barang,
    satuan: item.satuan,
    stok: item.stok,
    stok_minimum: item.stok_minimum,
    is_stok_habis: item.stok === 0,
    is_konsinyasi: item.supplier?.jenis_supplier === "Konsinyasi",
    kategori: item.kategori,
    supplier: item.supplier,
  }));

  // Enrich Top 5 produk terlaris.
  const topBarangIds = topProdukGroups.map((g) => g.id_barang);
  const topBarangRows =
    topBarangIds.length > 0
      ? await prisma.barang.findMany({
          where: { id_barang: { in: topBarangIds } },
          select: {
            id_barang: true,
            nama_barang: true,
            satuan: true,
            stok: true,
            is_active: true,
            supplier: { select: { nama_supplier: true, jenis_supplier: true } },
          },
        })
      : [];
  const topBarangMap = new Map(topBarangRows.map((b) => [b.id_barang, b]));

  const topProduk = topProdukGroups.map((group, index) => {
    const prod = topBarangMap.get(group.id_barang);
    return {
      peringkat: index + 1,
      id_barang: group.id_barang,
      nama_barang: prod?.nama_barang || `Produk #${group.id_barang}`,
      satuan: prod?.satuan || "Pcs",
      stok: prod?.stok ?? 0,
      is_active: prod?.is_active ?? true,
      is_konsinyasi: prod?.supplier?.jenis_supplier === "Konsinyasi",
      totalTerjual: Number(group._sum.jumlah ?? 0),
      totalOmzet: decimalToSafeNumber(group._sum.subtotal ?? 0),
    };
  });

  const shiftAktif = shiftAktifRows.map((shift) => ({
    id_shift: shift.id_shift,
    id_user: shift.id_user,
    waktu_buka: shift.waktu_buka.toISOString(),
    saldo_awal: decimalToSafeNumber(shift.saldo_awal),
    total_penjualan_tunai: decimalToSafeNumber(shift.total_penjualan_tunai),
    jumlah_transaksi: shift._count?.transaksis ?? 0,
    user: shift.user,
  }));

  const transaksiTerbaru = transaksiTerbaruRows.map((tx) => ({
    id_transaksi: tx.id_transaksi,
    no_faktur: tx.no_faktur,
    tanggal_transaksi: tx.tanggal_transaksi.toISOString(),
    total_harga: decimalToSafeNumber(tx.total_harga),
    metode_pembayaran: tx.metode_pembayaran,
    jumlah_item: tx.detail_transaksis.reduce((sum, d) => sum + d.jumlah, 0),
    user: tx.user,
  }));

  const daftarPetugas = daftarPetugasRows.map((akun) => {
    const active = akun.shifts[0] || null;
    return {
      id_user: akun.id_user,
      nama_lengkap: akun.nama_lengkap,
      username: akun.username,
      role: akun.role,
      is_active: akun.is_active,
      sedangShift: Boolean(active),
      activeShift: active
        ? {
            id_shift: active.id_shift,
            waktu_buka: active.waktu_buka.toISOString(),
            total_penjualan_tunai: decimalToSafeNumber(active.total_penjualan_tunai),
            jumlah_transaksi: active._count?.transaksis ?? 0,
          }
        : null,
    };
  });

  return {
    kpi: {
      omzetHariIni: decimalToSafeNumber(omzetHariIniDec),
      modalHariIni: decimalToSafeNumber(modalHariIniDec),
      labaKotorHariIni: decimalToSafeNumber(labaKotorHariIniDec),
      jumlahTransaksiHariIni: transaksiHariIniRows.length,
      shiftAktifCount: shiftAktif.length,
      totalProdukAktif,
      totalKategori,
      totalSupplier,
      stokMenipisCount: lowStockAll.length,
      stokHabisCount: lowStockAll.filter((b) => b.stok === 0).length,
    },
    tren7Hari,
    topProduk,
    stokMenipis: stokMenipisItems,
    shiftAktif,
    transaksiTerbaru,
    daftarPetugas,
  };
}

export async function getLaporanKeuangan({
  startDate = "",
  endDate = "",
  preset = "hari_ini",
  metode = "Semua",
} = {}) {
  const range = resolveDateRange({ startDate, endDate, preset });
  const normalizedMetode = normalizeMetodeFilter(metode);

  const where = {
    tanggal_transaksi: {
      gte: range.start,
      lte: range.end,
    },
  };

  if (normalizedMetode !== "Semua") {
    where.metode_pembayaran = normalizedMetode;
  }

  const rows = await prisma.transaksi.findMany({
    where,
    orderBy: [{ tanggal_transaksi: "desc" }, { id_transaksi: "desc" }],
    include: {
      user: {
        select: {
          id_user: true,
          nama_lengkap: true,
          username: true,
        },
      },
      shift: {
        select: {
          id_shift: true,
          status: true,
          waktu_buka: true,
          waktu_tutup: true,
        },
      },
      detail_transaksis: {
        orderBy: { id_detail: "asc" },
        include: {
          barang: {
            select: {
              id_barang: true,
              barcode: true,
              nama_barang: true,
              satuan: true,
              kategori: { select: { nama_kategori: true } },
              supplier: {
                select: {
                  id_supplier: true,
                  nama_supplier: true,
                  jenis_supplier: true,
                },
              },
            },
          },
        },
      },
    },
  });

  let totalOmzetDec = new Prisma.Decimal(0);
  let totalModalDec = new Prisma.Decimal(0);
  let labaKotorDec = new Prisma.Decimal(0);

  const metodeBuckets = new Map([
    ["Tunai", { metode: "Tunai", nominalDec: new Prisma.Decimal(0), jumlahTransaksi: 0 }],
    ["QRIS", { metode: "QRIS", nominalDec: new Prisma.Decimal(0), jumlahTransaksi: 0 }],
    ["Transfer", { metode: "Transfer", nominalDec: new Prisma.Decimal(0), jumlahTransaksi: 0 }],
  ]);

  const itemMap = new Map();

  const transaksis = rows.map((tx) => {
    const txOmzetDec = new Prisma.Decimal(tx.total_harga ?? 0);
    totalOmzetDec = totalOmzetDec.plus(txOmzetDec);

    const metodeBucket = metodeBuckets.get(tx.metode_pembayaran);
    if (metodeBucket) {
      metodeBucket.nominalDec = metodeBucket.nominalDec.plus(txOmzetDec);
      metodeBucket.jumlahTransaksi += 1;
    }

    let txModalDec = new Prisma.Decimal(0);
    let txLabaDec = new Prisma.Decimal(0);
    let jumlahItem = 0;

    const details = tx.detail_transaksis.map((detail) => {
      jumlahItem += detail.jumlah;
      const { subtotalDec, modalTotalDec, labaDec } = computeDetailProfitDecimals(detail);
      txModalDec = txModalDec.plus(modalTotalDec);
      txLabaDec = txLabaDec.plus(labaDec);

      const existingItem = itemMap.get(detail.id_barang);
      if (existingItem) {
        existingItem.qtyTerjual += detail.jumlah;
        existingItem.omzetDec = existingItem.omzetDec.plus(subtotalDec);
        existingItem.modalDec = existingItem.modalDec.plus(modalTotalDec);
        existingItem.labaDec = existingItem.labaDec.plus(labaDec);
      } else {
        itemMap.set(detail.id_barang, {
          id_barang: detail.id_barang,
          barcode: detail.barang?.barcode || null,
          nama_barang: detail.barang?.nama_barang || `Produk #${detail.id_barang}`,
          satuan: detail.barang?.satuan || "Pcs",
          nama_kategori: detail.barang?.kategori?.nama_kategori || "-",
          nama_supplier: detail.barang?.supplier?.nama_supplier || "-",
          is_konsinyasi: detail.barang?.supplier?.jenis_supplier === "Konsinyasi",
          qtyTerjual: detail.jumlah,
          omzetDec: subtotalDec,
          modalDec: modalTotalDec,
          labaDec,
        });
      }

      return {
        id_detail: detail.id_detail,
        id_barang: detail.id_barang,
        nama_barang: detail.barang?.nama_barang || `Produk #${detail.id_barang}`,
        satuan: detail.barang?.satuan || "Pcs",
        jumlah: detail.jumlah,
        harga_modal: decimalToSafeNumber(detail.harga_modal),
        harga_satuan: decimalToSafeNumber(detail.harga_satuan),
        subtotal: decimalToSafeNumber(subtotalDec),
        laba_kotor: decimalToSafeNumber(labaDec),
      };
    });

    totalModalDec = totalModalDec.plus(txModalDec);
    labaKotorDec = labaKotorDec.plus(txLabaDec);

    return {
      id_transaksi: tx.id_transaksi,
      no_faktur: tx.no_faktur,
      id_user: tx.id_user,
      id_shift: tx.id_shift,
      tanggal_transaksi: tx.tanggal_transaksi.toISOString(),
      metode_pembayaran: tx.metode_pembayaran,
      total_harga: decimalToSafeNumber(txOmzetDec),
      total_bayar: decimalToSafeNumber(tx.total_bayar),
      kembalian: decimalToSafeNumber(tx.kembalian),
      total_modal: decimalToSafeNumber(txModalDec),
      laba_kotor: decimalToSafeNumber(txLabaDec),
      jumlah_item: jumlahItem,
      user: tx.user,
      shift: tx.shift
        ? {
            id_shift: tx.shift.id_shift,
            status: tx.shift.status,
            waktu_buka: tx.shift.waktu_buka.toISOString(),
            waktu_tutup: tx.shift.waktu_tutup ? tx.shift.waktu_tutup.toISOString() : null,
          }
        : null,
      detail_transaksis: details,
    };
  });

  const jumlahTransaksi = transaksis.length;
  const rataRataDec =
    jumlahTransaksi > 0
      ? totalOmzetDec.div(jumlahTransaksi).toDecimalPlaces(0, Prisma.Decimal.ROUND_HALF_UP)
      : new Prisma.Decimal(0);
  const marginPersenDec = totalOmzetDec.gt(0)
    ? labaKotorDec.div(totalOmzetDec).mul(100).toDecimalPlaces(1, Prisma.Decimal.ROUND_HALF_UP)
    : new Prisma.Decimal(0);

  const breakdownMetode = Array.from(metodeBuckets.values()).map((bucket) => {
    const pctDec = totalOmzetDec.gt(0)
      ? bucket.nominalDec.div(totalOmzetDec).mul(100).toDecimalPlaces(1, Prisma.Decimal.ROUND_HALF_UP)
      : new Prisma.Decimal(0);
    return {
      metode: bucket.metode,
      nominal: decimalToSafeNumber(bucket.nominalDec),
      jumlahTransaksi: bucket.jumlahTransaksi,
      persentase: decimalToSafeNumber(pctDec),
    };
  });

  const rekapPerItem = Array.from(itemMap.values())
    .sort((a, b) => {
      if (b.qtyTerjual !== a.qtyTerjual) return b.qtyTerjual - a.qtyTerjual;
      return b.omzetDec.comparedTo(a.omzetDec);
    })
    .map((item) => ({
      id_barang: item.id_barang,
      barcode: item.barcode,
      nama_barang: item.nama_barang,
      satuan: item.satuan,
      nama_kategori: item.nama_kategori,
      nama_supplier: item.nama_supplier,
      is_konsinyasi: item.is_konsinyasi,
      qtyTerjual: item.qtyTerjual,
      totalOmzet: decimalToSafeNumber(item.omzetDec),
      totalModal: decimalToSafeNumber(item.modalDec),
      labaKotor: decimalToSafeNumber(item.labaDec),
    }));

  return {
    filter: {
      startDate: range.startDateStr,
      endDate: range.endDateStr,
      metode: normalizedMetode,
    },
    ringkasan: {
      totalOmzet: decimalToSafeNumber(totalOmzetDec),
      totalModal: decimalToSafeNumber(totalModalDec),
      labaKotor: decimalToSafeNumber(labaKotorDec),
      marginPersen: decimalToSafeNumber(marginPersenDec),
      jumlahTransaksi,
      rataRataTransaksi: decimalToSafeNumber(rataRataDec),
    },
    breakdownMetode,
    rekapPerItem,
    transaksis,
  };
}

export async function getLaporanKonsinyasi({
  startDate = "",
  endDate = "",
  preset = "hari_ini",
  idSupplier = "",
} = {}) {
  const range = resolveDateRange({ startDate, endDate, preset });

  let supplierFilterId = null;
  if (idSupplier !== undefined && idSupplier !== null && String(idSupplier).trim() !== "") {
    supplierFilterId = parsePositiveIntId(idSupplier, "ID supplier konsinyasi");
  }

  const suppliersKonsinyasi = await prisma.supplier.findMany({
    where: { jenis_supplier: "Konsinyasi" },
    orderBy: { nama_supplier: "asc" },
    select: {
      id_supplier: true,
      nama_supplier: true,
      no_telp: true,
      alamat: true,
    },
  });

  if (supplierFilterId !== null) {
    const matchedSupplier = suppliersKonsinyasi.find(
      (s) => s.id_supplier === supplierFilterId
    );
    if (!matchedSupplier) {
      throw new ServiceError("Mitra supplier konsinyasi tidak ditemukan.", 404);
    }
  }

  const detailRows = await prisma.detailTransaksi.findMany({
    where: {
      transaksi: {
        tanggal_transaksi: {
          gte: range.start,
          lte: range.end,
        },
      },
      barang: supplierFilterId
        ? {
            id_supplier: supplierFilterId,
            supplier: { jenis_supplier: "Konsinyasi" },
          }
        : {
            supplier: { jenis_supplier: "Konsinyasi" },
          },
    },
    include: {
      barang: {
        select: {
          id_barang: true,
          barcode: true,
          nama_barang: true,
          satuan: true,
          id_supplier: true,
          supplier: {
            select: {
              id_supplier: true,
              nama_supplier: true,
              no_telp: true,
            },
          },
        },
      },
    },
  });

  let totalOmzetDec = new Prisma.Decimal(0);
  let totalHakSetoranDec = new Prisma.Decimal(0);
  let totalMarginTokoDec = new Prisma.Decimal(0);
  let totalQtyTerjual = 0;

  const itemMap = new Map();
  const supplierMap = new Map();

  for (const detail of detailRows) {
    const { subtotalDec, modalTotalDec, labaDec } = computeDetailProfitDecimals(detail);
    totalOmzetDec = totalOmzetDec.plus(subtotalDec);
    totalHakSetoranDec = totalHakSetoranDec.plus(modalTotalDec);
    totalMarginTokoDec = totalMarginTokoDec.plus(labaDec);
    totalQtyTerjual += detail.jumlah;

    const supId = detail.barang?.supplier?.id_supplier || detail.barang?.id_supplier;
    const supName = detail.barang?.supplier?.nama_supplier || "Mitra Konsinyasi";
    const supTelp = detail.barang?.supplier?.no_telp || null;

    const itemEntry = itemMap.get(detail.id_barang);
    if (itemEntry) {
      itemEntry.qtyTerjual += detail.jumlah;
      itemEntry.omzetDec = itemEntry.omzetDec.plus(subtotalDec);
      itemEntry.hakSetoranDec = itemEntry.hakSetoranDec.plus(modalTotalDec);
      itemEntry.marginTokoDec = itemEntry.marginTokoDec.plus(labaDec);
    } else {
      itemMap.set(detail.id_barang, {
        id_barang: detail.id_barang,
        barcode: detail.barang?.barcode || null,
        nama_barang: detail.barang?.nama_barang || `Produk #${detail.id_barang}`,
        satuan: detail.barang?.satuan || "Pcs",
        id_supplier: supId,
        nama_supplier: supName,
        no_telp: supTelp,
        qtyTerjual: detail.jumlah,
        omzetDec: subtotalDec,
        hakSetoranDec: modalTotalDec,
        marginTokoDec: labaDec,
      });
    }

    const supEntry = supplierMap.get(supId);
    if (supEntry) {
      supEntry.productIds.add(detail.id_barang);
      supEntry.qtyTerjual += detail.jumlah;
      supEntry.omzetDec = supEntry.omzetDec.plus(subtotalDec);
      supEntry.hakSetoranDec = supEntry.hakSetoranDec.plus(modalTotalDec);
      supEntry.marginTokoDec = supEntry.marginTokoDec.plus(labaDec);
    } else {
      supplierMap.set(supId, {
        id_supplier: supId,
        nama_supplier: supName,
        no_telp: supTelp,
        productIds: new Set([detail.id_barang]),
        qtyTerjual: detail.jumlah,
        omzetDec: subtotalDec,
        hakSetoranDec: modalTotalDec,
        marginTokoDec: labaDec,
      });
    }
  }

  const items = Array.from(itemMap.values())
    .sort((a, b) => {
      const supCmp = a.nama_supplier.localeCompare(b.nama_supplier, "id");
      if (supCmp !== 0) return supCmp;
      return b.hakSetoranDec.comparedTo(a.hakSetoranDec);
    })
    .map((row) => ({
      id_barang: row.id_barang,
      barcode: row.barcode,
      nama_barang: row.nama_barang,
      satuan: row.satuan,
      id_supplier: row.id_supplier,
      nama_supplier: row.nama_supplier,
      no_telp: row.no_telp,
      qtyTerjual: row.qtyTerjual,
      totalOmzet: decimalToSafeNumber(row.omzetDec),
      hakSetoranSupplier: decimalToSafeNumber(row.hakSetoranDec),
      marginToko: decimalToSafeNumber(row.marginTokoDec),
    }));

  const rekapSupplier = Array.from(supplierMap.values())
    .sort((a, b) => b.hakSetoranDec.comparedTo(a.hakSetoranDec))
    .map((sup) => ({
      id_supplier: sup.id_supplier,
      nama_supplier: sup.nama_supplier,
      no_telp: sup.no_telp,
      jumlahProduk: sup.productIds.size,
      qtyTerjual: sup.qtyTerjual,
      totalOmzet: decimalToSafeNumber(sup.omzetDec),
      hakSetoranSupplier: decimalToSafeNumber(sup.hakSetoranDec),
      marginToko: decimalToSafeNumber(sup.marginTokoDec),
    }));

  return {
    filter: {
      startDate: range.startDateStr,
      endDate: range.endDateStr,
      idSupplier: supplierFilterId,
    },
    suppliersKonsinyasi,
    ringkasan: {
      totalOmzetKonsinyasi: decimalToSafeNumber(totalOmzetDec),
      totalHakSetoran: decimalToSafeNumber(totalHakSetoranDec),
      totalMarginToko: decimalToSafeNumber(totalMarginTokoDec),
      totalQtyTerjual,
      jumlahMitra: rekapSupplier.length,
      jumlahProduk: items.length,
    },
    rekapSupplier,
    items,
  };
}

function escapeCsvCell(value) {
  if (value === undefined || value === null) return "";
  if (typeof value === "number") return String(value);
  let str = String(value);
  if (/^[=+\-@]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function toCsvRow(cells) {
  return cells.map(escapeCsvCell).join(",");
}

export async function exportLaporanCsv({
  type = "keuangan",
  startDate = "",
  endDate = "",
  preset = "hari_ini",
  metode = "Semua",
  idSupplier = "",
} = {}) {
  const normalizedType = String(type || "keuangan").trim().toLowerCase();

  if (normalizedType === "konsinyasi") {
    const report = await getLaporanKonsinyasi({ startDate, endDate, preset, idSupplier });
    const lines = [
      toCsvRow([
        "Laporan Bagi Hasil Konsinyasi - Kedai Zia Mart",
        `Periode: ${report.filter.startDate} s/d ${report.filter.endDate}`,
      ]),
      "",
      toCsvRow([
        "Mitra Supplier",
        "No. Telepon",
        "Nama Produk",
        "Satuan",
        "Qty Terjual",
        "Omzet Penjualan (Rp)",
        "Hak Setoran Supplier (Rp)",
        "Margin Toko (Rp)",
      ]),
    ];

    for (const item of report.items) {
      lines.push(
        toCsvRow([
          item.nama_supplier,
          item.no_telp || "-",
          item.nama_barang,
          item.satuan,
          item.qtyTerjual,
          item.totalOmzet,
          item.hakSetoranSupplier,
          item.marginToko,
        ])
      );
    }

    lines.push("");
    lines.push(
      toCsvRow([
        "TOTAL",
        "",
        `${report.ringkasan.jumlahProduk} produk`,
        "",
        report.ringkasan.totalQtyTerjual,
        report.ringkasan.totalOmzetKonsinyasi,
        report.ringkasan.totalHakSetoran,
        report.ringkasan.totalMarginToko,
      ])
    );

    const filename = `laporan-konsinyasi-ziamart-${report.filter.startDate}-sd-${report.filter.endDate}.csv`;
    return {
      filename,
      content: `\uFEFF${lines.join("\r\n")}`,
    };
  }

  if (normalizedType !== "keuangan" && normalizedType !== "penjualan") {
    throw new ServiceError('Tipe ekspor laporan hanya boleh "keuangan" atau "konsinyasi".', 400);
  }

  const report = await getLaporanKeuangan({ startDate, endDate, preset, metode });
  const lines = [
    toCsvRow([
      "Laporan Keuangan & Penjualan - Kedai Zia Mart",
      `Periode: ${report.filter.startDate} s/d ${report.filter.endDate}`,
      `Metode: ${report.filter.metode}`,
    ]),
    "",
    toCsvRow(["Ringkasan", "Nominal / Jumlah"]),
    toCsvRow(["Total Omzet (Rp)", report.ringkasan.totalOmzet]),
    toCsvRow(["Total Modal / HPP (Rp)", report.ringkasan.totalModal]),
    toCsvRow(["Laba Kotor (Rp)", report.ringkasan.labaKotor]),
    toCsvRow(["Jumlah Transaksi", report.ringkasan.jumlahTransaksi]),
    "",
    toCsvRow([
      "No. Faktur",
      "Waktu Transaksi",
      "Kasir",
      "Metode Pembayaran",
      "Jumlah Item",
      "Total Omzet (Rp)",
      "Total Modal (Rp)",
      "Laba Kotor (Rp)",
    ]),
  ];

  for (const tx of report.transaksis) {
    lines.push(
      toCsvRow([
        tx.no_faktur,
        new Intl.DateTimeFormat("id-ID", {
          dateStyle: "short",
          timeStyle: "medium",
        }).format(new Date(tx.tanggal_transaksi)),
        tx.user?.nama_lengkap || "-",
        tx.metode_pembayaran,
        tx.jumlah_item,
        tx.total_harga,
        tx.total_modal,
        tx.laba_kotor,
      ])
    );
  }

  const filename = `laporan-keuangan-ziamart-${report.filter.startDate}-sd-${report.filter.endDate}.csv`;
  return {
    filename,
    content: `\uFEFF${lines.join("\r\n")}`,
  };
}
