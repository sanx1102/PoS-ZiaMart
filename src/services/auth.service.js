import bcrypt from "bcryptjs";
import prisma from "@/lib/prisma";

export class AuthError extends Error {
  constructor(message, status = 401) {
    super(message);
    this.status = status;
  }
}

export async function authenticateUser(rawUsername, rawPassword) {
  const username = typeof rawUsername === "string" ? rawUsername.trim() : "";
  const password = typeof rawPassword === "string" ? rawPassword : "";

  if (!username || !password) {
    throw new AuthError("Username dan kata sandi wajib diisi.", 400);
  }

  const user = await prisma.user.findUnique({
    where: { username },
  });

  if (!user) {
    throw new AuthError("Username atau kata sandi tidak valid.", 401);
  }

  const passwordValid = await bcrypt.compare(password, user.password);
  if (!passwordValid) {
    throw new AuthError("Username atau kata sandi tidak valid.", 401);
  }

  if (!user.is_active) {
    throw new AuthError("Akun Anda berstatus nonaktif. Hubungi Owner toko.", 403);
  }

  return {
    user: {
      id_user: user.id_user,
      nama_lengkap: user.nama_lengkap,
      no_telp: user.no_telp,
      username: user.username,
      role: user.role,
      is_active: user.is_active,
    },
    passwordHash: user.password,
  };
}
