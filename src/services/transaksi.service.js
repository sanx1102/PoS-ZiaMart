import bcrypt from "bcryptjs";
import { Prisma } from "@prisma/client";
import prisma from "@/lib/prisma";
import { parsePositiveIntId, ServiceError } from "@/lib/service-error";

const ALLOWED_PAYMENT_METHODS = new Set(["Tunai", "QRIS", "Transfer"]);
const MAX_DECIMAL_STR = "9999999999.99";
const MAX_INVOICE_RETRY = 5;

function decimalToSafeNumber(value) {
  if (value === undefined || value === null) return 0;
  return Number(value.toString());
}

function formatRupiahText(decimalValue) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(decimalToSafeNumber(decimalValue));
}

function parseNonNegativeNominal(raw, fieldLabel) {
  if (raw === undefined || raw === null || typeof raw === "boolean" || typeof raw === "object") {
    throw new ServiceError(`${fieldLabel} wajib diisi dengan nominal angka yang valid.`, 400);
  }
  if (typeof raw === "number" && !Number.isFinite(raw)) {
    throw new ServiceError(`${fieldLabel} tidak valid.`, 400);
  }

  const trimmed = String(raw).trim();
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) {
    throw new ServiceError(`${fieldLabel} harus berupa nominal angka non-negatif yang valid.`, 400);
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

function normalizePaymentMethod(raw) {
  const value = typeof raw === "string" ? raw.trim() : "";
  if (!ALLOWED_PAYMENT_METHODS.has(value)) {
    throw new ServiceError(
      'Metode pembayaran harus berupa "Tunai", "QRIS", atau "Transfer".',
      400
    );
  }
  return value;
}

function normalizeAndMergeItems(rawItems) {
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    throw new ServiceError("Keranjang belanja tidak boleh kosong.", 400);
  }
  if (rawItems.length > 200) {
    throw new ServiceError("Jumlah baris item dalam satu transaksi melebihi batas maksimum.", 400);
  }

  const mergedMap = new Map();
  for (const row of rawItems) {
    const idBarang = parsePositiveIntId(row?.id_barang, "ID barang");
    const rawQty = row?.jumlah;
    if (
      rawQty === undefined ||
      rawQty === null ||
      !/^\d+$/.test(String(rawQty).trim())
    ) {
      throw new ServiceError("Kuantitas barang harus berupa bilangan bulat lebih dari 0.", 400);
    }

    const jumlah = Number.parseInt(String(rawQty).trim(), 10);
    if (!Number.isSafeInteger(jumlah) || jumlah <= 0 || jumlah > 100000) {
      throw new ServiceError("Kuantitas barang harus bernilai antara 1 hingga 100.000.", 400);
    }

    mergedMap.set(idBarang, (mergedMap.get(idBarang) || 0) + jumlah);
  }

  return Array.from(mergedMap.entries()).map(([id_barang, jumlah]) => ({
    id_barang,
    jumlah,
  }));
}

function buildDatePrefix(now = new Date()) {
  const yyyy = String(now.getFullYear());
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const dd = String(now.getDate()).padStart(2, "0");
  return `TRX-${yyyy}${mm}${dd}-`;
}

async function generateNextNoFaktur(tx, retryOffset = 0) {
  const prefix = buildDatePrefix();
  const latest = await tx.transaksi.findFirst({
    where: {
      no_faktur: { startsWith: prefix },
    },
    orderBy: { no_faktur: "desc" },
    select: { no_faktur: true },
  });

  let nextSequence = 1;
  if (latest?.no_faktur) {
    const suffix = latest.no_faktur.slice(prefix.length);
    const parsedSeq = Number.parseInt(suffix, 10);
    if (Number.isInteger(parsedSeq) && parsedSeq >= 1) {
      nextSequence = parsedSeq + 1;
    }
  }

  nextSequence += retryOffset;
  return `${prefix}${String(nextSequence).padStart(4, "0")}`;
}

