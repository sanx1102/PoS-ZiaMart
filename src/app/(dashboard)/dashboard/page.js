import { Suspense } from "react";
import { connection } from "next/server";
import DashboardOverviewClient from "@/components/dashboard/DashboardOverviewClient";
import { LoadingState } from "@/components/ui/DataState";
import { getDashboardRingkasan } from "@/services/laporan.service";

export const metadata = {
  title: "Dashboard Overview | PoS Zia Mart",
};

async function OwnerSummaryContent() {
  await connection();
  const initialData = await getDashboardRingkasan();
  return <DashboardOverviewClient initialData={initialData} />;
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<LoadingState message="Memuat ringkasan dashboard toko..." />}>
      <OwnerSummaryContent />
    </Suspense>
  );
}
