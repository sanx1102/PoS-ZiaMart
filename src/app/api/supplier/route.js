import { requireApiAuth } from "@/lib/auth";
import { handleApiError } from "@/lib/service-error";
import { createSupplier, listSuppliers } from "@/services/supplier.service";

export async function GET(request) {
  const { errorResponse } = await requireApiAuth(["OWNER"]);
  if (errorResponse) return errorResponse;

  try {
    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search") || "";
    const jenis = searchParams.get("jenis") || "";
    const data = await listSuppliers({ search, jenis });
    return Response.json(data, { status: 200 });
  } catch (error) {
    return handleApiError(error, "Gagal memuat daftar mitra supplier.", "GET /api/supplier");
  }
}

export async function POST(request) {
  const { errorResponse } = await requireApiAuth(["OWNER"]);
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const supplier = await createSupplier({
      nama_supplier: body?.nama_supplier,
      no_telp: body?.no_telp,
      alamat: body?.alamat,
      jenis_supplier: body?.jenis_supplier,
    });
    return Response.json(
      { supplier, message: "Mitra supplier berhasil ditambahkan." },
      { status: 201 }
    );
  } catch (error) {
    return handleApiError(error, "Gagal menyimpan mitra supplier baru.", "POST /api/supplier");
  }
}
