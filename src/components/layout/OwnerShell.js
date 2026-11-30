"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  Boxes,
  LayoutDashboard,
  Menu,
  Package,
  Tags,
  Truck,
  Users,
  X,
} from "lucide-react";
import LogoutButton from "./LogoutButton";

const NAV_GROUPS = [
  {
    label: "MENU UTAMA",
    items: [
      { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard, ready: true },
      { label: "Master Barang", href: null, icon: Package, ready: false },
      { label: "Kategori Barang", href: null, icon: Tags, ready: false },
      { label: "Laporan", href: null, icon: BarChart3, ready: false },
    ],
  },
  {
    label: "PENGATURAN",
    items: [
      { label: "Akun Kasir", href: "/dashboard/kasir", icon: Users, ready: true },
      { label: "Kelola Supplier", href: null, icon: Truck, ready: false },
    ],
  },
];

function getPageTitle(pathname) {
  if (pathname === "/dashboard/kasir") return "Kelola Data Akun Kasir & User";
  return "Dashboard Owner";
}

function SidebarContent({ pathname, user, onNavigate }) {
  const initial = (user?.nama_lengkap || "O").charAt(0).toUpperCase();

  return (
    <div className="flex flex-col h-full bg-[#131523] text-white">
      <div className="flex items-center gap-3 px-4 py-4 border-b border-[#23263B]">
        <div
          className="w-9 h-9 rounded-lg bg-[#4353C9] text-white font-extrabold text-base flex items-center justify-center shrink-0"
          aria-hidden="true"
        >
          Z
        </div>
        <div className="min-w-0">
          <p className="text-sm font-extrabold tracking-wide text-white leading-tight truncate">
            ZIA MART
          </p>
          <p className="text-[11px] font-medium text-[#9499B5] tracking-wider">
            POS &amp; INVENTORY
          </p>
        </div>
      </div>

      <nav aria-label="Navigasi Owner" className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            <p className="px-3 mb-2 text-[11px] font-bold tracking-wider text-[#9499B5]">
              {group.label}
            </p>
            <ul className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive = item.ready && pathname === item.href;

                if (!item.ready) {
                  return (
                    <li key={item.label}>
                      <div
                        aria-disabled="true"
                        className="flex items-center justify-between min-h-[44px] px-3 rounded-lg text-sm font-medium text-[#9499B5] opacity-75 cursor-not-allowed"
                      >
                        <span className="flex items-center gap-2.5">
                          <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                          <span>{item.label}</span>
                        </span>
                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-[#1C1E30] text-[#9499B5] border border-[#2D314D]">
                          Segera
                        </span>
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
                          ? "relative flex items-center gap-2.5 min-h-[44px] px-3 rounded-lg bg-[#242742] text-white text-sm font-semibold"
                          : "flex items-center gap-2.5 min-h-[44px] px-3 rounded-lg text-[#CBD0E3] hover:bg-[#1C1E30] hover:text-white text-sm font-medium transition-colors"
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
                      <span>{item.label}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="p-3 border-t border-[#23263B] space-y-3">
        <LogoutButton className="w-full justify-start" label="Logout" />
        <div className="flex items-center gap-3 p-3 rounded-lg bg-[#1C1E30]">
          <div
            className="w-9 h-9 rounded-lg bg-[#2C3050] text-[#A5B4FC] font-bold text-sm flex items-center justify-center shrink-0"
            aria-hidden="true"
          >
            {initial}
          </div>
          <div className="min-w-0">
            <p className="text-sm font-bold text-white truncate">{user?.nama_lengkap}</p>
            <p className="text-xs text-[#9499B5]">Administrator</p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function OwnerShell({ user, children }) {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const menuTriggerRef = useRef(null);
  const closeDrawerRef = useRef(null);
  const pageTitle = getPageTitle(pathname);
  const initial = (user?.nama_lengkap || "O").charAt(0).toUpperCase();

  useEffect(() => {
    if (!mobileMenuOpen) return undefined;
    const triggerEl = menuTriggerRef.current;
    closeDrawerRef.current?.focus();

    function onKeyDown(e) {
      if (e.key === "Escape") {
        setMobileMenuOpen(false);
      }
    }

    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      triggerEl?.focus();
    };
  }, [mobileMenuOpen]);

  return (
    <div className="min-h-screen flex bg-[#F5F6FA] text-[#131523]">
      <a href="#main-content" className="skip-link">
        Lewati ke konten utama
      </a>

      {/* Sidebar Desktop */}
      <aside className="hidden lg:block w-60 shrink-0 sticky top-0 h-screen">
        <SidebarContent pathname={pathname} user={user} />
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
          <div className="relative z-10 w-64 max-w-[85vw] h-full shadow-2xl flex flex-col bg-[#131523]">
            <button
              ref={closeDrawerRef}
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Tutup menu"
              className="absolute top-3 right-3 inline-flex items-center justify-center w-11 h-11 rounded-lg bg-[#1C1E30] text-white hover:bg-[#252840]"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
            <SidebarContent
              pathname={pathname}
              user={user}
              onNavigate={() => setMobileMenuOpen(false)}
            />
          </div>
        </div>
      ) : null}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 bg-white border-b border-[#E5E7EB] px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              ref={menuTriggerRef}
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-owner-nav"
              className="lg:hidden inline-flex items-center gap-2 min-h-[44px] px-3 rounded-lg border border-[#D1D5DB] bg-white text-sm font-semibold text-[#131523] hover:bg-[#F5F6FA]"
            >
              <Menu className="w-4 h-4" aria-hidden="true" />
              <span>Menu</span>
            </button>
            <h1 className="text-base sm:text-xl font-bold text-[#131523] truncate">
              {pageTitle}
            </h1>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <Link
              href="/pos"
              className="hidden sm:inline-flex items-center gap-1.5 min-h-[44px] px-3.5 rounded-lg bg-[#F0F4FF] text-[#4353C9] border border-[#C7D2FE] text-xs font-semibold hover:bg-[#E0E7FF]"
            >
              <Boxes className="w-4 h-4" aria-hidden="true" />
              <span>Pratinjau Rute Kasir</span>
            </Link>
            <div className="flex items-center gap-2.5">
              <div
                className="w-9 h-9 rounded-full bg-[#4353C9] text-white font-bold text-sm flex items-center justify-center shrink-0"
                aria-hidden="true"
              >
                {initial}
              </div>
              <div className="hidden md:block leading-tight">
                <p className="text-xs font-bold text-[#131523]">{user?.nama_lengkap}</p>
                <p className="text-[11px] text-[#5F637A]">@{user?.username}</p>
              </div>
            </div>
          </div>
        </header>

        <main id="main-content" tabIndex={-1} className="flex-1 p-4 sm:p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
