import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import LoginForm from "@/components/auth/LoginForm";

export const metadata = {
  title: "Login | PoS Zia Mart",
};

async function LoginGate() {
  const user = await getSessionUser();
  if (user) {
    redirect(user.role === "OWNER" ? "/dashboard" : "/pos");
  }
  return <LoginForm />;
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#131523] text-white flex items-center justify-center text-sm">
          Memuat halaman login...
        </div>
      }
    >
      <LoginGate />
    </Suspense>
  );
}
