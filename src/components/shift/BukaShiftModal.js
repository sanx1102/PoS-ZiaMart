"use client";

import { useState } from "react";
import { AlertCircle, Clock, UserCheck } from "lucide-react";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import {
  formatRupiah,
  handleIntegerKeyDown,
  sanitizeIntegerInput,
} from "@/lib/utils";

const QUICK_AMOUNTS = [100000, 150000, 200000, 300000];

const LABEL_CLASS = "block text-xs font-medium text-gray-700 mb-1.5";
const INPUT_BASE_CLASS =
  "w-full h-11 sm:h-10 px-3 rounded-lg bg-white border border-gray-200 text-sm text-gray-900 font-normal placeholder:text-[#5F637A] focus:outline-none focus:border-[#4353C9] focus:ring-2 focus:ring-[#4353C9]/15";

function formatJamWib(dateValue) {
  return (
    new Intl.DateTimeFormat("id-ID", {
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(dateValue)) + " WIB"
  );
}

function BukaShiftFormBody({ user, submitting, onSubmittingChange, onSuccess }) {
  const [saldoAwal, setSaldoAwal] = useState("200000");
  const [catatan, setCatatan] = useState("");
  const [openedAt] = useState(() => new Date());
  const [errorMessage, setErrorMessage] = useState("");

  const parsedSaldoAwal = /^\d+$/.test(saldoAwal.trim())
    ? Number.parseInt(saldoAwal.trim(), 10)
    : null;

  async function handleSubmit(event) {
    event.preventDefault();
    if (submitting) return;
    setErrorMessage("");

    const trimmed = saldoAwal.trim();
    if (!/^\d+$/.test(trimmed)) {
      setErrorMessage("Modal awal laci wajib diisi dengan nominal angka minimal Rp 0.");
      return;
    }

    const nominal = Number.parseInt(trimmed, 10);
    if (!Number.isSafeInteger(nominal) || nominal < 0) {
      setErrorMessage("Modal awal laci tidak valid.");
      return;
    }

    onSubmittingChange(true);
    try {
      const response = await fetch("/api/shift/buka", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          saldo_awal: nominal,
          catatan: catatan.trim() || null,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        setErrorMessage(data?.message || "Gagal membuka shift kasir.");
        onSubmittingChange(false);
        return;
      }

      onSubmittingChange(false);
      onSuccess?.(data.shift);
    } catch {
      setErrorMessage("Terjadi kesalahan jaringan saat membuka shift.");
      onSubmittingChange(false);
    }
  }

  return (
    <form id="buka-shift-form" onSubmit={handleSubmit} noValidate className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-lg bg-[#F8F9FC] border border-gray-200/90 text-xs text-[#374151]">
        <span className="inline-flex items-center gap-1.5 font-semibold text-[#131523] min-w-0">
          <UserCheck className="w-3.5 h-3.5 text-[#4353C9] shrink-0" aria-hidden="true" />
          <span className="truncate">{user?.nama_lengkap || "Petugas Kasir"}</span>
        </span>
        <span className="inline-flex items-center gap-1.5 text-[#5F637A] tabular-nums shrink-0">
          <Clock className="w-3.5 h-3.5 text-[#5F637A] shrink-0" aria-hidden="true" />
          <span>{formatJamWib(openedAt)}</span>
        </span>
      </div>

      {errorMessage ? (
        <div
          role="alert"
          className="flex items-start gap-2 px-3 py-2.5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-xs font-medium"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{errorMessage}</span>
        </div>
      ) : null}

      <div>
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <label htmlFor="buka-shift-saldo" className="text-xs font-medium text-gray-700">
            Modal Awal Laci *
          </label>
          <span className="text-xs font-semibold text-[#4353C9] tabular-nums">
            {parsedSaldoAwal !== null ? formatRupiah(parsedSaldoAwal) : "Rp 0"}
          </span>
        </div>
        <div className="relative">
          <span
            className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-semibold text-[#5F637A] pointer-events-none select-none"
            aria-hidden="true"
          >
            Rp
          </span>
          <input
            id="buka-shift-saldo"
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            required
            autoComplete="off"
            value={saldoAwal}
            onKeyDown={handleIntegerKeyDown}
            onChange={(e) => {
              if (errorMessage) setErrorMessage("");
              setSaldoAwal(sanitizeIntegerInput(e.target.value));
            }}
            placeholder="0"
            className={`${INPUT_BASE_CLASS} pl-9 font-semibold tabular-nums`}
          />
        </div>

        <div
          className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-2.5"
          role="group"
          aria-label="Pilihan nominal cepat modal awal"
        >
          {QUICK_AMOUNTS.map((amount) => {
            const isSelected = parsedSaldoAwal === amount;
            return (
              <button
                key={amount}
                type="button"
                onClick={() => {
                  if (errorMessage) setErrorMessage("");
                  setSaldoAwal(String(amount));
                }}
                aria-pressed={isSelected}
                className={
                  isSelected
                    ? "min-h-[44px] px-2 rounded-lg bg-[#4353C9] text-white border border-[#4353C9] text-xs font-semibold tabular-nums transition-colors"
                    : "min-h-[44px] px-2 rounded-lg bg-[#F0F4FF] text-[#374151] border border-[#C7D2FE] hover:bg-[#E0E7FF] text-xs font-semibold tabular-nums transition-colors"
                }
              >
                {formatRupiah(amount)}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <label htmlFor="buka-shift-catatan" className={LABEL_CLASS}>
          Catatan (Opsional)
        </label>
        <input
          id="buka-shift-catatan"
          type="text"
          maxLength={500}
          value={catatan}
          onChange={(e) => setCatatan(e.target.value)}
          placeholder="Catatan serah terima atau uang receh"
          className={INPUT_BASE_CLASS}
        />
      </div>
    </form>
  );
}

export default function BukaShiftModal({
  isOpen,
  onClose,
  user,
  onSuccess,
  cancelLabel = "Batal",
}) {
  const [submitting, setSubmitting] = useState(false);

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => {
        if (!submitting) onClose?.();
      }}
      title="Buka Kasir"
      maxWidth="max-w-[460px]"
      bodyClassName="p-5 sm:p-6"
      footer={
        <>
          <Button
            variant="secondary"
            onClick={() => onClose?.()}
            disabled={submitting}
          >
            {cancelLabel}
          </Button>
          <Button
            type="submit"
            form="buka-shift-form"
            variant="primary"
            disabled={submitting}
          >
            {submitting ? "Membuka Shift..." : "Buka Kasir & Mulai"}
          </Button>
        </>
      }
    >
      {isOpen ? (
        <BukaShiftFormBody
          user={user}
          submitting={submitting}
          onSubmittingChange={setSubmitting}
          onSuccess={onSuccess}
        />
      ) : null}
    </Modal>
  );
}
