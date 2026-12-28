import { redirect } from "next/navigation";
import prisma from "./prisma";
import { getSessionPayload } from "./session";
import { computePasswordVersion } from "./session-token";

export const USER_PUBLIC_SELECT = {
  id_user: true,
  nama_lengkap: true,
  no_telp: true,
  username: true,
  role: true,
  is_active: true,
  created_at: true,
  updated_at: true,
};

/**
 * Mengambil data pengguna terautentikasi langsung dari DB dan memverifikasi status aktif serta versi password.
 */
export async function getSessionUser() {
  const payload = await getSessionPayload();
  if (!payload?.userId) return null;

  const user = await prisma.user.findUnique({
    where: { id_user: Number(payload.userId) },
    select: {
      ...USER_PUBLIC_SELECT,
      password: true,
    },
  });

  if (!user || !user.is_active) {
    return null;
  }

  const expectedPv = await computePasswordVersion(user.password);
  if (!payload.pv || payload.pv !== expectedPv) {
    return null;
  }

  const { password: _passwordHash, ...safeUser } = user;
  return safeUser;
}

export async function requirePageAuth(allowedRoles = []) {
  const user = await getSessionUser();
  if (!user) {
    redirect("/login");
  }
  if (allowedRoles.length > 0 && !allowedRoles.includes(user.role)) {
    redirect(user.role === "OWNER" ? "/dashboard" : "/pos");
  }
  return user;
}

export async function requireApiAuth(allowedRoles = []) {
  const user = await getSessionUser();
  if (!user) {
    return {
      errorResponse: Response.json(
        { message: "Sesi tidak valid atau telah berakhir. Silakan login kembali." },
        { status: 401 }
      ),
    };
  }
  if (allowedRoles.length > 0 && !allowedRoles.includes(user.role)) {
    return {
      errorResponse: Response.json(
        { message: "Anda tidak memiliki hak akses untuk fitur ini." },
        { status: 403 }
      ),
    };
  }
  return { user };
}
