import { cookies } from "next/headers";
import {
  computePasswordVersion,
  SESSION_COOKIE_NAME,
  SESSION_MAX_AGE_SECONDS,
  signSessionToken,
  verifySessionToken,
} from "./session-token";

export async function createSessionCookie(userId, role, passwordHash = "") {
  const pv = passwordHash ? await computePasswordVersion(passwordHash) : "";
  const token = await signSessionToken({ userId, role, pv });
  const cookieStore = await cookies();

  // Offline-first HTTP di localhost/LAN tidak memakai HTTPS kecuali diaktifkan eksplisit.
  const isSecure = process.env.COOKIE_SECURE === "true";

  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: isSecure,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}

export async function deleteSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export async function getSessionPayload() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  return verifySessionToken(token);
}
