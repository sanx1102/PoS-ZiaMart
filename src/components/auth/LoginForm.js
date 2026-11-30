"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Eye, EyeOff, Lock, ShieldCheck, Store, User } from "lucide-react";
import Button from "@/components/ui/Button";

export default function LoginForm() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setErrorMessage("");

    const trimmedUser = username.trim();
    if (!trimmedUser || !password) {
      setErrorMessage("Masukkan username dan kata sandi terlebih dahulu.");
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: trimmedUser, password }),
      });

      const data = await response.json();
      if (!response.ok) {
        setErrorMessage(data?.message || "Login gagal. Periksa kembali kredensial Anda.");
        setSubmitting(false);
        return;
      }

      router.push(data.redirectTo || "/");
      router.refresh();
    } catch {
      setErrorMessage("Tidak dapat terhubung ke server lokal. Coba beberapa saat lagi.");
      setSubmitting(false);
    }
  }

  return (
    <main
      id="main-content"
      className="min-h-screen w-full bg-[#131523] flex items-center justify-center px-4 py-8"
    >
      <div className="w-full max-w-[440px] bg-white rounded-2xl border border-[#23263B] shadow-2xl p-6 sm:p-9">
        <div className="flex flex-col items-center text-center mb-7">
          <div
            className="w-14 h-14 rounded-xl bg-[#F0F4FF] border border-[#C7D2FE] text-[#4353C9] font-black text-2xl flex items-center justify-center mb-4"
            aria-hidden="true"
          >
            Z
          </div>
          <h1 className="text-2xl font-extrabold text-[#131523] tracking-tight">
            PoS Zia Mart
          </h1>
          <p className="text-sm text-[#5F637A] mt-1">
            Sistem Kasir &amp; Manajemen Toko Kedai Zia Mart
          </p>
        </div>

        {errorMessage ? (
          <div
            role="alert"
            aria-live="assertive"
            className="mb-5 flex items-start gap-2.5 p-3.5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-sm"
          >
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
        ) : null}

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div>
            <label
              htmlFor="username"
              className="block text-sm font-semibold text-[#131523] mb-1.5"
            >
              Username
            </label>
            <div className="relative">
              <User
                className="w-4 h-4 text-[#5F637A] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="username"
                name="username"
                type="text"
                autoComplete="username"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Masukkan username petugas"
                className="w-full min-h-[44px] pl-10 pr-3.5 rounded-lg bg-[#F8F9FC] border border-[#D1D5DB] text-sm text-[#131523] placeholder:text-[#5F637A] focus:bg-white focus:border-[#4353C9]"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="password"
              className="block text-sm font-semibold text-[#131523] mb-1.5"
            >
              Kata Sandi
            </label>
            <div className="relative">
              <Lock
                className="w-4 h-4 text-[#5F637A] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Masukkan kata sandi"
                className="w-full min-h-[44px] pl-10 pr-12 rounded-lg bg-[#F8F9FC] border border-[#D1D5DB] text-sm text-[#131523] placeholder:text-[#5F637A] focus:bg-white focus:border-[#4353C9]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
                aria-pressed={showPassword}
                className="absolute right-0.5 top-1/2 -translate-y-1/2 w-11 h-11 inline-flex items-center justify-center rounded-md text-[#5F637A] hover:text-[#131523]"
              >
                {showPassword ? (
                  <EyeOff className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Eye className="w-4 h-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          <p className="text-xs text-[#5F637A] text-right">
            Lupa kata sandi? Hubungi Owner toko untuk reset akun.
          </p>

          <Button type="submit" disabled={submitting} className="w-full min-h-[48px] text-sm">
            {submitting ? "Memverifikasi Akun..." : "Masuk ke Sistem"}
          </Button>
        </form>

        <div className="mt-6 pt-5 border-t border-[#E5E7EB]">
          <p className="text-xs font-bold uppercase tracking-wider text-[#5F637A] mb-2.5">
            Pembagian Hak Akses Otomatis
          </p>
          <div className="space-y-2 text-xs text-[#374151] bg-[#F8F9FC] border border-[#E5E7EB] rounded-lg p-3">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#9A4205] shrink-0" aria-hidden="true" />
              <span>
                <strong>Owner / Admin:</strong> Dasbor manajemen toko, stok, dan laporan keuangan.
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Store className="w-4 h-4 text-[#4353C9] shrink-0" aria-hidden="true" />
              <span>
                <strong>Kasir POS:</strong> Meja kasir transaksi penjualan dan kelola shift.
              </span>
            </div>
          </div>
          <p className="text-[11px] text-[#5F637A] text-center mt-4">
            PoS Zia Mart v1.0
          </p>
        </div>
      </div>
    </main>
  );
}
