"use client";

import { useEffect, useState } from "react";
import { Printer } from "lucide-react";
import ShiftRekapPreview from "@/components/shift/ShiftRekapPreview";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import { ErrorState, LoadingState } from "@/components/ui/DataState";
import Modal from "@/components/ui/Modal";

export default function ShiftRekapDetailModal({ isOpen, idShift, onClose }) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [rekap, setRekap] = useState(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  useEffect(() => {
    if (!isOpen || !idShift) return undefined;
    const controller = new AbortController();

    fetch(`/api/shift/${idShift}/rekap`, {
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data?.message || "Gagal memuat detail rekap shift.");
        }
        setRekap(data?.rekap || null);
        setError("");
        setLoading(false);
      })
      .catch((err) => {
        if (err?.name === "AbortError") return;
        setError(err?.message || "Gagal memuat detail rekap shift.");
        setLoading(false);
      });

    return () => controller.abort();
  }, [isOpen, idShift, reloadNonce]);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={idShift ? `Detail Rekap Shift #${idShift}` : "Detail Rekap Shift"}
      maxWidth="max-w-lg"
      headerClassName="bg-white border-b border-gray-100 px-6 py-3.5"
      bodyClassName="px-6 py-4"
      footerClassName="bg-white border-t border-gray-100 px-6 py-3.5 gap-2.5"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Tutup
          </Button>
          <Button
            variant="primary"
            disabled={loading || !rekap}
            onClick={() => {
              if (typeof window !== "undefined" && typeof window.print === "function") {
                window.print();
              }
            }}
          >
            <Printer className="w-4 h-4" aria-hidden="true" />
            <span>Cetak Rekap Shift</span>
          </Button>
        </>
      }
    >
      {loading ? (
        <LoadingState message="Memuat rekap shift..." />
      ) : error ? (
        <ErrorState
          message={error}
          onRetry={() => {
            setLoading(true);
            setError("");
            setReloadNonce((n) => n + 1);
          }}
        />
      ) : rekap ? (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#5F637A]">Status Shift</span>
            <Badge pill tone={rekap.status === "AKTIF" ? "green" : "neutral"}>
              {rekap.status === "AKTIF" ? "Aktif Berjalan" : "Sudah Ditutup"}
            </Badge>
          </div>
          <ShiftRekapPreview rekap={rekap} />
        </div>
      ) : null}
    </Modal>
  );
}
