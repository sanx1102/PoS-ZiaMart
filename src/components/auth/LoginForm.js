"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertCircle, Eye, EyeOff, Lock, User } from "lucide-react";
import Button from "@/components/ui/Button";

export default function LoginForm() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const resetFormState = useCallback(() => {
    setIsLoading(false);
    setError("");
    setUsername("");
    setPassword("");
    setShowPassword(false);
  }, []);

  useEffect(() => {
    const frameId = window.requestAnimationFrame(() => {
      resetFormState();
    });

    function handlePageShow() {
      resetFormState();
    }

    window.addEventListener("pageshow", handlePageShow);
    return () => {
      window.cancelAnimationFrame(frameId);
      window.removeEventListener("pageshow", handlePageShow);
    };
  }, [resetFormState]);

  async function handleSubmit(event) {
    event.preventDefault();
    if (isLoading) return;
    setError("");

    const trimmedUser = username.trim();
    if (!trimmedUser || !password) {
      setError("Masukkan username dan password terlebih dahulu.");
      return;
    }

    setIsLoading(true);
    let redirected = false;
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: trimmedUser, password }),
      });

      const data = await response.json();
      if (!response.ok) {
        setError(data?.message || "Login gagal. Periksa kembali kredensial Anda.");
        return;
      }

      redirected = true;
      window.location.replace(data.redirectTo || "/");
    } catch {
      setError("Tidak dapat terhubung ke server lokal. Coba beberapa saat lagi.");
    } finally {
      if (!redirected) {
        setIsLoading(false);
      }
    }
  }

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="relative min-h-screen w-full bg-[#131523] flex items-center justify-center px-4 py-8"
    >
      <div
        className="pointer-events-none absolute inset-0 bg-[#667EEA]/[0.09]"
        aria-hidden="true"
      />

      <div className="relative z-10 w-full max-w-[440px] bg-white rounded-2xl shadow-2xl p-7 sm:p-10">
        <div className="flex flex-col items-center text-center mb-7">
          <div
            className="w-14 h-14 rounded-2xl bg-[#F0F4FF] text-[#4353C9] font-extrabold text-2xl flex items-center justify-center mb-4"
            aria-hidden="true"
          >
            Z
          </div>
          <h1 className="text-2xl font-bold text-[#131523] tracking-tight">
            PoS Zia Mart
          </h1>
          <p className="text-[13px] text-[#5F637A] mt-1">
            Sistem Kasir &amp; Manajemen Toko
          </p>
        </div>

        {error ? (
          <div
            role="alert"
            aria-live="assertive"
            className="mb-5 flex items-start gap-2.5 p-3.5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-sm"
          >
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{error}</span>
          </div>
        ) : null}

        <form onSubmit={handleSubmit} autoComplete="off" noValidate className="space-y-4">
          <div>
            <label
              htmlFor="username"
              className="block text-[13px] font-bold text-[#4A4E68] mb-1.5"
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
                autoComplete="off"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Masukkan username petugas"
                className="w-full min-h-[44px] pl-10 pr-3.5 rounded-lg bg-[#F8F9FC] border border-[#E2E6F0] text-sm text-[#131523] placeholder:text-[#5F637A] focus:bg-white focus:border-[#4353C9]"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="password"
              className="block text-[13px] font-bold text-[#4A4E68] mb-1.5"
            >
              Password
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
                autoComplete="off"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Masukkan password"
                className="w-full min-h-[44px] pl-10 pr-12 rounded-lg bg-[#F8F9FC] border border-[#E2E6F0] text-sm text-[#131523] placeholder:text-[#5F637A] focus:bg-white focus:border-[#4353C9]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Sembunyikan password" : "Tampilkan password"}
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

          <p className="text-xs text-[#5F637A] text-right text-balance">
            Lupa password? Hubungi Owner toko untuk reset akun.
          </p>

          <Button
            type="submit"
            disabled={isLoading}
            className="w-full min-h-[48px] rounded-[10px] text-[15px] font-bold"
          >
            {isLoading ? "Memeriksa Akun..." : "Masuk ke Sistem"}
          </Button>
        </form>

        <div className="mt-6 pt-5 border-t border-[#EAEAEA] text-center space-y-2">
          <p className="text-xs text-[#5F637A]">
            Akses Owner diarahkan ke Dasbor Toko dan akun Kasir diarahkan ke Meja Kasir.
          </p>
          <p className="text-[11px] font-medium text-[#5F637A]">
            Kedai Zia Mart &bull; PoS v1.0
          </p>
        </div>
      </div>
    </main>
  );
}
