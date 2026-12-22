"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  History,
  LayoutDashboard,
  Lock,
  Minus,
  PackagePlus,
  Plus,
  RefreshCw,
  Search,
  ShoppingCart,
  Store,
  Trash2,
  X,
} from "lucide-react";
import RestockModal from "@/components/barang/RestockModal";
import LogoutButton from "@/components/layout/LogoutButton";
import PaymentDialog from "@/components/pos/PaymentDialog";
import ShiftHistoryModal from "@/components/pos/ShiftHistoryModal";
import BukaShiftModal from "@/components/shift/BukaShiftModal";
import TutupShiftModal from "@/components/shift/TutupShiftModal";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import FeedbackBanner from "@/components/ui/FeedbackBanner";
import { formatRupiah } from "@/lib/utils";

const ITEMS_PER_PAGE = 16;

function getInitials(nama) {
  const parts = String(nama || "KS")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "KS";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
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

export default function PosWorkspaceClient({
  user,
  initialShiftData,
  initialBarangs = [],
  initialKategoris = [],
}) {
  const [shiftData, setShiftData] = useState(initialShiftData);
  const [barangs, setBarangs] = useState(initialBarangs);
  const [kategoris] = useState(initialKategoris);
  const [loadingCatalog, setLoadingCatalog] = useState(false);
  const [catalogError, setCatalogError] = useState("");

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedTab, setSelectedTab] = useState("SEMUA");
  const [currentPage, setCurrentPage] = useState(1);

  const [cart, setCart] = useState([]);
  const [feedback, setFeedback] = useState("");
  const [scanAlert, setScanAlert] = useState("");

  const [bukaModalOpen, setBukaModalOpen] = useState(!initialShiftData?.shift);
  const [tutupModalOpen, setTutupModalOpen] = useState(false);
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const [restockModalOpen, setRestockModalOpen] = useState(false);
  const [restockSessionKey, setRestockSessionKey] = useState(1);

  const searchInputRef = useRef(null);
  const scanBufferRef = useRef({ code: "", lastKeyAt: 0 });

  const activeShift = shiftData?.shift || null;
  const ringkasan = shiftData?.ringkasan || null;
  const initials = getInitials(user?.nama_lengkap);
  const anyModalOpen =
    bukaModalOpen ||
    tutupModalOpen ||
    paymentModalOpen ||
    historyModalOpen ||
    restockModalOpen;

  const loadCatalog = useCallback(async () => {
    setLoadingCatalog(true);
    setCatalogError("");
    try {
      const res = await fetch("/api/barang?limit=100", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.message || "Gagal memuat daftar produk.");
      }
      setBarangs(data?.barangs || []);
    } catch (err) {
      setCatalogError(err?.message || "Gagal memuat daftar produk.");
    } finally {
      setLoadingCatalog(false);
    }
  }, []);

  const refreshActiveShift = useCallback(async () => {
    try {
      const res = await fetch("/api/shift/aktif", { cache: "no-store" });
      const data = await res.json();
      if (res.ok && data?.shift) {
        setShiftData(data);
      }
    } catch {
      // Abaikan gangguan sementara saat refresh latar belakang.
    }
  }, []);

  const addProductToCart = useCallback((product, { fromScanner = false } = {}) => {
    if (!product || product.stok <= 0) {
      setScanAlert(`Stok "${product?.nama_barang || "Produk"}" sedang habis.`);
      return;
    }

    let reachedStockLimit = false;
    setCart((prev) => {
      const existingIndex = prev.findIndex((item) => item.id_barang === product.id_barang);
      if (existingIndex === -1) {
        return [
          ...prev,
          {
            id_barang: product.id_barang,
            nama_barang: product.nama_barang,
            satuan: product.satuan,
            barcode: product.barcode,
            harga_jual: product.harga_jual,
            stok: product.stok,
            jumlah: 1,
          },
        ];
      }

      const existing = prev[existingIndex];
      if (existing.jumlah >= product.stok) {
        reachedStockLimit = true;
        return prev;
      }

      const next = [...prev];
      next[existingIndex] = {
        ...existing,
        harga_jual: product.harga_jual,
        stok: product.stok,
        jumlah: existing.jumlah + 1,
      };
      return next;
    });

    if (reachedStockLimit) {
      setScanAlert(
        `Jumlah "${product.nama_barang}" sudah mencapai batas stok tersedia (${product.stok} ${product.satuan}).`
      );
      return;
    }

    setScanAlert("");
    if (fromScanner) {
      setFeedback(`Ditambahkan: ${product.nama_barang}`);
    }
  }, []);

  const handleBarcodeScan = useCallback(
    async (rawCode) => {
      const code = String(rawCode || "").trim();
      if (!code) return;

      const localMatch = barangs.find(
        (item) => item.barcode && item.barcode.toLowerCase() === code.toLowerCase()
      );
      if (localMatch) {
        addProductToCart(localMatch, { fromScanner: true });
        return;
      }

      try {
        const res = await fetch(`/api/barang/scan?code=${encodeURIComponent(code)}`, {
          cache: "no-store",
        });
        const data = await res.json();
        if (!res.ok || !data?.barang) {
          setScanAlert(data?.message || `Barcode "${code}" tidak ditemukan.`);
          return;
        }
        addProductToCart(data.barang, { fromScanner: true });
      } catch {
        setScanAlert("Gagal mencari barcode ke server lokal.");
      }
    },
    [barangs, addProductToCart]
  );

  // Tangkap shortcut [F2] fokus pencarian, [F10] buka dialog bayar, dan input cepat USB barcode scanner.
  useEffect(() => {
    if (!activeShift || anyModalOpen) return undefined;

    function handleGlobalKeyDown(event) {
      if (event.key === "F2") {
        event.preventDefault();
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
        return;
      }

      if (event.key === "F10") {
        if (cart.length > 0) {
          event.preventDefault();
          setPaymentModalOpen(true);
        }
        return;
      }

      const targetTag = event.target?.tagName;
      const isEditableField =
        targetTag === "INPUT" ||
        targetTag === "TEXTAREA" ||
        targetTag === "SELECT" ||
        event.target?.isContentEditable;

      if (isEditableField) return;
      if (event.ctrlKey || event.metaKey || event.altKey) return;

      const now = Date.now();
      const buffer = scanBufferRef.current;

      if (event.key === "Enter") {
        if (buffer.code.length >= 3 && now - buffer.lastKeyAt < 180) {
          event.preventDefault();
          const scannedCode = buffer.code;
          buffer.code = "";
          buffer.lastKeyAt = 0;
          handleBarcodeScan(scannedCode);
        } else {
          buffer.code = "";
          buffer.lastKeyAt = 0;
        }
        return;
      }

      if (event.key.length === 1) {
        if (now - buffer.lastKeyAt > 90) {
          buffer.code = event.key;
        } else {
          buffer.code += event.key;
        }
        buffer.lastKeyAt = now;
      }
    }

    window.addEventListener("keydown", handleGlobalKeyDown);
    return () => window.removeEventListener("keydown", handleGlobalKeyDown);
  }, [activeShift, anyModalOpen, cart.length, handleBarcodeScan]);

  function handleUpdateCartQty(idBarang, delta) {
    setScanAlert("");
    setCart((prev) => {
      const idx = prev.findIndex((item) => item.id_barang === idBarang);
      if (idx === -1) return prev;
      const item = prev[idx];
      const nextQty = item.jumlah + delta;
      if (nextQty <= 0) {
        return prev.filter((row) => row.id_barang !== idBarang);
      }
      if (nextQty > item.stok) {
        setScanAlert(
          `Stok "${item.nama_barang}" hanya tersisa ${item.stok} ${item.satuan}.`
        );
        return prev;
      }
      const next = [...prev];
      next[idx] = { ...item, jumlah: nextQty };
      return next;
    });
  }

  function handleRemoveCartItem(idBarang) {
    setCart((prev) => prev.filter((item) => item.id_barang !== idBarang));
  }

  function handleClearCart() {
    setCart([]);
    setScanAlert("");
  }

  const filteredProducts = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    const list = barangs.filter((item) => {
      if (selectedTab === "KONSINYASI" && !item.is_konsinyasi) {
        return false;
      }
      if (
        selectedTab !== "SEMUA" &&
        selectedTab !== "KONSINYASI" &&
        String(item.id_kategori) !== String(selectedTab)
      ) {
        return false;
      }
      if (query) {
        const namaMatch = item.nama_barang.toLowerCase().includes(query);
        const barcodeMatch = item.barcode
          ? item.barcode.toLowerCase().includes(query)
          : false;
        return namaMatch || barcodeMatch;
      }
      return true;
    });

    if (query) {
      return [...list].sort((a, b) => {
        const aExact = a.barcode && a.barcode.toLowerCase() === query ? 0 : 1;
        const bExact = b.barcode && b.barcode.toLowerCase() === query ? 0 : 1;
        return aExact - bExact;
      });
    }

    return list;
  }, [barangs, selectedTab, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / ITEMS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedProducts = filteredProducts.slice(
    (safePage - 1) * ITEMS_PER_PAGE,
    safePage * ITEMS_PER_PAGE
  );

  const totalCartQty = cart.reduce((sum, item) => sum + item.jumlah, 0);
  const totalCartHarga = cart.reduce(
    (sum, item) => sum + item.harga_jual * item.jumlah,
    0
  );

  const categoryCounts = useMemo(() => {
    const map = new Map();
    let konsinyasiCount = 0;
    for (const item of barangs) {
      if (item.is_konsinyasi) konsinyasiCount += 1;
      map.set(item.id_kategori, (map.get(item.id_kategori) || 0) + 1);
    }
    return { map, konsinyasiCount };
  }, [barangs]);

  function handleBukaSuccess(createdShift) {
    setBukaModalOpen(false);
    setFeedback("Shift kasir berhasil dibuka. Meja kasir siap melayani transaksi.");
    setShiftData({
      shift: createdShift,
      ringkasan: {
        id_shift: createdShift.id_shift,
        waktu_buka: createdShift.waktu_buka,
        saldo_awal: createdShift.saldo_awal,
        total_penjualan_tunai: 0,
        total_qris: 0,
        total_transfer: 0,
        total_non_tunai: 0,
        total_penjualan: 0,
        jumlah_transaksi: 0,
        jumlah_transaksi_tunai: 0,
        jumlah_transaksi_non_tunai: 0,
        ekspektasi_kas: createdShift.saldo_awal,
        catatan: createdShift.catatan,
      },
    });
  }

  function handleShiftClosed() {
    setTutupModalOpen(false);
    setCart([]);
    setShiftData(null);
    setFeedback("Shift kasir telah ditutup dan direkap.");
    setBukaModalOpen(true);
  }

  function handleTransactionSuccess(savedTx) {
    setCart([]);
    setScanAlert("");
    setFeedback(`Transaksi ${savedTx.no_faktur} selesai (${formatRupiah(savedTx.total_harga)}).`);
    loadCatalog();
    refreshActiveShift();
    window.requestAnimationFrame(() => {
      searchInputRef.current?.focus();
    });
  }

  if (!activeShift) {
    return (
      <>
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-4 focus:z-[100] focus:rounded-lg focus:bg-[#131523] focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-white focus:shadow-lg"
        >
          Lewati ke konten utama
        </a>

        <div className="min-h-screen bg-[#F5F6FA] flex flex-col">
          <header className="h-[68px] bg-white border-b border-[#EAEAEA] px-4 sm:px-6 flex items-center justify-between gap-4 shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className="w-[38px] h-[38px] rounded-lg bg-[#4353C9] text-white font-bold text-[17px] flex items-center justify-center shrink-0"
                aria-hidden="true"
              >
                Z
              </div>
              <div className="min-w-0">
                <h1 className="text-[15px] font-bold text-[#131523] truncate">Zia Mart POS</h1>
                <p className="text-[11px] text-[#5F637A] truncate">
                  Terminal Kasir &bull; Kedai Zia Mart
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <Badge pill tone="amber" className="hidden sm:inline-flex">
                <span>Belum Buka Shift</span>
              </Badge>
              {user?.role === "OWNER" ? (
                <Link
                  href="/dashboard"
                  className="inline-flex items-center gap-2 min-h-[44px] px-3.5 rounded-lg bg-[#F0F4FF] text-[#4353C9] border border-[#C7D2FE] text-xs font-semibold hover:bg-[#E0E7FF] transition-colors"
                >
                  <LayoutDashboard className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="hidden sm:inline">Dashboard</span>
                </Link>
              ) : null}
              <LogoutButton label="Logout" variant="light" />
            </div>
          </header>

          <main
            id="main-content"
            tabIndex={-1}
            className="flex-1 flex flex-col items-center justify-center p-4 sm:p-6 gap-4"
          >
            <div className="w-full max-w-md">
              <FeedbackBanner message={feedback} onDismiss={() => setFeedback("")} />
            </div>

            <section className="w-full max-w-md bg-white rounded-2xl border border-[#E5E7EB] p-6 sm:p-7 space-y-5 text-center">
              <div className="w-12 h-12 rounded-xl bg-[#F0F4FF] text-[#4353C9] mx-auto flex items-center justify-center">
                <Lock className="w-6 h-6" aria-hidden="true" />
              </div>

              <div className="space-y-1.5">
                <h2 className="text-lg font-bold text-[#131523]">Shift Kasir Belum Dibuka</h2>
                <p className="text-sm text-[#5F637A] leading-relaxed">
                  Masukkan modal awal laci kasir terlebih dahulu untuk membuka terminal operasional
                  Kedai Zia Mart.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2.5 pt-1">
                <Button
                  variant="primary"
                  onClick={() => setBukaModalOpen(true)}
                  className="flex-1"
                >
                  <Store className="w-4 h-4" aria-hidden="true" />
                  <span>Buka Kasir</span>
                </Button>
                {user?.role === "OWNER" ? (
                  <Link
                    href="/dashboard"
                    className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-lg bg-white text-[#374151] border border-[#D1D5DB] text-sm font-semibold hover:bg-[#F5F6FA] transition-colors"
                  >
                    <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                    <span>Kembali</span>
                  </Link>
                ) : null}
              </div>
            </section>
          </main>
        </div>

        <BukaShiftModal
          isOpen={bukaModalOpen}
          onClose={() => setBukaModalOpen(false)}
          user={user}
          onSuccess={handleBukaSuccess}
          cancelLabel={user?.role === "OWNER" ? "Kembali" : "Batal"}
        />
      </>
    );
  }

  return (
    <>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-4 focus:z-[100] focus:rounded-lg focus:bg-[#131523] focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-white focus:shadow-lg"
      >
        Lewati ke konten utama
      </a>

      <div className="min-h-screen lg:h-screen lg:overflow-hidden bg-[#F5F6FA] flex flex-col lg:flex-row print:hidden">
        {/* Panel Kiri: Topbar, Kategori, Grid Produk, Paginasi, dan Bottom Bar */}
        <div className="flex-1 min-w-0 flex flex-col bg-[#F8F9FC] lg:h-full">
          <header className="min-h-[68px] bg-white border-b border-[#EAEAEA] px-4 sm:px-5 py-2.5 flex flex-wrap items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className="w-[38px] h-[38px] rounded-lg bg-[#4353C9] text-white font-bold text-[17px] flex items-center justify-center shrink-0"
                aria-hidden="true"
              >
                Z
              </div>
              <div className="min-w-0">
                <h1 className="text-[15px] font-bold text-[#131523] truncate">Zia Mart POS</h1>
                <p className="text-[11px] text-[#5F637A] truncate">Kedai Zia Mart</p>
              </div>
            </div>

            <div className="order-3 sm:order-2 w-full sm:w-auto sm:flex-1 sm:max-w-md relative">
              <Search
                className="w-4 h-4 text-[#4353C9] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                ref={searchInputRef}
                id="pos-search-input"
                type="search"
                aria-label="Cari produk atau scan barcode"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    const trimmed = searchQuery.trim();
                    if (!trimmed) return;
                    const exactBarcode = barangs.find(
                      (item) =>
                        item.barcode && item.barcode.toLowerCase() === trimmed.toLowerCase()
                    );
                    if (exactBarcode) {
                      addProductToCart(exactBarcode, { fromScanner: true });
                      setSearchQuery("");
                      setCurrentPage(1);
                    } else if (filteredProducts.length === 1) {
                      addProductToCart(filteredProducts[0], { fromScanner: true });
                      setSearchQuery("");
                      setCurrentPage(1);
                    } else {
                      handleBarcodeScan(trimmed);
                    }
                  }
                }}
                placeholder="Scan barcode atau ketik nama barang (F2)..."
                className="w-full h-11 pl-10 pr-10 rounded-lg bg-[#F8F9FC] border border-[#C7D2FE] text-sm text-[#131523] placeholder:text-[#5F637A] focus:bg-white focus:outline-none focus:border-[#4353C9] focus:ring-2 focus:ring-[#4353C9]/15"
              />
              {searchQuery ? (
                <button
                  type="button"
                  aria-label="Bersihkan pencarian"
                  onClick={() => {
                    setSearchQuery("");
                    setCurrentPage(1);
                    searchInputRef.current?.focus();
                  }}
                  className="absolute right-1 top-1/2 -translate-y-1/2 w-9 h-9 inline-flex items-center justify-center rounded-md text-[#5F637A] hover:text-[#131523]"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              ) : null}
            </div>

            <div className="order-2 sm:order-3 flex items-center gap-2 shrink-0">
              {user?.role === "OWNER" ? (
                <Link
                  href="/dashboard"
                  className="inline-flex items-center gap-2 min-h-[44px] px-3 rounded-lg bg-[#F0F4FF] text-[#4353C9] border border-[#C7D2FE] text-xs font-semibold hover:bg-[#E0E7FF] transition-colors"
                >
                  <LayoutDashboard className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="hidden md:inline">Dashboard</span>
                </Link>
              ) : null}
              <LogoutButton label="Logout" variant="light" />
            </div>
          </header>

          {/* Bar Kategori & Tab Konsinyasi */}
          <nav
            aria-label="Filter kategori produk"
            className="bg-white border-b border-[#EAEAEA] px-4 sm:px-5 py-2.5 flex items-center justify-between gap-3 shrink-0"
          >
            <div className="flex items-center gap-2 overflow-x-auto pb-0.5 min-w-0">
              <button
                type="button"
                onClick={() => {
                  setSelectedTab("SEMUA");
                  setCurrentPage(1);
                }}
                aria-pressed={selectedTab === "SEMUA"}
                className={
                  selectedTab === "SEMUA"
                    ? "min-h-[44px] px-3.5 rounded-lg bg-[#4353C9] text-white text-xs font-semibold whitespace-nowrap shrink-0 tabular-nums transition-colors"
                    : "min-h-[44px] px-3.5 rounded-lg bg-[#F8F9FC] text-[#374151] border border-gray-200 hover:bg-[#F0F4FF] text-xs font-semibold whitespace-nowrap shrink-0 tabular-nums transition-colors"
                }
              >
                Semua ({barangs.length})
              </button>

              <button
                type="button"
                onClick={() => {
                  setSelectedTab("KONSINYASI");
                  setCurrentPage(1);
                }}
                aria-pressed={selectedTab === "KONSINYASI"}
                className={
                  selectedTab === "KONSINYASI"
                    ? "min-h-[44px] px-3.5 rounded-lg bg-[#131523] text-white text-xs font-semibold whitespace-nowrap shrink-0 tabular-nums transition-colors"
                    : "min-h-[44px] px-3.5 rounded-lg bg-[#F8F9FC] text-[#374151] border border-gray-200 hover:bg-[#F0F4FF] text-xs font-semibold whitespace-nowrap shrink-0 tabular-nums transition-colors"
                }
              >
                Konsinyasi ({categoryCounts.konsinyasiCount})
              </button>

              {kategoris.map((kat) => {
                const count = categoryCounts.map.get(kat.id_kategori) || 0;
                const active = String(selectedTab) === String(kat.id_kategori);
                return (
                  <button
                    key={kat.id_kategori}
                    type="button"
                    onClick={() => {
                      setSelectedTab(String(kat.id_kategori));
                      setCurrentPage(1);
                    }}
                    aria-pressed={active}
                    className={
                      active
                        ? "min-h-[44px] px-3.5 rounded-lg bg-[#4353C9] text-white text-xs font-semibold whitespace-nowrap shrink-0 tabular-nums transition-colors"
                        : "min-h-[44px] px-3.5 rounded-lg bg-[#F8F9FC] text-[#374151] border border-gray-200 hover:bg-[#F0F4FF] text-xs font-semibold whitespace-nowrap shrink-0 tabular-nums transition-colors"
                    }
                  >
                    {kat.nama_kategori} ({count})
                  </button>
                );
              })}
            </div>

            <span className="hidden xl:inline-block text-xs font-medium text-[#5F637A] whitespace-nowrap tabular-nums shrink-0">
              {filteredProducts.length} Produk
            </span>
          </nav>

          {/* Katalog Produk */}
          <main
            id="main-content"
            tabIndex={-1}
            className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3.5"
          >
            <FeedbackBanner message={feedback} onDismiss={() => setFeedback("")} />

            {scanAlert ? (
              <div
                role="alert"
                className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-xs font-semibold"
              >
                <span className="flex items-center gap-2 min-w-0">
                  <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{scanAlert}</span>
                </span>
                <button
                  type="button"
                  onClick={() => setScanAlert("")}
                  aria-label="Tutup peringatan"
                  className="inline-flex items-center justify-center w-9 h-9 rounded-md hover:bg-[#FEE2E2] shrink-0"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            ) : null}

            {catalogError ? (
              <div
                role="alert"
                className="flex items-center justify-between gap-3 p-4 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-sm"
              >
                <span>{catalogError}</span>
                <Button variant="secondary" onClick={loadCatalog}>
                  <RefreshCw className="w-4 h-4" aria-hidden="true" />
                  <span>Coba Lagi</span>
                </Button>
              </div>
            ) : loadingCatalog && barangs.length === 0 ? (
              <div className="py-12 text-center text-sm text-[#5F637A]">
                Memuat daftar produk toko...
              </div>
            ) : paginatedProducts.length === 0 ? (
              <div className="bg-white rounded-2xl border border-[#EAEAEA] p-10 text-center space-y-3">
                <p className="text-sm font-bold text-[#131523]">
                  Produk tidak ditemukan
                </p>
                <p className="text-xs text-[#5F637A]">
                  {searchQuery
                    ? `Tidak ada barang yang cocok dengan kata kunci "${searchQuery}".`
                    : "Belum ada produk pada kategori yang dipilih."}
                </p>
                {searchQuery || selectedTab !== "SEMUA" ? (
                  <Button
                    variant="secondary"
                    onClick={() => {
                      setSearchQuery("");
                      setSelectedTab("SEMUA");
                      setCurrentPage(1);
                    }}
                  >
                    Tampilkan Semua Produk
                  </Button>
                ) : null}
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3.5">
                  {paginatedProducts.map((barang) => {
                    const outOfStock = barang.stok <= 0;
                    const inCartQty =
                      cart.find((item) => item.id_barang === barang.id_barang)?.jumlah || 0;
                    const maxedInCart = !outOfStock && inCartQty >= barang.stok;

                    return (
                      <article
                        key={barang.id_barang}
                        className={`rounded-xl border p-3.5 flex flex-col justify-between gap-2.5 transition-colors ${
                          outOfStock
                            ? "bg-[#FAFAFD] border-gray-200 opacity-70"
                            : "bg-white border-[#EAEAEA] hover:border-[#C7D2FE]"
                        }`}
                      >
                        <div className="space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-[#F0F4FF] text-[#4353C9] text-[11px] font-semibold truncate">
                                {barang.kategori?.nama_kategori || "Umum"}
                              </span>
                              {barang.is_konsinyasi ? (
                                <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-[#131523] text-white text-[10px] font-semibold shrink-0">
                                  Titipan
                                </span>
                              ) : null}
                            </div>

                            {outOfStock ? (
                              <span className="text-[11px] font-bold text-[#B91C1C] shrink-0">
                                Stok Habis
                              </span>
                            ) : barang.is_stok_menipis ? (
                              <span className="text-[11px] font-bold text-[#B45309] tabular-nums shrink-0">
                                Sisa {barang.stok} {barang.satuan}
                              </span>
                            ) : (
                              <span className="text-[11px] font-medium text-[#5F637A] tabular-nums shrink-0">
                                {barang.stok} {barang.satuan}
                              </span>
                            )}
                          </div>

                          <div>
                            <h2 className="text-sm font-bold text-[#131523] leading-snug line-clamp-2">
                              {barang.nama_barang}
                            </h2>
                            <p className="text-[11px] font-mono text-[#5F637A] truncate mt-0.5">
                              {barang.barcode || `SKU-${barang.id_barang}`}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-1">
                          <span className="text-base font-bold text-[#4353C9] tabular-nums">
                            {formatRupiah(barang.harga_jual)}
                          </span>

                          <button
                            type="button"
                            disabled={outOfStock || maxedInCart}
                            onClick={() => addProductToCart(barang)}
                            aria-label={
                              outOfStock
                                ? `${barang.nama_barang} stok habis`
                                : `Tambah ${barang.nama_barang} ke keranjang`
                            }
                            className={
                              outOfStock || maxedInCart
                                ? "min-w-[44px] min-h-[44px] px-2.5 rounded-lg bg-gray-100 text-gray-400 text-xs font-semibold flex items-center justify-center"
                                : "min-w-[44px] min-h-[44px] px-2.5 rounded-lg bg-[#F0F4FF] text-[#4353C9] hover:bg-[#4353C9] hover:text-white text-xs font-bold flex items-center justify-center gap-1 transition-colors"
                            }
                          >
                            {outOfStock ? (
                              <span>Habis</span>
                            ) : (
                              <>
                                <Plus className="w-4 h-4" aria-hidden="true" />
                                {inCartQty > 0 ? (
                                  <span className="tabular-nums">{inCartQty}</span>
                                ) : null}
                              </>
                            )}
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>

                {totalPages > 1 ? (
                  <div className="bg-white rounded-xl border border-[#EAEAEA] px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
                    <p className="text-xs text-[#5F637A] tabular-nums">
                      Menampilkan {(safePage - 1) * ITEMS_PER_PAGE + 1} -{" "}
                      {Math.min(safePage * ITEMS_PER_PAGE, filteredProducts.length)} dari{" "}
                      {filteredProducts.length} produk
                    </p>
                    <div className="flex items-center gap-1.5">
                      {Array.from({ length: totalPages }, (_, index) => {
                        const pageNum = index + 1;
                        const active = pageNum === safePage;
                        return (
                          <button
                            key={pageNum}
                            type="button"
                            onClick={() => setCurrentPage(pageNum)}
                            aria-current={active ? "page" : undefined}
                            className={
                              active
                                ? "min-w-[44px] min-h-[44px] px-3 rounded-lg bg-[#4353C9] text-white text-xs font-bold tabular-nums"
                                : "min-w-[44px] min-h-[44px] px-3 rounded-lg bg-white border border-gray-200 text-[#374151] hover:bg-[#F5F6FA] text-xs font-semibold tabular-nums"
                            }
                          >
                            {pageNum}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : null}
              </>
            )}
          </main>

          {/* Bottom Bar Operasional Kasir */}
          <footer className="bg-white border-t border-[#EAEAEA] px-4 sm:px-5 py-2.5 flex flex-wrap items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className="w-9 h-9 rounded-lg bg-[#4353C9] text-white font-bold text-xs flex items-center justify-center shrink-0"
                aria-hidden="true"
              >
                {initials}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-[#131523] truncate">
                  {user?.nama_lengkap}
                </p>
                <p className="text-xs text-[#5F637A] truncate tabular-nums">
                  @{user?.username} &bull; Mulai {formatJamWib(activeShift.waktu_buka)}
                </p>
              </div>
              <Badge pill tone="green" className="hidden sm:inline-flex">
                <span className="w-1.5 h-1.5 rounded-full bg-[#166534]" aria-hidden="true" />
                <span>Kasir Aktif</span>
              </Badge>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Button variant="secondary" onClick={() => setHistoryModalOpen(true)}>
                <History className="w-4 h-4" aria-hidden="true" />
                <span>Riwayat Shift</span>
              </Button>

              <Button
                variant="subtle"
                onClick={() => {
                  setRestockSessionKey((k) => k + 1);
                  setRestockModalOpen(true);
                }}
              >
                <PackagePlus className="w-4 h-4" aria-hidden="true" />
                <span>Stok Masuk</span>
              </Button>

              <Button variant="dangerOutline" onClick={() => setTutupModalOpen(true)}>
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                <span>Tutup Kasir</span>
              </Button>
            </div>
          </footer>
        </div>

        {/* Panel Kanan: Keranjang Belanja */}
        <aside
          aria-label="Keranjang Belanja"
          className="w-full lg:w-[400px] xl:w-[420px] bg-white border-t lg:border-t-0 lg:border-l border-[#EAEAEA] flex flex-col lg:h-full shrink-0"
        >
          <div className="h-[68px] px-5 border-b border-[#EAEAEA] flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <h2 className="text-base font-bold text-[#131523] truncate">Keranjang Belanja</h2>
              <Badge tone="indigo" className="tabular-nums">
                {totalCartQty} Item
              </Badge>
            </div>

            {cart.length > 0 ? (
              <button
                type="button"
                onClick={handleClearCart}
                className="min-h-[44px] px-2.5 rounded-lg text-xs font-semibold text-[#B91C1C] hover:bg-[#FEF2F2] transition-colors shrink-0"
              >
                Kosongkan
              </button>
            ) : null}
          </div>

          <div className="flex-1 overflow-y-auto px-5 divide-y divide-[#F0F1F7] min-h-[200px]">
            {cart.length === 0 ? (
              <div className="h-full min-h-[220px] flex flex-col items-center justify-center text-center py-8 space-y-2">
                <div className="w-11 h-11 rounded-xl bg-[#F8F9FC] text-[#5F637A] flex items-center justify-center">
                  <ShoppingCart className="w-5 h-5" aria-hidden="true" />
                </div>
                <p className="text-sm font-semibold text-[#131523]">Keranjang masih kosong</p>
                <p className="text-xs text-[#5F637A] max-w-[240px]">
                  Scan barcode atau klik tombol tambah pada produk untuk memulai transaksi.
                </p>
              </div>
            ) : (
              cart.map((item) => {
                const lineSubtotal = item.harga_jual * item.jumlah;
                const atMaxStock = item.jumlah >= item.stok;

                return (
                  <div key={item.id_barang} className="py-3.5 flex items-center justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-[#131523] truncate">
                        {item.nama_barang}
                      </p>
                      <p className="text-xs text-[#5F637A] tabular-nums mt-0.5">
                        @ {formatRupiah(item.harga_jual)} &bull; Sisa {item.stok} {item.satuan}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <div className="inline-flex items-center rounded-lg border border-gray-200 bg-[#F8F9FC]">
                        <button
                          type="button"
                          onClick={() => handleUpdateCartQty(item.id_barang, -1)}
                          aria-label={`Kurangi jumlah ${item.nama_barang}`}
                          className="w-10 h-10 inline-flex items-center justify-center text-[#374151] hover:bg-gray-200/70 rounded-l-lg"
                        >
                          <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <span className="w-8 text-center text-xs font-bold text-[#131523] tabular-nums">
                          {item.jumlah}
                        </span>
                        <button
                          type="button"
                          disabled={atMaxStock}
                          onClick={() => handleUpdateCartQty(item.id_barang, 1)}
                          aria-label={`Tambah jumlah ${item.nama_barang}`}
                          className="w-10 h-10 inline-flex items-center justify-center text-[#4353C9] hover:bg-[#E0E7FF] disabled:opacity-40 rounded-r-lg"
                        >
                          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>

                      <div className="w-20 text-right">
                        <p className="text-sm font-bold text-[#131523] tabular-nums">
                          {formatRupiah(lineSubtotal)}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleRemoveCartItem(item.id_barang)}
                        aria-label={`Hapus ${item.nama_barang} dari keranjang`}
                        className="w-10 h-10 inline-flex items-center justify-center rounded-lg text-[#5F637A] hover:bg-[#FEF2F2] hover:text-[#B91C1C]"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <div className="p-4 sm:p-5 border-t border-[#EAEAEA] bg-white space-y-3.5 shrink-0">
            <div className="bg-[#F8F9FC] border border-[#EAEAEA] rounded-xl p-4 space-y-2 tabular-nums">
              <div className="flex items-center justify-between gap-3 text-xs">
                <span className="text-[#5F637A]">Subtotal ({totalCartQty} item)</span>
                <span className="font-semibold text-[#131523]">
                  {formatRupiah(totalCartHarga)}
                </span>
              </div>
              <div className="pt-2 border-t border-[#EAEAEA] flex items-center justify-between gap-3">
                <span className="text-xs font-bold tracking-wide text-[#5F637A]">TOTAL BAYAR</span>
                <span className="text-2xl font-bold text-[#4353C9]">
                  {formatRupiah(totalCartHarga)}
                </span>
              </div>
            </div>

            <Button
              variant="primary"
              disabled={cart.length === 0}
              onClick={() => setPaymentModalOpen(true)}
              className="w-full min-h-[52px] text-base font-bold"
            >
              BAYAR (F10)
            </Button>
          </div>
        </aside>
      </div>

      <PaymentDialog
        isOpen={paymentModalOpen}
        onClose={() => setPaymentModalOpen(false)}
        items={cart}
        totalHarga={totalCartHarga}
        totalQty={totalCartQty}
        idShift={activeShift.id_shift}
        onTransactionSuccess={handleTransactionSuccess}
      />

      <ShiftHistoryModal
        isOpen={historyModalOpen}
        onClose={() => setHistoryModalOpen(false)}
        idShift={activeShift.id_shift}
      />

      <RestockModal
        isOpen={restockModalOpen}
        sessionKey={restockSessionKey}
        onClose={() => setRestockModalOpen(false)}
        initialItem={null}
        onRestocked={(_updatedBarang, msg) => {
          setRestockModalOpen(false);
          setFeedback(msg);
          loadCatalog();
        }}
      />

      <TutupShiftModal
        isOpen={tutupModalOpen}
        onClose={() => setTutupModalOpen(false)}
        user={user}
        initialRingkasan={ringkasan}
        onShiftClosed={handleShiftClosed}
      />
    </>
  );
}
