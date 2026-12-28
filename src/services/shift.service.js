import { Prisma } from "@prisma/client";
import prisma from "@/lib/prisma";
import { parsePositiveIntId, ServiceError } from "@/lib/service-error";

const MAX_DECIMAL_STR = "9999999999.99";

function decimalToSafeNumber(value) {
  if (value === undefined || value === null) return 0;
  return Number(value.toString());
}

function parseNonNegativeNominal(raw, fieldLabel) {
  if (raw === undefined || raw === null || typeof raw === "boolean" || typeof raw === "object") {
    throw new ServiceError(`${fieldLabel} wajib diisi dengan nominal angka yang valid.`, 400);
  }
  if (typeof raw === "number" && !Number.isFinite(raw)) {
    throw new ServiceError(`${fieldLabel} tidak valid.`, 400);
  }

  const trimmed = String(raw).trim();
  if (!/^\d+$/.test(trimmed)) {
    throw new ServiceError(`${fieldLabel} harus berupa bilangan bulat non-negatif.`, 400);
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

function normalizeCatatan(raw) {
  if (raw === undefined || raw === null) return undefined;
  const trimmed = String(raw).trim();
  if (!trimmed) return null;
  if (trimmed.length > 500) {
    throw new ServiceError("Catatan shift maksimal 500 karakter.", 400);
  }
  return trimmed;
}

function resolveStatusSelisih(selisihDec) {
  if (selisihDec.eq(0)) return "KLOP";
  if (selisihDec.lt(0)) return "KURANG";
  return "LEBIH";
}

function serializeShiftRecord(shift) {
  if (!shift) return null;
  const saldoAwalDec = new Prisma.Decimal(shift.saldo_awal ?? 0);
  const tunaiDec = new Prisma.Decimal(shift.total_penjualan_tunai ?? 0);
  const ekspektasiDec = saldoAwalDec.plus(tunaiDec);

  return {
    id_shift: shift.id_shift,
    id_user: shift.id_user,
    waktu_buka: shift.waktu_buka,
    waktu_tutup: shift.waktu_tutup,
    saldo_awal: decimalToSafeNumber(saldoAwalDec),
    total_penjualan_tunai: decimalToSafeNumber(tunaiDec),
    ekspektasi_kas: decimalToSafeNumber(ekspektasiDec),
    saldo_fisik: shift.saldo_fisik !== null ? decimalToSafeNumber(shift.saldo_fisik) : null,
    selisih: shift.selisih !== null ? decimalToSafeNumber(shift.selisih) : null,
    status_selisih:
      shift.selisih !== null ? resolveStatusSelisih(new Prisma.Decimal(shift.selisih)) : null,
    status: shift.status,
    catatan: shift.catatan ?? null,
    user: shift.user ?? null,
    jumlah_transaksi: shift._count?.transaksis ?? undefined,
  };
}

async function computeShiftSalesBreakdown(tx, idShift) {
  const grouped = await tx.transaksi.groupBy({
    by: ["metode_pembayaran"],
    where: { id_shift: idShift },
    _sum: { total_harga: true },
    _count: { _all: true },
  });

  let totalTunaiDec = new Prisma.Decimal(0);
  let totalQrisDec = new Prisma.Decimal(0);
  let totalTransferDec = new Prisma.Decimal(0);
  let jumlahTransaksi = 0;
  let jumlahTransaksiTunai = 0;
  let jumlahTransaksiNonTunai = 0;

  for (const row of grouped) {
    const rowSum = new Prisma.Decimal(row._sum.total_harga ?? 0);
    const rowCount = row._count._all ?? 0;
    jumlahTransaksi += rowCount;

    if (row.metode_pembayaran === "Tunai") {
      totalTunaiDec = totalTunaiDec.plus(rowSum);
      jumlahTransaksiTunai += rowCount;
    } else if (row.metode_pembayaran === "QRIS") {
      totalQrisDec = totalQrisDec.plus(rowSum);
      jumlahTransaksiNonTunai += rowCount;
    } else if (row.metode_pembayaran === "Transfer") {
      totalTransferDec = totalTransferDec.plus(rowSum);
      jumlahTransaksiNonTunai += rowCount;
    } else {
      totalTransferDec = totalTransferDec.plus(rowSum);
      jumlahTransaksiNonTunai += rowCount;
    }
  }

  const totalNonTunaiDec = totalQrisDec.plus(totalTransferDec);
  const totalPenjualanDec = totalTunaiDec.plus(totalNonTunaiDec);

  return {
    totalTunaiDec,
    totalQrisDec,
    totalTransferDec,
    totalNonTunaiDec,
    totalPenjualanDec,
    jumlahTransaksi,
    jumlahTransaksiTunai,
    jumlahTransaksiNonTunai,
  };
}

export async function getShiftAktif(idUser) {
  const parsedUserId = parsePositiveIntId(idUser, "ID pengguna");

  const shift = await prisma.shift.findFirst({
    where: { id_user: parsedUserId, status: "AKTIF" },
    orderBy: { waktu_buka: "desc" },
    include: {
      user: {
        select: {
          id_user: true,
          nama_lengkap: true,
          username: true,
          role: true,
        },
      },
    },
  });

  return serializeShiftRecord(shift);
}

export async function bukaShift({ idUser, saldoAwal, catatan }) {
  const parsedUserId = parsePositiveIntId(idUser, "ID pengguna");
  const saldoAwalDec = parseNonNegativeNominal(saldoAwal, "Modal awal laci");
  const cleanCatatan = normalizeCatatan(catatan);

  const createdShift = await prisma.$transaction(async (tx) => {
    // Kunci baris user untuk mencegah double-open shift akibat request paralel.
    await tx.$queryRaw`SELECT id_user FROM users WHERE id_user = ${parsedUserId} FOR UPDATE`;

    const user = await tx.user.findUnique({
      where: { id_user: parsedUserId },
      select: { id_user: true, is_active: true },
    });
    if (!user || !user.is_active) {
      throw new ServiceError("Akun pengguna tidak ditemukan atau sudah dinonaktifkan.", 403);
    }

    const existingActive = await tx.shift.findFirst({
      where: { id_user: parsedUserId, status: "AKTIF" },
      select: { id_shift: true },
    });
    if (existingActive) {
      throw new ServiceError(
        "Shift kasir masih berstatus aktif. Tutup shift yang sedang berjalan terlebih dahulu.",
        409
      );
    }

    return tx.shift.create({
      data: {
        id_user: parsedUserId,
        saldo_awal: saldoAwalDec,
        total_penjualan_tunai: new Prisma.Decimal(0),
        status: "AKTIF",
        catatan: cleanCatatan ?? null,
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
      },
    });
  });

  return serializeShiftRecord(createdShift);
}

export async function getRingkasanShiftAktif(idUser) {
  const parsedUserId = parsePositiveIntId(idUser, "ID pengguna");

  const shift = await prisma.shift.findFirst({
    where: { id_user: parsedUserId, status: "AKTIF" },
    orderBy: { waktu_buka: "desc" },
    include: {
      user: {
        select: {
          id_user: true,
          nama_lengkap: true,
          username: true,
          role: true,
        },
      },
    },
  });

  if (!shift) {
    return null;
  }

  const breakdown = await computeShiftSalesBreakdown(prisma, shift.id_shift);
  const saldoAwalDec = new Prisma.Decimal(shift.saldo_awal);
  const ekspektasiKasDec = saldoAwalDec.plus(breakdown.totalTunaiDec);

  return {
    shift: {
      ...serializeShiftRecord(shift),
      total_penjualan_tunai: decimalToSafeNumber(breakdown.totalTunaiDec),
      ekspektasi_kas: decimalToSafeNumber(ekspektasiKasDec),
    },
    ringkasan: {
      id_shift: shift.id_shift,
      waktu_buka: shift.waktu_buka,
      saldo_awal: decimalToSafeNumber(saldoAwalDec),
      total_penjualan_tunai: decimalToSafeNumber(breakdown.totalTunaiDec),
      total_qris: decimalToSafeNumber(breakdown.totalQrisDec),
      total_transfer: decimalToSafeNumber(breakdown.totalTransferDec),
      total_non_tunai: decimalToSafeNumber(breakdown.totalNonTunaiDec),
      total_penjualan: decimalToSafeNumber(breakdown.totalPenjualanDec),
      jumlah_transaksi: breakdown.jumlahTransaksi,
      jumlah_transaksi_tunai: breakdown.jumlahTransaksiTunai,
      jumlah_transaksi_non_tunai: breakdown.jumlahTransaksiNonTunai,
      ekspektasi_kas: decimalToSafeNumber(ekspektasiKasDec),
      catatan: shift.catatan ?? null,
    },
  };
}

export async function tutupShift({ idShift, idUser, saldoFisik, catatan }) {
  const parsedUserId = parsePositiveIntId(idUser, "ID pengguna");
  const parsedShiftId =
    idShift !== undefined && idShift !== null && String(idShift).trim() !== ""
      ? parsePositiveIntId(idShift, "ID shift")
      : null;
  const saldoFisikDec = parseNonNegativeNominal(saldoFisik, "Uang tunai di laci");
  const cleanCatatan = normalizeCatatan(catatan);

  return prisma.$transaction(async (tx) => {
    if (parsedShiftId) {
      await tx.$queryRaw`SELECT id_shift FROM shift WHERE id_shift = ${parsedShiftId} FOR UPDATE`;
    } else {
      await tx.$queryRaw`SELECT id_shift FROM shift WHERE id_user = ${parsedUserId} AND status = 'AKTIF' ORDER BY waktu_buka DESC LIMIT 1 FOR UPDATE`;
    }

    const activeShift = parsedShiftId
      ? await tx.shift.findUnique({
          where: { id_shift: parsedShiftId },
          include: {
            user: {
              select: {
                id_user: true,
                nama_lengkap: true,
                username: true,
                role: true,
              },
            },
          },
        })
      : await tx.shift.findFirst({
          where: { id_user: parsedUserId, status: "AKTIF" },
          orderBy: { waktu_buka: "desc" },
          include: {
            user: {
              select: {
                id_user: true,
                nama_lengkap: true,
                username: true,
                role: true,
              },
            },
          },
        });

    if (!activeShift) {
      throw new ServiceError("Shift aktif tidak ditemukan.", 404);
    }

    if (activeShift.id_user !== parsedUserId) {
      throw new ServiceError("Anda tidak berhak menutup shift milik petugas lain.", 403);
    }

    if (activeShift.status !== "AKTIF") {
      throw new ServiceError("Shift ini sudah ditutup sebelumnya.", 409);
    }

    // Hitung ulang total penjualan tunai langsung dari tabel transaksi agar sinkron.
    const breakdown = await computeShiftSalesBreakdown(tx, activeShift.id_shift);
    const saldoAwalDec = new Prisma.Decimal(activeShift.saldo_awal);
    const ekspektasiKasDec = saldoAwalDec.plus(breakdown.totalTunaiDec);
    const selisihDec = saldoFisikDec.minus(ekspektasiKasDec);
    const finalCatatan =
      cleanCatatan !== undefined
        ? cleanCatatan || activeShift.catatan || null
        : activeShift.catatan ?? null;

    const updatedShift = await tx.shift.update({
      where: { id_shift: activeShift.id_shift },
      data: {
        total_penjualan_tunai: breakdown.totalTunaiDec,
        saldo_fisik: saldoFisikDec,
        selisih: selisihDec,
        status: "TUTUP",
        waktu_tutup: new Date(),
        catatan: finalCatatan,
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
      },
    });

    const serializedShift = serializeShiftRecord(updatedShift);

    return {
      shift: serializedShift,
      ringkasan: {
        id_shift: updatedShift.id_shift,
        nama_kasir: updatedShift.user?.nama_lengkap || "-",
        username_kasir: updatedShift.user?.username || "-",
        waktu_buka: updatedShift.waktu_buka,
        waktu_tutup: updatedShift.waktu_tutup,
        saldo_awal: decimalToSafeNumber(saldoAwalDec),
        total_penjualan_tunai: decimalToSafeNumber(breakdown.totalTunaiDec),
        total_qris: decimalToSafeNumber(breakdown.totalQrisDec),
        total_transfer: decimalToSafeNumber(breakdown.totalTransferDec),
        total_non_tunai: decimalToSafeNumber(breakdown.totalNonTunaiDec),
        total_penjualan: decimalToSafeNumber(breakdown.totalPenjualanDec),
        jumlah_transaksi: breakdown.jumlahTransaksi,
        jumlah_transaksi_tunai: breakdown.jumlahTransaksiTunai,
        jumlah_transaksi_non_tunai: breakdown.jumlahTransaksiNonTunai,
        ekspektasi_kas: decimalToSafeNumber(ekspektasiKasDec),
        saldo_fisik: decimalToSafeNumber(saldoFisikDec),
        selisih: decimalToSafeNumber(selisihDec),
        status_selisih: resolveStatusSelisih(selisihDec),
        catatan: finalCatatan,
      },
    };
  });
}

export async function listRiwayatShift({ status = "ALL", limit = 25 } = {}) {
  const normalizedStatus = String(status || "ALL").toUpperCase();
  const parsedLimit = Math.min(Math.max(Number.parseInt(String(limit), 10) || 25, 1), 100);

  const where =
    normalizedStatus === "AKTIF" || normalizedStatus === "TUTUP"
      ? { status: normalizedStatus }
      : {};

  const [shifts, shiftAktifCount, totalShiftCount] = await Promise.all([
    prisma.shift.findMany({
      where,
      take: parsedLimit,
      orderBy: [{ status: "asc" }, { waktu_buka: "desc" }],
      include: {
        user: {
          select: {
            id_user: true,
            nama_lengkap: true,
            username: true,
            role: true,
          },
        },
        _count: {
          select: {
            transaksis: true,
          },
        },
      },
    }),
    prisma.shift.count({ where: { status: "AKTIF" } }),
    prisma.shift.count(),
  ]);

  return {
    shifts: shifts.map(serializeShiftRecord),
    stats: {
      shiftAktif: shiftAktifCount,
      totalShift: totalShiftCount,
    },
  };
}

export async function getRekapShiftById({ idShift, user } = {}) {
  const parsedShiftId = parsePositiveIntId(idShift, "ID shift");

  const shift = await prisma.shift.findUnique({
    where: { id_shift: parsedShiftId },
    include: {
      user: {
        select: {
          id_user: true,
          nama_lengkap: true,
          username: true,
          role: true,
        },
      },
    },
  });

  if (!shift) {
    throw new ServiceError("Data shift tidak ditemukan.", 404);
  }

  if (user?.role !== "OWNER" && shift.id_user !== user?.id_user) {
    throw new ServiceError(
      "Anda tidak memiliki hak akses untuk melihat rekap shift ini.",
      403
    );
  }

  const breakdown = await computeShiftSalesBreakdown(prisma, shift.id_shift);
  const saldoAwalDec = new Prisma.Decimal(shift.saldo_awal ?? 0);
  const ekspektasiKasDec = saldoAwalDec.plus(breakdown.totalTunaiDec);
  const saldoFisikDec =
    shift.saldo_fisik !== null ? new Prisma.Decimal(shift.saldo_fisik) : null;
  const selisihDec =
    saldoFisikDec !== null
      ? shift.selisih !== null
        ? new Prisma.Decimal(shift.selisih)
        : saldoFisikDec.minus(ekspektasiKasDec)
      : null;

  return {
    shift: {
      ...serializeShiftRecord(shift),
      total_penjualan_tunai: decimalToSafeNumber(breakdown.totalTunaiDec),
      ekspektasi_kas: decimalToSafeNumber(ekspektasiKasDec),
    },
    rekap: {
      id_shift: shift.id_shift,
      id_user: shift.id_user,
      nama_kasir: shift.user?.nama_lengkap || "-",
      username_kasir: shift.user?.username || "-",
      status: shift.status,
      waktu_buka: shift.waktu_buka,
      waktu_tutup: shift.waktu_tutup,
      saldo_awal: decimalToSafeNumber(saldoAwalDec),
      total_penjualan_tunai: decimalToSafeNumber(breakdown.totalTunaiDec),
      total_qris: decimalToSafeNumber(breakdown.totalQrisDec),
      total_transfer: decimalToSafeNumber(breakdown.totalTransferDec),
      total_non_tunai: decimalToSafeNumber(breakdown.totalNonTunaiDec),
      total_penjualan: decimalToSafeNumber(breakdown.totalPenjualanDec),
      jumlah_transaksi: breakdown.jumlahTransaksi,
      jumlah_transaksi_tunai: breakdown.jumlahTransaksiTunai,
      jumlah_transaksi_non_tunai: breakdown.jumlahTransaksiNonTunai,
      ekspektasi_kas: decimalToSafeNumber(ekspektasiKasDec),
      saldo_fisik: saldoFisikDec !== null ? decimalToSafeNumber(saldoFisikDec) : null,
      selisih: selisihDec !== null ? decimalToSafeNumber(selisihDec) : null,
      status_selisih: selisihDec !== null ? resolveStatusSelisih(selisihDec) : null,
      catatan: shift.catatan ?? null,
    },
  };
}
