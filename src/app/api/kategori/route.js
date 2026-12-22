import { requireApiAuth } from "@/lib/auth";
import { handleApiError } from "@/lib/service-error";
import { createKategori, listKategori } from "@/services/kategori.service";

export async function GET(request) {
  const { errorResponse } = await requireApiAuth(["OWNER", "KASIR"]);
  if (errorResponse) return errorResponse;

  try {
    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search") || "";
    const data = await listKategori({ search });
    return Response.json(data, { status: 200 });
  } catch (error) {
    return handleApiError(error, "Gagal memuat daftar kategori barang.", "GET /api/kategori");
  }
}

export async function POST(request) {
  const { errorResponse } = await requireApiAuth(["OWNER"]);
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const kategori = await createKategori({ nama_kategori: body?.nama_kategori });
    return Response.json(
      { kategori, message: "Kategori barang berhasil ditambahkan." },
      { status: 201 }
    );
  } catch (error) {
    return handleApiError(error, "Gagal menambahkan kategori barang.", "POST /api/kategori");
  }
}
