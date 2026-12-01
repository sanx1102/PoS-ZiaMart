import { cn } from "@/lib/utils";

const TONES = {
  indigo: "bg-[#F0F4FF] text-[#4353C9] border-[#C7D2FE]",
  amber: "bg-[#FFF7EB] text-[#9A4205] border-[#FCD9A8]",
  green: "bg-[#E8F5E9] text-[#166534] border-[#BBF7D0]",
  red: "bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]",
  dark: "bg-[#131523] text-white border-[#131523]",
  neutral: "bg-[#F3F4F6] text-[#374151] border-[#D1D5DB]",
};

export default function Badge({ children, tone = "neutral", pill = false, className = "" }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold border whitespace-nowrap",
        pill ? "rounded-full" : "rounded-md",
        TONES[tone] || TONES.neutral,
        className
      )}
    >
      {children}
    </span>
  );
}
