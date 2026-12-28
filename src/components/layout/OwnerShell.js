"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  Clock,
  LayoutDashboard,
  Menu,
  Package,
  RefreshCw,
  Store,
  Tags,
  Truck,
  Users,
  X,
} from "lucide-react";
import { formatRupiah } from "@/lib/utils";
import LogoutButton from "./LogoutButton";

const NAV_GROUPS = [
  {
    label: "MENU UTAMA",
    items: [
      { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard, ready: true },
      { label: "Master Barang", href: "/dashboard/barang", icon: Package, ready: true },
      { label: "Kategori Barang", href: "/dashboard/kategori", icon: Tags, ready: true },
      { label: "Laporan", href: "/dashboard/laporan", icon: BarChart3, ready: true },
    ],
  },
  {
    label: "PENGATURAN",
    items: [
      { label: "Akun Kasir", href: "/dashboard/kasir", icon: Users, ready: true },
      { label: "Kelola Supplier", href: "/dashboard/supplier", icon: Truck, ready: true },
    ],
  },
];

function getPageTitle(pathname) {
  if (pathname === "/dashboard/barang") return "Master Barang";
  if (pathname === "/dashboard/kategori") return "Data Kategori Barang";
  if (pathname === "/dashboard/laporan") return "Laporan Penjualan & Keuangan";
  if (pathname === "/dashboard/supplier") return "Kelola Data Rekanan Supplier";
  if (pathname === "/dashboard/kasir") return "Kelola Data Akun Kasir & User";
  return "Dashboard Overview";
}

function getProfileInitial(namaLengkap) {
  const normalized = typeof namaLengkap === "string" ? namaLengkap.trim() : "";
  return (normalized.charAt(0) || "O").toUpperCase();
}