function serializeTransaksi(row, { includeHargaModal = false } = {}) {
  if (!row) return null;

  const serialized = {
    id_transaksi: row.id_transaksi,
    no_faktur: row.no_faktur,
    id_user: row.id_user,
    id_shift: row.id_shift,
    tanggal_transaksi: row.tanggal_transaksi ? row.tanggal_transaksi.toISOString() : null,
    total_harga: decimalToSafeNumber(row.total_harga),
    total_bayar: decimalToSafeNumber(row.total_bayar),
    kembalian: decimalToSafeNumber(row.kembalian),
    metode_pembayaran: row.metode_pembayaran,
    sumber_transaksi: row.sumber_transaksi,
    user: row.user || null,
    detail_transaksis: Array.isArray(row.detail_transaksis)
      ? row.detail_transaksis.map((detail) => {
          const serializedDetail = {
            id_detail: detail.id_detail,
            id_barang: detail.id_barang,
            nama_barang: detail.barang?.nama_barang || "Produk",
            satuan: detail.barang?.satuan || "Pcs",
            jumlah: detail.jumlah,
            harga_satuan: decimalToSafeNumber(detail.harga_satuan),
            subtotal: decimalToSafeNumber(detail.subtotal),
            barang: detail.barang || null,
          };
          // SKPL-NF-06: hanya OWNER yang boleh menerima harga_modal.
          if (includeHargaModal) {
            serializedDetail.harga_modal = decimalToSafeNumber(detail.harga_modal);
          }
          return serializedDetail;
        })
      : [],
  };

  if (row.shift) {
    serialized.shift = {
      id_shift: row.shift.id_shift,
      id_user: row.shift.id_user,
      waktu_buka: row.shift.waktu_buka ? row.shift.waktu_buka.toISOString() : null,
      waktu_tutup: row.shift.waktu_tutup ? row.shift.waktu_tutup.toISOString() : null,
      status: row.shift.status,
    };
  }

  return serialized;
}

