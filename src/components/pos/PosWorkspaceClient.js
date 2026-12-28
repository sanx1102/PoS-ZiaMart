"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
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
import FloatingToast from "@/components/ui/FloatingToast";
import { formatRupiah } from "@/lib/utils";

const ITEMS_PER_PAGE = 16;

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
  const [remoteSearch, setRemoteSearch] = useState({ query: "", items: [] });
  const [selectedTab, setSelectedTab] = useState("SEMUA");
  const [currentPage, setCurrentPage] = useState(1);

  const [cart, setCart] = useState([]);
  const [toast, setToast] = useState(null);

  const [bukaModalOpen, setBukaModalOpen] = useState(!initialShiftData?.shift);
  const [tutupModalOpen, setTutupModalOpen] = useState(false);
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const [restockModalOpen, setRestockModalOpen] = useState(false);
  const [restockSessionKey, setRestockSessionKey] = useState(1);

  const searchInputRef = useRef(null);
  const scanBufferRef = useRef({ code: "", lastKeyAt: 0 });
  const toastCounterRef = useRef(0);

  const showToast = useCallback((message, tone = "success") => {
    toastCounterRef.current += 1;
    setToast({ id: toastCounterRef.current, message, tone });
  }, []);

  const dismissToast = useCallback(() => {
    setToast(null);
  }, []);

  const activeShift = shiftData?.shift || null;
  const ringkasan = shiftData?.ringkasan || null;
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

  const addProductToCart = useCallback(
    (product, { fromScanner = false } = {}) => {
      if (!product || product.stok <= 0) {
        showToast(`Stok "${product?.nama_barang || "Produk"}" sedang habis.`, "error");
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
        showToast(
          `Jumlah "${product.nama_barang}" mencapai batas stok (${product.stok} ${product.satuan}).`,
          "error"
        );
        return;
      }

      if (fromScanner) {
        showToast(`Ditambahkan: ${product.nama_barang}`, "success");
      }
    },
    [showToast]
  );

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
          showToast(data?.message || `Barcode "${code}" tidak ditemukan.`, "error");
          return;
        }
        addProductToCart(data.barang, { fromScanner: true });
      } catch {
        showToast("Gagal memindai barcode ke server lokal.", "error");
      }
    },
    [barangs, addProductToCart, showToast]
  );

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
    let limitReachedItem = null;
    setCart((prev) => {
      const idx = prev.findIndex((item) => item.id_barang === idBarang);
      if (idx === -1) return prev;
      const item = prev[idx];
      const nextQty = item.jumlah + delta;
      if (nextQty <= 0) {
        return prev.filter((row) => row.id_barang !== idBarang);
      }
      if (nextQty > item.stok) {
        limitReachedItem = item;
        return prev;
      }
      const next = [...prev];
      next[idx] = { ...item, jumlah: nextQty };
      return next;
    });

    if (limitReachedItem) {
      showToast(
        `Stok "${limitReachedItem.nama_barang}" tersisa ${limitReachedItem.stok} ${limitReachedItem.satuan}.`,
        "error"
      );
    }
  }

  function handleRemoveCartItem(idBarang) {
    setCart((prev) => prev.filter((item) => item.id_barang !== idBarang));
  }

  function handleClearCart() {
    setCart([]);
  }

  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (trimmed.length < 2) return undefined;

    const queryLower = trimmed.toLowerCase();
    const localCount = barangs.filter(
      (item) =>
        item.nama_barang.toLowerCase().includes(queryLower) ||
        (item.barcode && item.barcode.toLowerCase().includes(queryLower))
    ).length;

    if (barangs.length < 100 && localCount > 0) {
      return undefined;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/barang?search=${encodeURIComponent(trimmed)}&limit=50`,
          { cache: "no-store", signal: controller.signal }
        );
        if (!res.ok) return;
        const data = await res.json();
        setRemoteSearch({ query: queryLower, items: data?.barangs || [] });
      } catch {
        // Abaikan pembatalan abort atau gangguan pencarian jarak jauh.
      }
    }, 250);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [searchQuery, barangs]);

  const filteredProducts = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const sourceMap = new Map(barangs.map((item) => [item.id_barang, item]));
    if (query && remoteSearch.query === query) {
      for (const remoteItem of remoteSearch.items) {
        if (!sourceMap.has(remoteItem.id_barang)) {
          sourceMap.set(remoteItem.id_barang, remoteItem);
        }
      }
    }

    const list = Array.from(sourceMap.values()).filter((item) => {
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
  }, [barangs, remoteSearch, selectedTab, searchQuery]);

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
    showToast("Shift kasir berhasil dibuka.", "success");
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
    showToast("Shift kasir ditutup dan direkap.", "success");
    setBukaModalOpen(true);
  }

  function handleTransactionSuccess(savedTx) {
    setCart([]);
    showToast(
      `Transaksi ${savedTx.no_faktur} selesai (${formatRupiah(savedTx.total_harga)}).`,
      "success"
    );
    loadCatalog();
    refreshActiveShift();
    window.requestAnimationFrame(() => {
      searchInputRef.current?.focus();
    });
  }

  if (!activeShift) {
    return (
      <>
        <FloatingToast
          key={toast?.id || "idle"}
          message={toast?.message}
          tone={toast?.tone}
          onDismiss={dismissToast}
        />

        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-4 focus:z-[100] focus:rounded-lg focus:bg-[#131523] focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-white focus:shadow-lg"
        >
          Lewati ke konten utama
        </a>

        <div className="min-h-screen bg-[#F5F6FA] flex flex-col">
          <header className="h-14 bg-white border-b border-gray-200/80 px-4 flex items-center justify-between gap-4 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className="w-8 h-8 rounded-lg bg-[#4353C9] text-white font-bold text-sm flex items-center justify-center shrink-0"
                aria-hidden="true"
              >
                Z
              </div>
              <div className="min-w-0">
                <h1 className="text-sm font-bold text-gray-900 truncate">Zia Mart POS</h1>
                <p className="text-[11px] text-gray-500 truncate">Kedai Zia Mart</p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <Badge pill tone="amber" className="hidden sm:inline-flex">
                <span>Belum Buka Shift</span>
              </Badge>
              {user?.role === "OWNER" ? (
                <Link
                  href="/dashboard"
                  className="inline-flex items-center gap-1.5 min-h-[44px] lg:min-h-[36px] lg:h-9 px-3 rounded-lg bg-white text-gray-700 border border-gray-200 text-xs font-medium hover:bg-gray-50 transition-colors"
                >
                  <LayoutDashboard className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span className="hidden sm:inline">Dashboard</span>
                </Link>
              ) : null}
              <LogoutButton label="Logout" variant="quiet" />
            </div>
          </header>

          <main
            id="main-content"
            tabIndex={-1}
            className="flex-1 flex flex-col items-center justify-center p-4 sm:p-6"
          >
            <section className="w-full max-w-md bg-white rounded-2xl border border-gray-200/80 p-6 sm:p-7 space-y-5 text-center">
              <div className="w-12 h-12 rounded-xl bg-[#F0F4FF] text-[#4353C9] mx-auto flex items-center justify-center">
                <Lock className="w-6 h-6" aria-hidden="true" />
              </div>

              <div className="space-y-1.5">
                <h2 className="text-lg font-bold text-gray-900">Shift Kasir Belum Dibuka</h2>
                <p className="text-sm text-gray-500 leading-relaxed">
                  Masukkan modal awal laci kasir terlebih dahulu untuk membuka meja transaksi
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
                    className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-lg bg-white text-gray-700 border border-gray-200 text-sm font-semibold hover:bg-gray-50 transition-colors"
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
      <FloatingToast
        key={toast?.id || "idle"}
        message={toast?.message}
        tone={toast?.tone}
        onDismiss={dismissToast}
      />

      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-4 focus:z-[100] focus:rounded-lg focus:bg-[#131523] focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-white focus:shadow-lg"
      >
        Lewati ke konten utama
      </a>

      <div className="min-h-screen lg:h-screen lg:overflow-hidden bg-[#F5F6FA] flex flex-col lg:flex-row print:hidden">
        {/* Panel Kiri: Topbar, Bar Kategori, Grid Produk, Paginasi, dan Bottom Bar */}
        <div className="flex-1 min-w-0 flex flex-col bg-[#F8F9FC] lg:h-full">
          <header className="min-h-14 sm:h-14 bg-white border-b border-gray-200/80 px-4 py-2 sm:py-0 flex flex-wrap items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className="w-8 h-8 rounded-lg bg-[#4353C9] text-white font-bold text-sm flex items-center justify-center shrink-0"
                aria-hidden="true"
              >
                Z
              </div>
              <div className="min-w-0">
                <h1 className="text-sm font-bold text-gray-900 truncate leading-tight">
                  Zia Mart POS
                </h1>
                <p className="text-[11px] text-gray-500 truncate leading-tight">Kedai Zia Mart</p>
              </div>
            </div>

            <div className="order-3 sm:order-2 w-full sm:w-auto sm:flex-1 sm:max-w-md relative flex items-center">
              <Search
                className="w-4 h-4 text-[#5F637A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                ref={searchInputRef}
                id="pos-search-input"
                type="search"
                aria-label="Scan barcode atau cari produk"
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
                placeholder="Scan barcode atau cari produk"
                className="w-full min-h-[44px] lg:min-h-[36px] lg:h-9 pl-9 pr-14 rounded-lg bg-gray-50 border border-gray-200 text-sm text-gray-900 placeholder:text-[#5F637A] focus:bg-white focus:outline-none focus:border-[#4353C9] focus:ring-2 focus:ring-[#4353C9]/15 transition-colors"
              />
              <div className="absolute right-1.5 top-1/2 -translate-y-1/2 flex items-center gap-1">
                {searchQuery ? (
                  <button
                    type="button"
                    aria-label="Bersihkan pencarian"
                    onClick={() => {
                      setSearchQuery("");
                      setCurrentPage(1);
                      searchInputRef.current?.focus();
                    }}
                    className="w-10 h-10 lg:w-7 lg:h-7 inline-flex items-center justify-center rounded text-gray-500 hover:text-gray-900 hover:bg-gray-200/70"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                ) : (
                  <kbd className="hidden sm:inline-flex items-center px-1.5 py-0.5 text-[10px] font-medium text-gray-500 bg-white border border-gray-200 rounded">
                    F2
                  </kbd>
                )}
              </div>
            </div>

            <div className="order-2 sm:order-3 flex items-center gap-2 shrink-0">
              {user?.role === "OWNER" ? (
                <Link
                  href="/dashboard"
                  className="inline-flex items-center gap-1.5 min-h-[44px] lg:min-h-[36px] lg:h-9 px-3 rounded-lg bg-white text-gray-700 border border-gray-200 text-xs font-medium hover:bg-gray-50 transition-colors"
                >
                  <LayoutDashboard className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span className="hidden md:inline">Dashboard</span>
                </Link>
              ) : null}
              <LogoutButton label="Logout" variant="quiet" />
            </div>
          </header>

          {/* Bar Kategori Satu Baris */}
          <nav
            aria-label="Filter kategori produk"
            className="bg-white border-b border-gray-200/80 px-4 py-2.5 flex items-center justify-between gap-3 shrink-0"
          >
            <div className="flex items-center gap-1.5 overflow-x-auto min-w-0">
              <button
                type="button"
                onClick={() => {
                  setSelectedTab("SEMUA");
                  setCurrentPage(1);
                }}
                aria-pressed={selectedTab === "SEMUA"}
                className={
                  selectedTab === "SEMUA"
                    ? "min-h-[44px] lg:min-h-[32px] lg:h-8 px-3 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 bg-[#4353C9] text-white tabular-nums transition-colors"
                    : "min-h-[44px] lg:min-h-[32px] lg:h-8 px-3 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 bg-white text-gray-600 border border-gray-200/80 hover:bg-gray-50 tabular-nums transition-colors"
                }
              >
                Semua{barangs.length > 0 ? ` (${barangs.length})` : ""}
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
                    ? "min-h-[44px] lg:min-h-[32px] lg:h-8 px-3 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 bg-[#4353C9] text-white tabular-nums transition-colors"
                    : "min-h-[44px] lg:min-h-[32px] lg:h-8 px-3 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 bg-white text-gray-600 border border-gray-200/80 hover:bg-gray-50 tabular-nums transition-colors"
                }
              >
                Konsinyasi
                {categoryCounts.konsinyasiCount > 0
                  ? ` (${categoryCounts.konsinyasiCount})`
                  : ""}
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
                        ? "min-h-[44px] lg:min-h-[32px] lg:h-8 px-3 text-xs font-medium rounded-lg whitespace-nowrap capitalize shrink-0 bg-[#4353C9] text-white tabular-nums transition-colors"
                        : "min-h-[44px] lg:min-h-[32px] lg:h-8 px-3 text-xs font-medium rounded-lg whitespace-nowrap capitalize shrink-0 bg-white text-gray-600 border border-gray-200/80 hover:bg-gray-50 tabular-nums transition-colors"
                    }
                  >
                    {kat.nama_kategori}
                    {count > 0 ? ` (${count})` : ""}
                  </button>
                );
              })}
            </div>

            <span className="hidden xl:inline-block text-xs text-gray-500 whitespace-nowrap tabular-nums shrink-0">
              {filteredProducts.length} produk
            </span>
          </nav>

          {/* Grid Katalog Produk */}
          <main
            id="main-content"
            tabIndex={-1}
            className="flex-1 overflow-y-auto p-4 space-y-3"
          >
            {catalogError ? (
              <div
                role="alert"
                className="flex items-center justify-between gap-3 p-4 rounded-xl bg-red-50 border border-red-200 text-[#B91C1C] text-sm"
              >
                <span>{catalogError}</span>
                <Button variant="secondary" onClick={loadCatalog}>
                  <RefreshCw className="w-4 h-4" aria-hidden="true" />
                  <span>Coba Lagi</span>
                </Button>
              </div>
            ) : loadingCatalog && barangs.length === 0 ? (
              <div className="py-12 text-center text-sm text-gray-500">
                Memuat daftar produk toko...
              </div>
            ) : paginatedProducts.length === 0 ? (
              <div className="bg-white rounded-xl border border-gray-200/80 p-10 text-center space-y-3">
                <p className="text-sm font-semibold text-gray-900">Produk tidak ditemukan</p>
                <p className="text-xs text-gray-500">
                  {searchQuery
                    ? `Tidak ada barang yang cocok dengan "${searchQuery}".`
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
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3">
                  {paginatedProducts.map((barang) => {
                    const outOfStock = barang.stok <= 0;
                    const inCartQty =
                      cart.find((item) => item.id_barang === barang.id_barang)?.jumlah || 0;
                    const maxedInCart = !outOfStock && inCartQty >= barang.stok;

                    return (
                      <article
                        key={barang.id_barang}
                        className={`p-3.5 rounded-xl border border-gray-200/80 transition-all flex flex-col justify-between gap-3 ${
                          outOfStock
                            ? "bg-gray-50/70 opacity-75"
                            : "bg-white hover:border-[#4353C9]/50"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="text-[11px] text-gray-500 truncate">
                              {barang.kategori?.nama_kategori || "Umum"}
                            </span>
                            {barang.is_konsinyasi ? (
                              <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200/80 text-[10px] font-medium shrink-0">
                                Konsinyasi
                              </span>
                            ) : null}
                          </div>

                          {!outOfStock ? (
                            <span
                              className={`text-[11px] tabular-nums shrink-0 ${
                                barang.is_stok_menipis
                                  ? "text-amber-700 font-medium"
                                  : "text-gray-500"
                              }`}
                            >
                              {barang.stok} {barang.satuan}
                            </span>
                          ) : null}
                        </div>

                        <div>
                          <h2 className="text-sm font-semibold text-gray-900 line-clamp-2 leading-snug">
                            {barang.nama_barang}
                          </h2>
                          <p className="font-mono text-[11px] text-gray-500 truncate mt-0.5">
                            {barang.barcode || `SKU-${barang.id_barang}`}
                          </p>
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-bold text-gray-900 tabular-nums">
                            {formatRupiah(barang.harga_jual)}
                          </span>

                          {outOfStock ? (
                            <span className="h-8 px-2.5 rounded-lg bg-gray-100 text-gray-500 text-xs font-medium inline-flex items-center">
                              Habis
                            </span>
                          ) : (
                            <button
                              type="button"
                              disabled={maxedInCart}
                              onClick={() => addProductToCart(barang)}
                              aria-label={`Tambah ${barang.nama_barang} ke keranjang`}
                              className="min-h-[44px] min-w-[44px] lg:min-h-[32px] lg:min-w-[32px] lg:h-8 px-2.5 rounded-lg bg-[#4353C9]/10 text-[#4353C9] hover:bg-[#4353C9] hover:text-white disabled:opacity-45 text-xs font-semibold inline-flex items-center justify-center gap-1 tabular-nums transition-colors"
                            >
                              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                              {inCartQty > 0 ? <span>{inCartQty}</span> : null}
                            </button>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>

                {totalPages > 1 ? (
                  <div className="bg-white rounded-xl border border-gray-200/80 px-4 py-2 flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs text-gray-500 tabular-nums">
                      {(safePage - 1) * ITEMS_PER_PAGE + 1}-
                      {Math.min(safePage * ITEMS_PER_PAGE, filteredProducts.length)} dari{" "}
                      {filteredProducts.length} produk
                    </p>
                    <div className="flex items-center gap-1">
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
                                ? "min-w-11 min-h-11 lg:min-w-8 lg:min-h-8 lg:h-8 px-2.5 rounded-lg bg-[#4353C9] text-white text-xs font-semibold tabular-nums"
                                : "min-w-11 min-h-11 lg:min-w-8 lg:min-h-8 lg:h-8 px-2.5 rounded-lg bg-white border border-gray-200 text-gray-600 hover:bg-gray-50 text-xs font-medium tabular-nums"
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

          {/* Bottom Bar Operasional Padat */}
          <footer className="min-h-[52px] sm:h-13 px-4 py-2 sm:py-0 bg-white border-t border-gray-200/80 flex flex-wrap items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="text-xs font-semibold text-gray-900 truncate">
                {user?.nama_lengkap}
              </span>
              <span className="text-xs text-gray-500 hidden sm:inline tabular-nums">
                &bull; Mulai {formatJamWib(activeShift.waktu_buka)}
              </span>
              <span className="inline-flex items-center gap-1.5 bg-emerald-50 text-emerald-800 border border-emerald-200/80 text-[11px] font-medium px-2 py-0.5 rounded-full shrink-0">
                <span className="w-1.5 h-1.5 rounded-full bg-[#166534]" aria-hidden="true" />
                <span>Shift Aktif</span>
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setHistoryModalOpen(true)}
                className="min-h-[44px] lg:min-h-[32px] lg:h-8 px-3 rounded-lg bg-white border border-gray-200 text-xs font-medium text-gray-700 hover:bg-gray-50 inline-flex items-center gap-1.5 transition-colors"
              >
                <History className="w-3.5 h-3.5 text-gray-500" aria-hidden="true" />
                <span>Riwayat Shift</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setRestockSessionKey((k) => k + 1);
                  setRestockModalOpen(true);
                }}
                className="min-h-[44px] lg:min-h-[32px] lg:h-8 px-3 rounded-lg bg-[#F0F4FF] border border-[#C7D2FE] text-xs font-medium text-[#4353C9] hover:bg-[#E0E7FF] inline-flex items-center gap-1.5 transition-colors"
              >
                <PackagePlus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Stok Masuk</span>
              </button>

              <button
                type="button"
                onClick={() => setTutupModalOpen(true)}
                className="min-h-[44px] lg:min-h-[32px] lg:h-8 px-3 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-[#B91C1C] hover:bg-red-100 inline-flex items-center gap-1.5 transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Tutup Kasir</span>
              </button>
            </div>
          </footer>
        </div>

        {/* Panel Kanan: Keranjang Belanja (Struktur Struk Kasir) */}
        <aside
          aria-label="Keranjang Belanja"
          className="w-full lg:w-[380px] xl:w-[400px] bg-white border-t lg:border-t-0 lg:border-l border-gray-200/80 flex flex-col lg:h-full shrink-0"
        >
          <div className="h-14 px-4 border-b border-gray-200/80 flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <h2 className="text-sm font-bold text-gray-900">Keranjang</h2>
              <span className="text-xs font-medium bg-gray-100 text-gray-700 px-2 py-0.5 rounded-full tabular-nums">
                {totalCartQty} item
              </span>
            </div>

            {cart.length > 0 ? (
              <button
                type="button"
                onClick={handleClearCart}
                className="text-xs font-medium text-gray-500 hover:text-red-600 px-2 py-1 rounded-md transition-colors"
              >
                Kosongkan
              </button>
            ) : null}
          </div>

          <div className="flex-1 overflow-y-auto px-4 divide-y divide-gray-100 min-h-[180px]">
            {cart.length === 0 ? (
              <div className="h-full min-h-[220px] flex flex-col items-center justify-center text-center py-8 space-y-2">
                <div className="w-10 h-10 rounded-xl bg-gray-50 border border-gray-200/80 text-gray-500 flex items-center justify-center">
                  <ShoppingCart className="w-4 h-4" aria-hidden="true" />
                </div>
                <p className="text-sm font-semibold text-gray-900">Keranjang kosong</p>
                <p className="text-xs text-gray-500 max-w-[230px]">
                  Scan barcode atau pilih produk dari daftar untuk memulai transaksi.
                </p>
              </div>
            ) : (
              cart.map((item) => {
                const lineSubtotal = item.harga_jual * item.jumlah;
                const atMaxStock = item.jumlah >= item.stok;

                return (
                  <div key={item.id_barang} className="py-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-medium text-gray-900 truncate">
                        {item.nama_barang}
                      </p>
                      <button
                        type="button"
                        onClick={() => handleRemoveCartItem(item.id_barang)}
                        aria-label={`Hapus ${item.nama_barang} dari keranjang`}
                        className="min-w-[44px] min-h-[44px] lg:min-w-[32px] lg:min-h-[32px] inline-flex items-center justify-center text-[#5F637A] hover:text-red-600 rounded transition-colors shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs text-gray-500 tabular-nums">
                        {formatRupiah(item.harga_jual)}
                      </span>

                      <div className="inline-flex items-center h-11 lg:h-7 border border-gray-200 rounded-md bg-white">
                        <button
                          type="button"
                          onClick={() => handleUpdateCartQty(item.id_barang, -1)}
                          aria-label={`Kurangi jumlah ${item.nama_barang}`}
                          className="w-11 lg:w-7 h-full inline-flex items-center justify-center text-gray-600 hover:bg-gray-50 rounded-l-md"
                        >
                          <Minus className="w-3 h-3" aria-hidden="true" />
                        </button>
                        <span className="w-8 lg:w-7 text-center text-xs font-semibold text-gray-900 tabular-nums">
                          {item.jumlah}
                        </span>
                        <button
                          type="button"
                          disabled={atMaxStock}
                          onClick={() => handleUpdateCartQty(item.id_barang, 1)}
                          aria-label={`Tambah jumlah ${item.nama_barang}`}
                          className="w-11 lg:w-7 h-full inline-flex items-center justify-center text-[#4353C9] hover:bg-gray-50 disabled:opacity-40 rounded-r-md"
                        >
                          <Plus className="w-3 h-3" aria-hidden="true" />
                        </button>
                      </div>

                      <span className="text-sm font-semibold text-gray-900 tabular-nums text-right min-w-[78px]">
                        {formatRupiah(lineSubtotal)}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <div className="border-t border-gray-200 bg-gray-50/70 p-4 space-y-3 shrink-0">
            <div className="flex items-center justify-between text-xs text-gray-500 tabular-nums">
              <span>Subtotal ({totalCartQty} item)</span>
              <span className="font-medium text-gray-700">
                {formatRupiah(totalCartHarga)}
              </span>
            </div>

            <div className="flex items-center justify-between text-lg font-bold text-gray-900 tabular-nums">
              <span>Total Bayar</span>
              <span>{formatRupiah(totalCartHarga)}</span>
            </div>

            <button
              type="button"
              disabled={cart.length === 0}
              onClick={() => setPaymentModalOpen(true)}
              className="w-full h-11 rounded-lg bg-[#4353C9] hover:bg-[#3644B0] active:bg-[#2C3796] text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
            >
              <span>Bayar</span>
              <kbd className="text-[10px] font-semibold bg-white/20 text-white px-1.5 py-0.5 rounded">
                F10
              </kbd>
            </button>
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
          showToast(msg, "success");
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
