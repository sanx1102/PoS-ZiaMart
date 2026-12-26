import { requireApiAuth } from "@/lib/auth";
import { handleApiError } from "@/lib/service-error";
import { getTransaksiDetail, voidTransaksi } from "@/services/transaksi.service";

export async function GET(_request, context) {
  const { user, errorResponse } = await requireApiAuth(["KASIR", "OWNER"]);
  if (errorResponse) return errorResponse;

  try {
    const { id } = await context.params;
    const transaksi = await getTransaksiDetail({
      idTransaksi: id,
      user,
    });
    return Response.json({ transaksi }, { status: 200 });
  } catch (error) {
    return handleApiError(
      error,
      "Gagal memuat detail transaksi.",
      "GET /api/transaksi/[id]"
    );
  }
}

export async function DELETE(request, context) {
  const { user, errorResponse } = await requireApiAuth(["OWNER"]);
  if (errorResponse) return errorResponse;

  try {
    const { id } = await context.params;
    const body = await request.json().catch(() => ({}));
    const voided = await voidTransaksi({
      idTransaksi: id,
      ownerUser: user,
      password: body?.password,
    });

    return Response.json(
      {
        voided,
        message: `Transaksi ${voided.no_faktur} berhasil dibatalkan dan stok barang telah dikembalikan.`,
      },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(
      error,
      "Gagal membatalkan transaksi.",
      "DELETE /api/transaksi/[id]"
    );
  }
}
