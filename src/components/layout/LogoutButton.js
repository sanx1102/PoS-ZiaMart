"use client";

import { useState } from "react";
import { LogOut } from "lucide-react";
import { cn } from "@/lib/utils";

const VARIANTS = {
  dark: "min-h-[44px] px-3.5 py-2 text-sm font-semibold bg-[#1C1E30] text-[#F87171] border border-[#2D314D] hover:bg-[#252840] active:bg-[#151726]",
  light:
    "min-h-[44px] px-3.5 py-2 text-sm font-semibold bg-[#FFF8F8] text-[#B91C1C] border border-[#FECACA] hover:bg-[#FEE2E2] active:bg-[#FECACA]",
  quiet:
    "min-h-[44px] lg:min-h-[36px] lg:h-9 px-3 text-xs font-medium text-gray-600 bg-white border border-gray-200 hover:text-red-600 hover:bg-red-50 hover:border-red-200",
};

export default function LogoutButton({
  className = "",
  label = "Logout",
  variant = "dark",
}) {
  const [loading, setLoading] = useState(false);

  async function handleLogout() {
    if (loading) return;
    setLoading(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      window.location.replace("/login");
    }
  }

  return (
    <button
      type="button"
      onClick={handleLogout}
      disabled={loading}
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-lg transition-colors disabled:opacity-60",
        VARIANTS[variant] || VARIANTS.dark,
        className
      )}
    >
      <LogOut className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{loading ? "Keluar..." : label}</span>
    </button>
  );
}
