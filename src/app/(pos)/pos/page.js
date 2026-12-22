import { Suspense } from "react";
import { connection } from "next/server";
import { requirePageAuth } from "@/lib/auth";
import { listBarang } from "@/services/barang.service";
import { listKategori } from "@/services/kategori.service";
import { getRingkasanShiftAktif } from "@/services/shift.service";
import PosWorkspaceClient from "@/components/pos/PosWorkspaceClient";

export const metadata = {
  title: "Meja Kasir PoS | PoS Zia Mart",
};

async function PosContent() {
  await connection();
  const user = await requirePageAuth(["KASIR", "OWNER"]);
  const [initialShiftData, initialBarangData, initialKategoriData] = await Promise.all([
    getRingkasanShiftAktif(user.id_user),
    listBarang({ limit: 100, includeHargaModal: user.role === "OWNER" }),
    listKategori(),
  ]);

  return (
    <PosWorkspaceClient
      user={user}
      initialShiftData={initialShiftData}
      initialBarangs={initialBarangData.barangs}
      initialKategoris={initialKategoriData.kategoris}
    />
  );
}

export default function PosPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F5F6FA] flex items-center justify-center text-sm text-[#5F637A]">
          Memuat halaman meja kasir...
        </div>
      }
    >
      <PosContent />
    </Suspense>
  );
}
