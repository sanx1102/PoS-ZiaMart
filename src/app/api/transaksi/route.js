import { requireApiAuth } from "@/lib/auth";
import { normalizeIdempotencyKey, runWithIdempotency } from "@/lib/idempotency";
import { handleApiError } from "@/lib/service-error";
import { listTransaksi, prosesTransaksi } from "@/services/transaksi.service";

export async function GET(request) {
  const { user, errorResponse } = await requireApiAuth(["KASIR", "OWNER"]);
  if (errorResponse) return errorResponse;

  try {
    const { searchParams } = new URL(request.url);
    const data = await listTransaksi({
      user,
      idShift: searchParams.get("id_shift") || null,
      metode: searchParams.get("metode") || "Semua",
      limit: searchParams.get("limit") || "30",
    });
    return Response.json(data, { status: 200 });
  } catch (error) {
    return handleApiError(error, "Gagal memuat riwayat transaksi.", "GET /api/transaksi");
  }
}

export async function POST(request) {
  const { user, errorResponse } = await requireApiAuth(["KASIR", "OWNER"]);
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const rawKey = request.headers.get("idempotency-key") || body?.idempotency_key;
    const idempotencyKey = normalizeIdempotencyKey(rawKey);
    const scopeKey = idempotencyKey ? `tx:${user.id_user}:${idempotencyKey}` : null;

    const { replayed, value: transaksi } = await runWithIdempotency(scopeKey, () =>
      prosesTransaksi(
        {
          idUser: user.id_user,
          idShift: body?.id_shift ?? null,
          items: body?.items,
          metodePembayaran: body?.metode_pembayaran,
          totalBayar: body?.total_bayar,
        },
        { includeHargaModal: user.role === "OWNER" }
      )
    );

    return Response.json(
      {
        transaksi,
        replayed,
        message: `Transaksi ${transaksi.no_faktur} berhasil disimpan.`,
      },
      { status: replayed ? 200 : 201 }
    );
  } catch (error) {
    return handleApiError(error, "Gagal memproses transaksi penjualan.", "POST /api/transaksi");
  }
}