export async function prosesTransaksi(
  { idUser, idShift = null, items, metodePembayaran, totalBayar },
  { includeHargaModal = false } = {}
) {
  const parsedUserId = parsePositiveIntId(idUser, "ID petugas");
  const parsedShiftId =
    idShift !== undefined && idShift !== null && String(idShift).trim() !== ""
      ? parsePositiveIntId(idShift, "ID shift")
      : null;
  const mergedItems = normalizeAndMergeItems(items);
  const metode = normalizePaymentMethod(metodePembayaran);
  const totalBayarDec = parseNonNegativeNominal(totalBayar, "Nominal pembayaran");

  for (let attempt = 0; attempt < MAX_INVOICE_RETRY; attempt += 1) {
    try {
      const created = await prisma.$transaction(async (tx) => {
        // 1. Kunci baris shift agar status AKTIF tidak berubah bersamaan saat tutupShift berjalan.
        if (parsedShiftId) {
          await tx.$queryRaw`SELECT id_shift FROM shift WHERE id_shift = ${parsedShiftId} FOR UPDATE`;
        } else {
          await tx.$queryRaw`SELECT id_shift FROM shift WHERE id_user = ${parsedUserId} AND status = 'AKTIF' ORDER BY waktu_buka DESC LIMIT 1 FOR UPDATE`;
        }

        const activeShift = parsedShiftId
          ? await tx.shift.findUnique({
              where: { id_shift: parsedShiftId },
              select: { id_shift: true, id_user: true, status: true },
            })
          : await tx.shift.findFirst({
              where: { id_user: parsedUserId, status: "AKTIF" },
              orderBy: { waktu_buka: "desc" },
              select: { id_shift: true, id_user: true, status: true },
            });

        if (!activeShift) {
          throw new ServiceError(
            "Shift kasir aktif tidak ditemukan. Buka shift terlebih dahulu sebelum bertransaksi.",
            409
          );
        }
        if (activeShift.id_user !== parsedUserId) {
          throw new ServiceError("Anda tidak berhak memproses transaksi pada shift petugas lain.", 403);
        }
        if (activeShift.status !== "AKTIF") {
          throw new ServiceError("Shift kasir sudah ditutup. Buka shift baru untuk melanjutkan.", 409);
        }

        // 2. Baca data barang terbaru dari DB dan validasi stok.
        const barangIds = mergedItems.map((item) => item.id_barang);
        const barangRows = await tx.barang.findMany({
          where: { id_barang: { in: barangIds } },
          select: {
            id_barang: true,
            nama_barang: true,
            satuan: true,
            harga_modal: true,
            harga_jual: true,
            stok: true,
            is_active: true,
          },
        });
        const barangMap = new Map(barangRows.map((row) => [row.id_barang, row]));

        let totalHargaDec = new Prisma.Decimal(0);
        const detailCreateInputs = [];

        for (const item of mergedItems) {
          const barang = barangMap.get(item.id_barang);
          if (!barang || !barang.is_active) {
            throw new ServiceError(
              `Produk dengan ID ${item.id_barang} tidak ditemukan atau sudah dinonaktifkan.`,
              404
            );
          }

          if (barang.stok <= 0 || barang.stok < item.jumlah) {
            throw new ServiceError(
              `Stok "${barang.nama_barang}" tidak mencukupi (tersisa ${barang.stok} ${barang.satuan}).`,
              409
            );
          }

          // 3. Hitung ulang subtotal dan total belanja di server berdasarkan harga_jual DB.
          const hargaSatuanDec = new Prisma.Decimal(barang.harga_jual);
          const hargaModalDec = new Prisma.Decimal(barang.harga_modal);
          const subtotalDec = hargaSatuanDec.mul(item.jumlah);
          totalHargaDec = totalHargaDec.plus(subtotalDec);

          detailCreateInputs.push({
            id_barang: barang.id_barang,
            jumlah: item.jumlah,
            harga_modal: hargaModalDec,
            harga_satuan: hargaSatuanDec,
            subtotal: subtotalDec,
          });
        }

        // 4. Validasi pembayaran lunas tanpa utang (BR-01).
        let kembalianDec = new Prisma.Decimal(0);
        if (metode === "Tunai") {
          if (totalBayarDec.lt(totalHargaDec)) {
            throw new ServiceError(
              `Nominal uang tunai kurang dari total belanja (${formatRupiahText(totalHargaDec)}).`,
              400
            );
          }
          kembalianDec = totalBayarDec.minus(totalHargaDec);
        } else {
          if (!totalBayarDec.eq(totalHargaDec)) {
            throw new ServiceError(
              `Nominal pembayaran ${metode} harus sama persis dengan total belanja (${formatRupiahText(totalHargaDec)}).`,
              400
            );
          }
        }

        // 5. Terbitkan nomor faktur unik & simpan Transaksi + DetailTransaksi.
        const noFaktur = await generateNextNoFaktur(tx, attempt);

        const savedTransaksi = await tx.transaksi.create({
          data: {
            no_faktur: noFaktur,
            id_user: parsedUserId,
            id_shift: activeShift.id_shift,
            total_harga: totalHargaDec,
            total_bayar: totalBayarDec,
            kembalian: kembalianDec,
            metode_pembayaran: metode,
            sumber_transaksi: "Offline",
            detail_transaksis: {
              create: detailCreateInputs,
            },
          },
          include: {
            user: {
              select: {
                id_user: true,
                nama_lengkap: true,
                username: true,
                role: true,
              },
            },
            detail_transaksis: {
              include: {
                barang: {
                  select: {
                    id_barang: true,
                    nama_barang: true,
                    barcode: true,
                    satuan: true,
                  },
                },
              },
            },
          },
        });

        // 6. Potong stok barang secara atomik dengan guard stok >= jumlah.
        for (const item of mergedItems) {
          const barang = barangMap.get(item.id_barang);
          const decremented = await tx.barang.updateMany({
            where: {
              id_barang: item.id_barang,
              is_active: true,
              stok: { gte: item.jumlah },
            },
            data: {
              stok: { decrement: item.jumlah },
            },
          });

          if (decremented.count !== 1) {
            throw new ServiceError(
              `Stok "${barang.nama_barang}" berubah saat transaksi diproses. Silakan muat ulang katalog.`,
              409
            );
          }
        }

        // 7. Akumulasi penjualan tunai ke Shift aktif.
        if (metode === "Tunai") {
          await tx.shift.update({
            where: { id_shift: activeShift.id_shift },
            data: {
              total_penjualan_tunai: { increment: totalHargaDec },
            },
          });
        }

        return savedTransaksi;
      });

      return serializeTransaksi(created, { includeHargaModal });
    } catch (error) {
      if (error?.code === "P2002" && attempt < MAX_INVOICE_RETRY - 1) {
        continue;
      }
      if (error?.code === "P2002") {
        throw new ServiceError("Nomor faktur bentrok saat transaksi bersamaan. Silakan coba lagi.", 409);
      }
      throw error;
    }
  }

  throw new ServiceError("Gagal menerbitkan nomor faktur transaksi.", 500);
}

