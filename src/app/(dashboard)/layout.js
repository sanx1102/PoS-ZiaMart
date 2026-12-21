import { Suspense } from "react";
import { connection } from "next/server";
import { requirePageAuth } from "@/lib/auth";
import { listRiwayatShift } from "@/services/shift.service";
import OwnerShell from "@/components/layout/OwnerShell";

async function DashboardGuard({ children }) {
  await connection();
  const user = await requirePageAuth(["OWNER"]);
  const activeShiftData = await listRiwayatShift({ status: "AKTIF", limit: 10 });

  return (
    <OwnerShell user={user} initialActiveShifts={activeShiftData.shifts}>
      {children}
    </OwnerShell>
  );
}

export default function DashboardLayout({ children }) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F5F6FA] flex items-center justify-center text-sm font-medium text-[#5F637A]">
          Memverifikasi akses Owner...
        </div>
      }
    >
      <DashboardGuard>{children}</DashboardGuard>
    </Suspense>
  );
}
