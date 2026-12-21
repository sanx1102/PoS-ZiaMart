import { Suspense } from "react";
import { connection } from "next/server";
import { requirePageAuth } from "@/lib/auth";
import { getRingkasanShiftAktif } from "@/services/shift.service";
import PosWorkspaceClient from "@/components/pos/PosWorkspaceClient";

export const metadata = {
  title: "Meja Kasir PoS | PoS Zia Mart",
};

async function PosContent() {
  await connection();
  const user = await requirePageAuth(["KASIR", "OWNER"]);
  const initialShiftData = await getRingkasanShiftAktif(user.id_user);

  return <PosWorkspaceClient user={user} initialShiftData={initialShiftData} />;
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