export async function listTransaksi({
  user,
  idShift = null,
  metode = "Semua",
  limit = 30,
} = {}) {
  const parsedLimit = Math.min(Math.max(Number.parseInt(String(limit), 10) || 30, 1), 100);
  const includeHargaModal = user?.role === "OWNER";

  const where = {};

  if (user?.role === "KASIR") {
    const activeShift = await prisma.shift.findFirst({
      where: { id_user: user.id_user, status: "AKTIF" },
      orderBy: { waktu_buka: "desc" },
      select: { id_shift: true },
    });

    if (!activeShift) {
      return {
        transaksis: [],
        summary: {
          totalTransaksi: 0,
          totalNominal: 0,
        },
      };
    }

    where.id_user = user.id_user;
    where.id_shift = activeShift.id_shift;
  } else if (idShift !== undefined && idShift !== null && String(idShift).trim() !== "") {
    where.id_shift = parsePositiveIntId(idShift, "ID shift");
  }

  if (metode && metode !== "Semua") {
    where.metode_pembayaran = normalizePaymentMethod(metode);
  }

  const [rows, agg] = await Promise.all([
    prisma.transaksi.findMany({
      where,
      take: parsedLimit,
      orderBy: [{ tanggal_transaksi: "desc" }, { id_transaksi: "desc" }],
      include: {
        user: {
          select: {
            id_user: true,
            nama_lengkap: true,
            username: true,
            role: true,
          },
        },
        detail_transaksis: {
          include: {
            barang: {
              select: {
                id_barang: true,
                nama_barang: true,
                barcode: true,
                satuan: true,
              },
            },
          },
        },
      },
    }),
    prisma.transaksi.aggregate({
      where,
      _count: { _all: true },
      _sum: { total_harga: true },
    }),
  ]);

  return {
    transaksis: rows.map((row) => serializeTransaksi(row, { includeHargaModal })),
    summary: {
      totalTransaksi: agg._count._all ?? 0,
      totalNominal: decimalToSafeNumber(agg._sum.total_harga ?? 0),
    },
  };
}

export async function getTransaksiDetail({ idTransaksi, user } = {}) {
  const parsedId = parsePositiveIntId(idTransaksi, "ID transaksi");
  const includeHargaModal = user?.role === "OWNER";

  const row = await prisma.transaksi.findUnique({
    where: { id_transaksi: parsedId },
    include: {
      user: {
        select: {
          id_user: true,
          nama_lengkap: true,
          username: true,
          role: true,
        },
      },
      shift: {
        select: {
          id_shift: true,
          id_user: true,
          waktu_buka: true,
          waktu_tutup: true,
          status: true,
        },
      },
      detail_transaksis: {
        orderBy: { id_detail: "asc" },
        include: {
          barang: {
            select: {
              id_barang: true,
              nama_barang: true,
              barcode: true,
              satuan: true,
            },
          },
        },
      },
    },
  });

  if (!row) {
    throw new ServiceError("Transaksi tidak ditemukan.", 404);
  }

  if (user?.role !== "OWNER") {
    const isOwnerOfTransaksi =
      row.id_user === user?.id_user || row.shift?.id_user === user?.id_user;
    if (!isOwnerOfTransaksi) {
      throw new ServiceError(
        "Anda tidak memiliki hak akses untuk melihat detail transaksi ini.",
        403
      );
    }
  }

  return serializeTransaksi(row, { includeHargaModal });
}

