import { Suspense } from "react";
import { requirePageAuth } from "@/lib/auth";
import OwnerShell from "@/components/layout/OwnerShell";

async function DashboardGuard({ children }) {
  const user = await requirePageAuth(["OWNER"]);
  return <OwnerShell user={user}>{children}</OwnerShell>;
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