function SidebarContent({ pathname, user, profileInitial, onNavigate }) {
  return (
    <div className="flex flex-col h-full bg-[#131523] text-white">
      <div className="flex items-center gap-3 px-5 py-5 border-b border-[#23263B]">
        <div
          className="w-[34px] h-[34px] rounded-lg bg-[#4353C9] text-white font-bold text-[17px] flex items-center justify-center shrink-0"
          aria-hidden="true"
        >
          Z
        </div>
        <div className="min-w-0">
          <p className="text-base font-bold tracking-tight text-white leading-tight truncate">
            ZIA MART
          </p>
          <p className="text-[10px] font-medium text-[#9499B5] tracking-wider mt-0.5">
            POS &amp; INVENTORY
          </p>
        </div>
      </div>

      <nav aria-label="Navigasi Owner" className="flex-1 overflow-y-auto px-4 py-5 space-y-6">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            <p className="px-2 mb-2.5 text-[11px] font-bold tracking-wider text-[#8B90AC]">
              {group.label}
            </p>
            <ul className="space-y-1.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive = item.ready && pathname === item.href;

                if (!item.ready) {
                  return (
                    <li key={item.label}>
                      <div
                        aria-disabled="true"
                        className="flex items-center justify-between min-h-[44px] px-3.5 rounded-lg text-[13px] font-medium text-[#82869A] cursor-not-allowed select-none"
                      >
                        <span className="flex items-center gap-3 min-w-0">
                          <Icon className="w-4 h-4 shrink-0 text-[#82869A]" aria-hidden="true" />
                          <span className="truncate">{item.label}</span>
                        </span>
                        <span className="text-[11px] font-medium text-[#82869A]">Segera</span>
                      </div>
                    </li>
                  );
                }

                return (
                  <li key={item.label}>
                    <Link
                      href={item.href}
                      onClick={onNavigate}
                      aria-current={isActive ? "page" : undefined}
                      className={
                        isActive
                          ? "relative flex items-center gap-3 min-h-[44px] px-3.5 rounded-lg bg-[#242742] text-white text-[13px] font-bold"
                          : "flex items-center gap-3 min-h-[44px] px-3.5 rounded-lg text-[#9FA3BF] hover:bg-[#1C1E30] hover:text-white text-[13px] font-medium transition-colors"
                      }
                    >
                      {isActive ? (
                        <span
                          className="absolute left-0 top-2.5 bottom-2.5 w-1 rounded-r bg-[#667EEA]"
                          aria-hidden="true"
                        />
                      ) : null}
                      <Icon
                        className={`w-4 h-4 shrink-0 ${isActive ? "text-[#93A3F8]" : "text-[#9499B5]"}`}
                        aria-hidden="true"
                      />
                      <span className="truncate">{item.label}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="px-4 pb-5 pt-3 border-t border-[#23263B] space-y-3">
        <Link
          href="/pos"
          onClick={onNavigate}
          className="sm:hidden flex items-center justify-center gap-2 min-h-[44px] px-3.5 rounded-lg bg-[#1C1E30] text-[#CBD0E3] border border-[#2D314D] hover:bg-[#252840] hover:text-white text-sm font-semibold transition-colors"
        >
          <Store className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Buka Meja Kasir</span>
        </Link>
        <LogoutButton className="w-full justify-start" label="Logout" variant="dark" />
        <div className="flex items-center gap-3 px-3 py-3 rounded-[10px] bg-[#1C1E30]">
          <div
            className="w-9 h-9 rounded-full bg-[#2C3050] text-[#A5B4FC] font-bold text-sm flex items-center justify-center shrink-0"
            aria-hidden="true"
          >
            {profileInitial}
          </div>
          <div className="min-w-0">
            <p className="text-[13px] font-bold text-white truncate">
              {user?.nama_lengkap || "Owner Zia Mart"}
            </p>
            <p className="text-[11px] text-[#9499B5]">Administrator</p>
          </div>
        </div>
      </div>
    </div>
  );
}

function formatJamWib(dateValue) {
  if (!dateValue) return "-";
  return (
    new Intl.DateTimeFormat("id-ID", {
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(dateValue)) + " WIB"
  );
}

export default function OwnerShell({ user, initialActiveShifts = [], children }) {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [shiftPopoverOpen, setShiftPopoverOpen] = useState(false);
  const [refreshedState, setRefreshedState] = useState(null);
  const [loadingShifts, setLoadingShifts] = useState(false);
  const menuTriggerRef = useRef(null);
  const mobileDrawerRef = useRef(null);
  const closeDrawerRef = useRef(null);
  const shiftTriggerRef = useRef(null);
  const shiftContainerRef = useRef(null);
  const pageTitle = getPageTitle(pathname);
  const profileInitial = getProfileInitial(user?.nama_lengkap);
  const activeShifts =
    refreshedState && refreshedState.pathname === pathname
      ? refreshedState.shifts
      : initialActiveShifts;

  const refreshActiveShifts = useCallback(async () => {
    setLoadingShifts(true);
    try {
      const res = await fetch("/api/shift?status=AKTIF&limit=10", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data?.shifts)) {
        setRefreshedState({ pathname, shifts: data.shifts });
      }
    } finally {
      setLoadingShifts(false);
    }
  }, [pathname]);

  useEffect(() => {
    if (!mobileMenuOpen) return undefined;
    const triggerEl = menuTriggerRef.current;
    const drawerEl = mobileDrawerRef.current;
    closeDrawerRef.current?.focus();

    function onKeyDown(e) {
      if (e.key === "Escape") {
        e.preventDefault();
        setMobileMenuOpen(false);
        return;
      }
      if (e.key !== "Tab" || !drawerEl) return;

      const focusable = drawerEl.querySelectorAll(
        'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
      );
      if (focusable.length === 0) {
        e.preventDefault();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (e.shiftKey) {
        if (document.activeElement === first || !drawerEl.contains(document.activeElement)) {
          e.preventDefault();
          last.focus();
        }
      } else if (document.activeElement === last || !drawerEl.contains(document.activeElement)) {
        e.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", onKeyDown, true);
    return () => {
      document.removeEventListener("keydown", onKeyDown, true);
      triggerEl?.focus();
    };
  }, [mobileMenuOpen]);

  useEffect(() => {
    if (!shiftPopoverOpen) return undefined;

    function handleKeyDown(e) {
      if (e.key === "Escape") {
        setShiftPopoverOpen(false);
        shiftTriggerRef.current?.focus();
      }
    }

    function handleMouseDown(e) {
      if (shiftContainerRef.current && !shiftContainerRef.current.contains(e.target)) {
        setShiftPopoverOpen(false);
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handleMouseDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handleMouseDown);
    };
  }, [shiftPopoverOpen]);

  return (
    <>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-4 focus:z-[100] focus:rounded-lg focus:bg-[#131523] focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-white focus:shadow-lg"
      >
        Lewati ke konten utama
      </a>

      <div className="min-h-screen flex bg-[#F5F6FA] text-[#131523]">
        {/* Sidebar Desktop */}
        <aside className="hidden lg:block w-60 shrink-0 sticky top-0 h-screen">
          <SidebarContent pathname={pathname} user={user} profileInitial={profileInitial} />
        </aside>

        {/* Mobile Navigation Drawer */}
        {mobileMenuOpen ? (
          <div
            id="mobile-owner-nav"
            className="fixed inset-0 z-50 lg:hidden flex"
            role="dialog"
            aria-modal="true"
            aria-label="Menu Navigasi Owner"
          >
            <div
              className="fixed inset-0 bg-[#131523]/60"
              aria-hidden="true"
              onClick={() => setMobileMenuOpen(false)}
            />
            <div
              ref={mobileDrawerRef}
              className="relative z-10 w-64 max-w-[85vw] h-full shadow-2xl flex flex-col bg-[#131523]"
            >
              <button
                ref={closeDrawerRef}
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Tutup menu"
                className="absolute top-3.5 right-3 inline-flex items-center justify-center w-11 h-11 rounded-lg bg-[#1C1E30] text-white hover:bg-[#252840]"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
              <SidebarContent
                pathname={pathname}
                user={user}
                profileInitial={profileInitial}
                onNavigate={() => setMobileMenuOpen(false)}
              />
            </div>
          </div>
        ) : null}

        <div className="flex-1 min-w-0 flex flex-col">
          <header className="h-16 bg-white border-b border-[#E5E7EB] px-3 sm:px-6 lg:px-8 flex items-center justify-between gap-2 sm:gap-4 sticky top-0 z-20">
            <div className="flex items-center gap-2 sm:gap-3 min-w-0">
              <button
                ref={menuTriggerRef}
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-expanded={mobileMenuOpen}
                aria-controls="mobile-owner-nav"
                aria-label="Buka menu navigasi"
                className="lg:hidden inline-flex items-center gap-1.5 min-h-[44px] px-2.5 sm:px-3 rounded-lg border border-[#D1D5DB] bg-white text-sm font-semibold text-[#131523] hover:bg-[#F5F6FA] shrink-0"
              >
                <Menu className="w-4 h-4" aria-hidden="true" />
                <span className="hidden sm:inline">Menu</span>
              </button>
              <h1 className="text-base sm:text-xl font-bold text-[#131523] truncate">
                {pageTitle}
              </h1>
            </div>

            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
              <div ref={shiftContainerRef} className="relative">
                <button
                  ref={shiftTriggerRef}
                  type="button"
                  aria-expanded={shiftPopoverOpen}
                  aria-controls="owner-shift-popover"
                  onClick={() => {
                    const next = !shiftPopoverOpen;
                    setShiftPopoverOpen(next);
                    if (next) refreshActiveShifts();
                  }}
                  className={
                    activeShifts.length > 0
                      ? "inline-flex items-center gap-1.5 sm:gap-2 min-h-[44px] px-2.5 sm:px-3.5 rounded-lg bg-[#E8F5E9] text-[#166534] border border-[#BBF7D0] text-xs font-semibold hover:bg-[#DCFCE7] transition-colors"
                      : "inline-flex items-center gap-1.5 sm:gap-2 min-h-[44px] px-2.5 sm:px-3.5 rounded-lg bg-[#F3F4F6] text-[#374151] border border-[#D1D5DB] text-xs font-semibold hover:bg-[#E5E7EB] transition-colors"
                  }
                >
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${
                      activeShifts.length > 0 ? "bg-[#166534]" : "bg-[#6B7280]"
                    }`}
                    aria-hidden="true"
                  />
                  <span className="tabular-nums sm:hidden">
                    {activeShifts.length > 0 ? `${activeShifts.length} Aktif` : "Tutup"}
                  </span>
                  <span className="tabular-nums hidden sm:inline">
                    {activeShifts.length > 0
                      ? `${activeShifts.length} Shift Aktif`
                      : "Shift Tutup"}
                  </span>
                </button>

                {shiftPopoverOpen ? (
                  <div
                    id="owner-shift-popover"
                    role="region"
                    aria-label="Status Shift Kasir Aktif"
                    className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] bg-white rounded-xl border border-[#E5E7EB] shadow-xl p-4 z-40 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#EEEEEE]">
                      <div className="flex items-center gap-1.5">
                        <Clock className="w-4 h-4 text-[#4353C9]" aria-hidden="true" />
                        <p className="text-xs font-bold text-[#131523]">
                          Shift Kasir Berjalan
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={refreshActiveShifts}
                        disabled={loadingShifts}
                        aria-label="Muat ulang status shift"
                        className="inline-flex items-center justify-center w-11 h-11 rounded-md text-[#5F637A] hover:bg-[#F5F6FA] hover:text-[#131523] disabled:opacity-50"
                      >
                        <RefreshCw
                          className={`w-3.5 h-3.5 ${loadingShifts ? "animate-spin" : ""}`}
                          aria-hidden="true"
                        />
                      </button>
                    </div>

                    {activeShifts.length === 0 ? (
                      <p className="text-xs text-[#5F637A] py-2">
                        Belum ada kasir yang sedang membuka shift saat ini.
                      </p>
                    ) : (
                      <ul className="space-y-2 max-h-60 overflow-y-auto">
                        {activeShifts.map((shift) => (
                          <li
                            key={shift.id_shift}
                            className="p-2.5 rounded-lg bg-[#F8F9FC] border border-gray-200/80 space-y-1 text-xs"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-bold text-[#131523] truncate">
                                {shift.user?.nama_lengkap || "Kasir"}
                              </span>
                              <span className="text-[11px] font-semibold text-[#166534] tabular-nums shrink-0">
                                {formatJamWib(shift.waktu_buka)}
                              </span>
                            </div>
                            <div className="flex items-center justify-between gap-2 text-[#5F637A] tabular-nums">
                              <span>Modal awal</span>
                              <span className="font-semibold text-[#131523]">
                                {formatRupiah(shift.saldo_awal)}
                              </span>
                            </div>
                            <div className="flex items-center justify-between gap-2 text-[#5F637A] tabular-nums">
                              <span>Tunai tercatat</span>
                              <span className="font-semibold text-[#166534]">
                                {formatRupiah(shift.total_penjualan_tunai)}
                              </span>
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}

                    <div className="pt-2 border-t border-[#EEEEEE] flex items-center justify-between gap-2">
                      <Link
                        href="/dashboard/kasir"
                        onClick={() => setShiftPopoverOpen(false)}
                        className="inline-flex items-center min-h-[44px] px-1 text-xs font-semibold text-[#4353C9] hover:text-[#3745B3]"
                      >
                        Kelola Akun Kasir
                      </Link>
                      <Link
                        href="/pos"
                        onClick={() => setShiftPopoverOpen(false)}
                        className="inline-flex items-center min-h-[44px] px-1 text-xs font-semibold text-[#374151] hover:text-[#131523]"
                      >
                        Buka Meja Kasir
                      </Link>
                    </div>
                  </div>
                ) : null}
              </div>

              <Link
                href="/pos"
                className="hidden sm:inline-flex items-center gap-2 min-h-[44px] px-4 rounded-lg bg-[#F0F4FF] text-[#4353C9] border border-[#C7D2FE] text-xs font-semibold hover:bg-[#E0E7FF] transition-colors"
              >
                <Store className="w-4 h-4" aria-hidden="true" />
                <span>Buka Meja Kasir</span>
              </Link>
              <div
                className="w-9 h-9 rounded-full bg-[#4353C9] text-white font-bold text-sm flex items-center justify-center shrink-0"
                title={user?.nama_lengkap || "Owner Zia Mart"}
                aria-label={`Profil ${user?.nama_lengkap || "Owner Zia Mart"}`}
              >
                {profileInitial}
              </div>
            </div>
          </header>

          <main id="main-content" tabIndex={-1} className="flex-1 p-4 sm:p-6 lg:p-8">
            {children}
          </main>
        </div>
      </div>
    </>
  );
}
