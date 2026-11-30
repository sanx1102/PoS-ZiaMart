import bcrypt from "bcryptjs";
import prisma from "@/lib/prisma";
import { USER_PUBLIC_SELECT } from "@/lib/auth";

export class ServiceError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

export async function listUsers({ search = "" } = {}) {
  const trimmed = search.trim();
  const where = trimmed
    ? {
        OR: [
          { nama_lengkap: { contains: trimmed } },
          { username: { contains: trimmed } },
        ],
      }
    : {};

  const [users, kasirAktif, totalAkun, shiftBerjalan] = await Promise.all([
    prisma.user.findMany({
      where,
      select: {
        ...USER_PUBLIC_SELECT,
        shifts: {
          where: { status: "AKTIF" },
          select: { id_shift: true, waktu_buka: true },
          take: 1,
        },
      },
      orderBy: [{ role: "desc" }, { created_at: "asc" }],
    }),
    prisma.user.count({ where: { role: "KASIR", is_active: true } }),
    prisma.user.count(),
    prisma.shift.count({ where: { status: "AKTIF" } }),
  ]);

  const formattedUsers = users.map(({ shifts, ...user }) => ({
    ...user,
    sedang_shift: shifts.length > 0,
  }));

  return {
    users: formattedUsers,
    stats: {
      kasirAktif,
      totalAkun,
      shiftBerjalan,
    },
  };
}

export async function createKasirAccount({ nama_lengkap, no_telp, username, password }) {
  const nama = typeof nama_lengkap === "string" ? nama_lengkap.trim() : "";
  const telp = typeof no_telp === "string" ? no_telp.trim() : "";
  const uname = typeof username === "string" ? username.trim().toLowerCase() : "";
  const pass = typeof password === "string" ? password : "";

  if (!nama || nama.length < 2) {
    throw new ServiceError("Nama lengkap kasir minimal 2 karakter.", 400);
  }
  if (!uname || uname.length < 3 || !/^[a-z0-9_.-]+$/.test(uname)) {
    throw new ServiceError(
      "Username minimal 3 karakter dan hanya boleh huruf kecil, angka, titik, strip, atau underscore.",
      400
    );
  }
  if (!pass || pass.length < 6) {
    throw new ServiceError("Kata sandi minimal 6 karakter.", 400);
  }

  const existing = await prisma.user.findUnique({
    where: { username: uname },
    select: { id_user: true },
  });
  if (existing) {
    throw new ServiceError(`Username "${uname}" sudah terdaftar. Gunakan username lain.`, 409);
  }

  const passwordHash = await bcrypt.hash(pass, 10);

  return prisma.user.create({
    data: {
      nama_lengkap: nama,
      no_telp: telp || null,
      username: uname,
      password: passwordHash,
      role: "KASIR",
      is_active: true,
    },
    select: USER_PUBLIC_SELECT,
  });
}

export async function updateKasirAccount(idUser, { nama_lengkap, no_telp, password, is_active }) {
  const targetId = Number(idUser);
  if (!Number.isInteger(targetId) || targetId <= 0) {
    throw new ServiceError("ID pengguna tidak valid.", 400);
  }

  const existing = await prisma.user.findUnique({
    where: { id_user: targetId },
    select: { id_user: true, role: true, is_active: true },
  });

  if (!existing) {
    throw new ServiceError("Akun pengguna tidak ditemukan.", 404);
  }

  if (existing.role === "OWNER" && is_active === false) {
    throw new ServiceError("Akun master Owner tidak dapat dinonaktifkan.", 403);
  }

  const updateData = {};

  if (nama_lengkap !== undefined) {
    const nama = String(nama_lengkap).trim();
    if (nama.length < 2) {
      throw new ServiceError("Nama lengkap minimal 2 karakter.", 400);
    }
    updateData.nama_lengkap = nama;
  }

  if (no_telp !== undefined) {
    const telp = String(no_telp).trim();
    updateData.no_telp = telp || null;
  }

  if (typeof password === "string" && password.length > 0) {
    if (password.length < 6) {
      throw new ServiceError("Kata sandi baru minimal 6 karakter.", 400);
    }
    updateData.password = await bcrypt.hash(password, 10);
  }

  if (typeof is_active === "boolean") {
    if (!is_active) {
      // Sesuai SD-O-05C: cegah menonaktifkan kasir yang masih memiliki shift aktif.
      const activeShift = await prisma.shift.findFirst({
        where: { id_user: targetId, status: "AKTIF" },
        select: { id_shift: true },
      });
      if (activeShift) {
        throw new ServiceError(
          "Kasir masih memiliki shift aktif. Tutup shift terlebih dahulu sebelum menonaktifkan akun.",
          409
        );
      }
    }
    updateData.is_active = is_active;
  }

  if (Object.keys(updateData).length === 0) {
    throw new ServiceError("Tidak ada data yang diperbarui.", 400);
  }

  return prisma.user.update({
    where: { id_user: targetId },
    data: updateData,
    select: USER_PUBLIC_SELECT,
  });
}
