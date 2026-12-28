import { requireApiAuth } from "@/lib/auth";
import {
  checkRateLimit,
  recordRateLimitFailure,
  resetRateLimit,
} from "@/lib/rate-limit";
import { handleApiError, ServiceError } from "@/lib/service-error";
import { voidTransaksi } from "@/services/transaksi.service";

const VOID_RATE_OPTS = { windowMs: 5 * 60 * 1000, maxAttempts: 5 };

export async function POST(request, context) {
  const { user, errorResponse } = await requireApiAuth(["OWNER"]);
  if (errorResponse) return errorResponse;

  const limitKey = `void:${user.id_user}`;
  const limitStatus = checkRateLimit(limitKey, VOID_RATE_OPTS);
  if (!limitStatus.allowed) {
    return Response.json(
      {
        message: `Terlalu banyak percobaan kata sandi gagal. Silakan coba lagi dalam ${limitStatus.retryAfterSeconds} detik.`,
      },
      { status: 429 }
    );
  }

  try {
    const { id } = await context.params;
    const body = await request.json().catch(() => ({}));
    const voided = await voidTransaksi({
      idTransaksi: id,
      ownerUser: user,
      password: body?.password,
    });
    resetRateLimit(limitKey);

    return Response.json(
      {
        voided,
        message: `Transaksi ${voided.no_faktur} berhasil dibatalkan dan stok barang telah dikembalikan.`,
      },
      { status: 200 }
    );
  } catch (error) {
    if (error instanceof ServiceError && error.status === 403) {
      recordRateLimitFailure(limitKey, VOID_RATE_OPTS);
    }
    return handleApiError(
      error,
      "Gagal membatalkan transaksi.",
      "POST /api/transaksi/[id]/void"
    );
  }
}
