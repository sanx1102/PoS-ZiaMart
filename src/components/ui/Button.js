"use client";

import { cn } from "@/lib/utils";

const VARIANTS = {
  primary:
    "bg-[#4353C9] text-white hover:bg-[#3745B3] active:bg-[#2C3796] border border-transparent shadow-xs",
  secondary:
    "bg-white text-[#374151] border border-[#D1D5DB] hover:bg-[#F5F6FA] active:bg-[#E5E7EB]",
  subtle:
    "bg-[#F0F4FF] text-[#4353C9] border border-[#C7D2FE] hover:bg-[#E0E7FF] active:bg-[#C7D2FE]",
  danger:
    "bg-[#B91C1C] text-white hover:bg-[#991B1B] active:bg-[#7F1D1D] border border-transparent",
  dangerOutline:
    "bg-[#FEF2F2] text-[#B91C1C] border border-[#FECACA] hover:bg-[#FEE2E2] active:bg-[#FECACA]",
  darkDanger:
    "bg-[#1C1E30] text-[#F87171] border border-[#2D314D] hover:bg-[#252840] active:bg-[#151726]",
};

export default function Button({
  children,
  variant = "primary",
  className = "",
  type = "button",
  disabled = false,
  ...props
}) {
  return (
    <button
      type={type}
      disabled={disabled}
      className={cn(
        "inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-lg text-sm font-semibold transition-colors disabled:opacity-55 disabled:pointer-events-none",
        VARIANTS[variant] || VARIANTS.primary,
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}
