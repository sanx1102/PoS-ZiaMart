import { requireApiAuth } from "@/lib/auth";
import { handleApiError } from "@/lib/service-error";
import { createBarang, listBarang } from "@/services/barang.service";

export async function GET(request) {
  const { user, errorResponse } = await requireApiAuth(["OWNER", "KASIR"]);
  if (errorResponse) return errorResponse;

  try {
    const { searchParams } = new URL(request.url);
    const data = await listBarang({
      search: searchParams.get("search") || "",
      idKategori: searchParams.get("id_kategori") || "",
      tipe: searchParams.get("tipe") || "Semua",
      statusStok: searchParams.get("status_stok") || "Semua",
      page: searchParams.get("page") || "1",
      limit: searchParams.get("limit") || "15",
      includeHargaModal: user.role === "OWNER",
    });
    return Response.json(data, { status: 200 });
  } catch (error) {
    return handleApiError(error, "Gagal memuat katalog data barang.", "GET /api/barang");
  }
}

export async function POST(request) {
  const { errorResponse } = await requireApiAuth(["OWNER"]);
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const barang = await createBarang({
      barcode: body?.barcode,
      nama_barang: body?.nama_barang,
      id_kategori: body?.id_kategori,
      id_supplier: body?.id_supplier,
      satuan: body?.satuan,
      harga_modal: body?.harga_modal,
      harga_jual: body?.harga_jual,
      stok: body?.stok,
      stok_minimum: body?.stok_minimum,
      tanggal_kadaluarsa: body?.tanggal_kadaluarsa,
    });
    return Response.json(
      { barang, message: `Barang "${barang.nama_barang}" berhasil ditambahkan.` },
      { status: 201 }
    );
  } catch (error) {
    return handleApiError(error, "Gagal menambahkan data barang baru.", "POST /api/barang");
  }
}