export async function voidTransaksi({ idTransaksi, ownerUser, password } = {}) {
  const parsedId = parsePositiveIntId(idTransaksi, "ID transaksi");

  if (!ownerUser || ownerUser.role !== "OWNER") {
    throw new ServiceError("Hanya Owner yang berhak membatalkan transaksi.", 403);
  }

  const rawPassword = typeof password === "string" ? password : "";
  if (!rawPassword) {
    throw new ServiceError(
      "Kata sandi Owner wajib diisi untuk konfirmasi pembatalan transaksi.",
      400
    );
  }

  const dbOwner = await prisma.user.findUnique({
    where: { id_user: ownerUser.id_user },
    select: {
      id_user: true,
      password: true,
      role: true,
      is_active: true,
    },
  });

  if (!dbOwner || !dbOwner.is_active || dbOwner.role !== "OWNER") {
    throw new ServiceError("Akun Owner tidak valid atau sudah dinonaktifkan.", 403);
  }

  const passwordMatch = await bcrypt.compare(rawPassword, dbOwner.password);
  if (!passwordMatch) {
    throw new ServiceError("Kata sandi Owner tidak sesuai. Pembatalan transaksi ditolak.", 403);
  }

  return prisma.$transaction(async (tx) => {
    const lockedShiftRows = await tx.$queryRaw`SELECT id_shift FROM transaksi WHERE id_transaksi = ${parsedId}`;
    if (Array.isArray(lockedShiftRows) && lockedShiftRows[0]?.id_shift) {
      await tx.$queryRaw`SELECT id_shift FROM shift WHERE id_shift = ${lockedShiftRows[0].id_shift} FOR UPDATE`;
    }

    const transaksi = await tx.transaksi.findUnique({
      where: { id_transaksi: parsedId },
      include: {
        detail_transaksis: {
          select: {
            id_barang: true,
            jumlah: true,
          },
        },
        shift: {
          select: {
            id_shift: true,
            status: true,
            saldo_awal: true,
            total_penjualan_tunai: true,
            saldo_fisik: true,
          },
        },
      },
    });

    if (!transaksi) {
      throw new ServiceError("Transaksi tidak ditemukan atau sudah dibatalkan.", 404);
    }

    const restoreMap = new Map();
    for (const detail of transaksi.detail_transaksis) {
      restoreMap.set(detail.id_barang, (restoreMap.get(detail.id_barang) || 0) + detail.jumlah);
    }

    for (const [idBarang, qty] of restoreMap.entries()) {
      await tx.barang.update({
        where: { id_barang: idBarang },
        data: {
          stok: { increment: qty },
        },
      });
    }

    if (transaksi.metode_pembayaran === "Tunai" && transaksi.shift) {
      const currentTunaiDec = new Prisma.Decimal(transaksi.shift.total_penjualan_tunai ?? 0);
      const txTotalDec = new Prisma.Decimal(transaksi.total_harga ?? 0);
      const nextTunaiDec = Prisma.Decimal.max(
        new Prisma.Decimal(0),
        currentTunaiDec.minus(txTotalDec)
      );

      const shiftUpdateData = {
        total_penjualan_tunai: nextTunaiDec,
      };

      if (transaksi.shift.status === "TUTUP" && transaksi.shift.saldo_fisik !== null) {
        const saldoAwalDec = new Prisma.Decimal(transaksi.shift.saldo_awal ?? 0);
        const saldoFisikDec = new Prisma.Decimal(transaksi.shift.saldo_fisik);
        shiftUpdateData.selisih = saldoFisikDec.minus(saldoAwalDec.plus(nextTunaiDec));
      }

      await tx.shift.update({
        where: { id_shift: transaksi.id_shift },
        data: shiftUpdateData,
      });
    }

    await tx.transaksi.delete({
      where: { id_transaksi: transaksi.id_transaksi },
    });

    return {
      id_transaksi: transaksi.id_transaksi,
      no_faktur: transaksi.no_faktur,
      total_harga: decimalToSafeNumber(transaksi.total_harga),
      metode_pembayaran: transaksi.metode_pembayaran,
      restoredItemsCount: transaksi.detail_transaksis.reduce((sum, d) => sum + d.jumlah, 0),
    };
  });
}
