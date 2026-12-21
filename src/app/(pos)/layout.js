import { Suspense } from "react";
import { requirePageAuth } from "@/lib/auth";

async function PosGuard({ children }) {
  await requirePageAuth(["KASIR", "OWNER"]);
  return children;
}

export default function PosLayout({ children }) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F5F6FA] flex items-center justify-center text-sm font-medium text-[#5F637A]">
          Memuat halaman meja kasir...
        </div>
      }
    >
      <PosGuard>{children}</PosGuard>
    </Suspense>
  );
}
