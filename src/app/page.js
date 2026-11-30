import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";

async function SessionGateway() {
  const user = await getSessionUser();
  if (!user) {
    redirect("/login");
  }
  redirect(user.role === "OWNER" ? "/dashboard" : "/pos");
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#131523] text-white flex items-center justify-center text-sm">
          Memeriksa sesi pengguna...
        </div>
      }
    >
      <SessionGateway />
    </Suspense>
  );
}
