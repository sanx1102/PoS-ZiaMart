"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { cn } from "@/lib/utils";

const VARIANTS = {
  dark: "bg-[#1C1E30] text-[#F87171] border border-[#2D314D] hover:bg-[#252840] active:bg-[#151726]",
  light:
    "bg-[#FFF8F8] text-[#B91C1C] border border-[#FECACA] hover:bg-[#FEE2E2] active:bg-[#FECACA]",
};

export default function LogoutButton({
  className = "",
  label = "Logout",
  variant = "dark",
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function handleLogout() {
    if (loading) return;
    setLoading(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
      router.refresh();
    } catch {
      setLoading(false);
    }
  }

  return (
    <button
      type="button"
      onClick={handleLogout}
      disabled={loading}
      className={cn(
        "inline-flex items-center justify-center gap-2 min-h-[44px] px-3.5 py-2 rounded-lg text-sm font-semibold transition-colors disabled:opacity-60",
        VARIANTS[variant] || VARIANTS.dark,
        className
      )}
    >
      <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
      <span>{loading ? "Keluar..." : label}</span>
    </button>
  );
}
