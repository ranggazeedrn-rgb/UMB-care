"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type FormEvent,
} from "react";
import { CircleAlert, Check, ScanLine, X } from "lucide-react";
import { PhotoDropzone } from "@/components/photo-dropzone";
import { AffectedCountBadge, StatusBadge } from "@/components/ticket-badges";
import type { ReportFormData, ResolvedPrefill } from "@/db/reports";
import { ROUTES } from "@/config/navigation";
import {
  detectCameraScanMode,
  type CameraScanMode,
} from "@/lib/camera-support";
import { validatePhotoMeta } from "@/lib/photo";
import {
  matchPcAsset,
  parsePcQr,
  pcNumberFromAssetCode,
} from "@/lib/qr-scan";
import {
  validateReportInput,
  hasReportErrors,
  resolveDivisionPrefill,
  type DivisionSlug,
  type ReportErrors,
  type ReportInput,
} from "@/lib/report";
import {
  ROOM_TYPE_LABELS,
  TICKET_PRIORITY_LABELS,
  TICKET_STATUSES,
  type TicketStatus,
} from "@/types/domain";
import { cn } from "@/lib/utils";

interface DuplicateWarning {
  ticketCode: string;
  status: string;
  affectedCount: number;
  url: string;
}

interface CreatedReportResponse {
  ticketCode: string;
  divisionName: string;
  priority: string;
}

type RoomOption = ReportFormData["rooms"][number];
type AssetOption = ReportFormData["assets"][number];

const inputClass =
  "min-h-12 w-full rounded-xl border border-input bg-background px-3 text-base text-foreground placeholder:text-muted-foreground";
const labelClass = "text-sm font-semibold";
const SCANNER_ELEMENT_ID = "umb-pc-scanner";

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className="mt-2 text-sm font-semibold text-destructive">
      {message}
    </p>
  );
}

/** Tanda kolom wajib: bintang aksen emerald, dibacakan sebagai wajib. */
function RequiredMark() {
  return (
    <span aria-hidden className="ml-1 font-semibold text-umb-emerald">
      *
    </span>
  );
}

export function ReportForm({
  data,
  prefill,
  prefillDivision = null,
  storageConfigured,
}: {
  data: ReportFormData;
  prefill: ResolvedPrefill;
  /** Slug divisi dari kartu landing (?divisi=it-lab), bila ada. */
  prefillDivision?: DivisionSlug | null;
  storageConfigured: boolean;
}) {
  const divisionPrefill = resolveDivisionPrefill(data.categories, prefillDivision);
  const router = useRouter();
  const [form, setForm] = useState<ReportInput>({
    reporterName: "",
    reporterContact: "",
    buildingId: prefill.buildingId ?? "",
    roomId: prefill.roomId ?? "",
    assetId: prefill.assetId,
    categoryId: divisionPrefill?.categoryId ?? "",
    title: "",
    description: "",
  });
  const [photo, setPhoto] = useState<File | null>(null);
  const [errors, setErrors] = useState<ReportErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [created, setCreated] = useState<CreatedReportResponse | null>(null);
  const [duplicate, setDuplicate] = useState<{
    key: string;
    warning: DuplicateWarning;
  } | null>(null);
  const [dismissedKey, setDismissedKey] = useState<string | null>(null);
  const [affectedBusy, setAffectedBusy] = useState(false);
  const [affectedError, setAffectedError] = useState<string | null>(null);
  const [honeypot, setHoneypot] = useState("");
  const [divisionFilter, setDivisionFilter] = useState<string | null>(
    divisionPrefill?.divisionName ?? null,
  );

  const prefillRoom = data.rooms.find((room) => room.id === prefill.roomId);
  // Ruangan-first: tab lantai mengikuti ruangan prefill QR; manual mulai
  // lantai 1. Grid ruangan tampil selama belum ada ruangan terpilih atau
  // pelapor menekan "Ganti ruangan".
  const [floorTab, setFloorTab] = useState<number>(prefillRoom?.floor ?? 1);
  const [pickingRoom, setPickingRoom] = useState<boolean>(!prefill.roomId);
  const [scanOpen, setScanOpen] = useState(false);
  // Dukungan kamera dideteksi setelah mount (hindari hydration mismatch):
  // null = belum diketahui, grid manual selalu tampil sebagai fallback.
  const cameraMode = useSyncExternalStore<CameraScanMode | null>(
    useCallback(() => () => {}, []),
    detectCameraScanMode,
    () => null,
  );
  const [scanError, setScanError] = useState<string | null>(null);
  const [scanNotice, setScanNotice] = useState<string | null>(null);
  const [pendingMoveAsset, setPendingMoveAsset] = useState<AssetOption | null>(
    null,
  );

  const floors = useMemo(() => {
    const unique = [...new Set(data.rooms.map((room) => room.floor))].sort(
      (a, b) => a - b,
    );
    return unique.length > 0 ? unique : [1, 2];
  }, [data.rooms]);
  const roomsOnFloor = useMemo(
    () => data.rooms.filter((room) => room.floor === floorTab),
    [data.rooms, floorTab],
  );
  const assets = useMemo(
    () => data.assets.filter((asset) => asset.roomId === form.roomId),
    [data.assets, form.roomId],
  );
  const pcAssets = useMemo(
    () => assets.filter((asset) => asset.assetType === "PC"),
    [assets],
  );
  const selectedCategory = data.categories.find(
    (category) => category.id === form.categoryId,
  );
  const visibleCategories = divisionFilter
    ? data.categories.filter((c) => c.divisionName === divisionFilter)
    : data.categories;
  const selectedAsset = data.assets.find((asset) => asset.id === form.assetId);
  const selectedRoom = data.rooms.find((room) => room.id === form.roomId);
  const selectedBuilding = data.buildings.find(
    (building) => building.id === form.buildingId,
  );
  const isLab = selectedRoom?.roomType === "LAB_KOMPUTER";
  const locationKey = `${form.roomId}:${form.assetId ?? ""}`;
  const visibleDuplicate =
    duplicate && duplicate.key === locationKey && dismissedKey !== locationKey
      ? duplicate.warning
      : null;

  const update = (patch: Partial<ReportInput>) => {
    setForm((current) => ({ ...current, ...patch }));
    setErrors((current) => {
      const next = { ...current };
      for (const key of Object.keys(patch) as (keyof ReportInput)[]) {
        delete next[key];
      }
      delete next.buildingId;
      delete next.form;
      return next;
    });
  };

  const selectRoom = (room: RoomOption, assetId: string | null = null) => {
    // Gedung otomatis mengikuti ruangan; tidak ada dropdown gedung.
    update({ buildingId: room.buildingId, roomId: room.id, assetId });
    setFloorTab(room.floor);
    setPickingRoom(false);
    setScanNotice(null);
    setScanError(null);
    setPendingMoveAsset(null);
  };

  const changeRoom = () => {
    setFloorTab(selectedRoom?.floor ?? floorTab);
    update({ buildingId: "", roomId: "", assetId: null });
    setPickingRoom(true);
    setScanOpen(false);
    setScanNotice(null);
    setPendingMoveAsset(null);
  };

  /* ------------------------- scan QR PC ------------------------- */
  const scannerRef = useRef<{
    stop: () => Promise<void>;
    clear: () => void;
  } | null>(null);
  const scanHandledRef = useRef(false);

  const stopScanner = useCallback(async () => {
    const scanner = scannerRef.current;
    scannerRef.current = null;
    if (!scanner) return;
    try {
      await scanner.stop();
    } catch {
      // Scanner belum sempat jalan; clear di bawah tetap membersihkan UI.
    }
    try {
      scanner.clear();
    } catch {
      // Elemen mungkin sudah dilepas React saat unmount.
    }
  }, []);

  const handleScan = useCallback(
    (decoded: string) => {
      if (scanHandledRef.current) return;
      scanHandledRef.current = true;
      setScanOpen(false);
      void stopScanner();

      const code = parsePcQr(decoded);
      if (!code) {
        setPendingMoveAsset(null);
        setScanError(
          "QR yang dipindai bukan QR PC UMB-Care yang dikenali. Coba pindai stiker di meja PC, atau pilih nomor PC manual di bawah.",
        );
        return;
      }
      const match = matchPcAsset(data.assets, code, form.roomId || null);
      if (!match) {
        setPendingMoveAsset(null);
        setScanError(
          `Kode PC ${code} tidak ada di daftar aset aktif. Periksa stikernya, atau pilih nomor PC manual di bawah.`,
        );
        return;
      }
      setScanError(null);
      if (match.sameRoom) {
        update({ assetId: match.asset.id });
        setPendingMoveAsset(null);
        setScanNotice(`PC terdeteksi dari QR: ${match.asset.assetCode}.`);
        return;
      }
      const otherRoom = data.rooms.find(
        (room) => room.id === match.asset.roomId,
      );
      setPendingMoveAsset(match.asset);
      setScanNotice(
        `QR itu milik ${match.asset.assetCode} di ${otherRoom ? `${otherRoom.name} (Lantai ${otherRoom.floor})` : "ruangan lain"}, bukan ruangan yang sedang dipilih.`,
      );
    },
    [data.assets, data.rooms, form.roomId, stopScanner],
  );
  const handleScanRef = useRef(handleScan);
  useEffect(() => {
    handleScanRef.current = handleScan;
  }, [handleScan]);

  useEffect(() => {
    if (!scanOpen) return;
    scanHandledRef.current = false;
    let cancelled = false;
    void (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error("getUserMedia tidak didukung");
        }
        // Dynamic import: library scanner hanya dimuat saat dibutuhkan.
        const { Html5Qrcode } = await import("html5-qrcode");
        if (cancelled) return;
        const scanner = new Html5Qrcode(SCANNER_ELEMENT_ID);
        scannerRef.current = scanner;
        await scanner.start(
          { facingMode: "environment" },
          { fps: 10, qrbox: { width: 240, height: 240 } },
          (decoded) => handleScanRef.current(decoded),
          () => {
            // Frame tanpa QR adalah keadaan normal saat memindai.
          },
        );
      } catch {
        if (!cancelled) {
          setScanError(
            "Kamera tidak bisa dibuka (izin ditolak atau tidak didukung peramban ini). Izinkan akses kamera lalu coba lagi, atau pilih nomor PC manual di bawah.",
          );
          setScanOpen(false);
        }
      }
    })();
    return () => {
      cancelled = true;
      void stopScanner();
    };
  }, [scanOpen, stopScanner]);

  /* ------------------- soft-warn tiket duplikat ------------------- */
  useEffect(() => {
    if (!form.roomId || dismissedKey === locationKey) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      const params = new URLSearchParams({ roomId: form.roomId });
      if (form.assetId) params.set("assetId", form.assetId);
      fetch(`/api/lapor/duplicate?${params.toString()}`, {
        signal: controller.signal,
      })
        .then(async (response) => {
          if (!response.ok) return;
          const payload = (await response.json().catch(() => null)) as {
            duplicate?: DuplicateWarning | null;
          } | null;
          setDuplicate(
            payload?.duplicate
              ? { key: locationKey, warning: payload.duplicate }
              : null,
          );
          setAffectedError(null);
        })
        .catch(() => {
          // Soft-warn gagal tidak boleh memblokir laporan; server tetap
          // memeriksa duplikat lagi saat submit (409).
        });
    }, 350);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [form.roomId, form.assetId, locationKey, dismissedKey]);

  const markAffected = async (warning: DuplicateWarning) => {
    setAffectedBusy(true);
    setAffectedError(null);
    try {
      const response = await fetch(
        `/api/tickets/${encodeURIComponent(warning.ticketCode)}/affected`,
        { method: "POST" },
      );
      const payload = (await response.json().catch(() => null)) as {
        already?: boolean;
        url?: string;
        error?: string;
      } | null;
      if (response.ok || payload?.already) {
        router.push(payload?.url ?? warning.url);
        return;
      }
      setAffectedError(
        payload?.error ??
          "Tanda terdampak belum bisa disimpan. Coba lagi sebentar lagi.",
      );
    } catch {
      setAffectedError(
        "Koneksi terputus saat menandai terdampak. Periksa jaringan lalu coba lagi.",
      );
    } finally {
      setAffectedBusy(false);
    }
  };

  const submit = async (event: FormEvent, confirmDuplicate = false) => {
    event.preventDefault();
    const validation = validateReportInput(form);
    if (photo) {
      const photoError = validatePhotoMeta(photo);
      if (photoError) validation.photo = photoError;
    }
    setErrors(validation);
    if (hasReportErrors(validation)) {
      requestAnimationFrame(() => {
        (document.querySelector<HTMLElement>("[aria-invalid='true']") ??
          document.getElementById("ruangan-grid"))?.focus();
      });
      return;
    }

    setSubmitting(true);
    try {
      const body = new FormData();
      body.set("reporterName", form.reporterName);
      body.set("reporterContact", form.reporterContact);
      body.set("buildingId", form.buildingId);
      body.set("roomId", form.roomId);
      if (form.assetId) body.set("assetId", form.assetId);
      body.set("categoryId", form.categoryId);
      body.set("title", form.title);
      body.set("description", form.description);
      body.set("website", honeypot);
      // Banner duplikat yang disembunyikan pelapor ("masalah berbeda")
      // berarti konfirmasi eksplisit untuk kombinasi lokasi ini.
      if (confirmDuplicate || dismissedKey === locationKey) {
        body.set("confirmDuplicate", "1");
      }
      if (photo) body.set("photo", photo);

      const response = await fetch("/api/lapor", { method: "POST", body });
      const payload = (await response.json().catch(() => null)) as
        | (CreatedReportResponse & { errors?: ReportErrors })
        | { errors?: ReportErrors; duplicate?: DuplicateWarning }
        | null;

      if (response.status === 409 && payload && "duplicate" in payload && payload.duplicate) {
        setDuplicate({ key: locationKey, warning: payload.duplicate });
        setDismissedKey(null);
        setErrors(payload.errors ?? {});
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }
      if (!response.ok) {
        setErrors(
          payload?.errors ?? {
            form: "Laporan belum bisa dikirim. Coba lagi sebentar lagi.",
          },
        );
        return;
      }
      setDuplicate(null);
      setCreated(payload as CreatedReportResponse);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      setErrors({
        form: "Koneksi terputus saat mengirim laporan. Periksa jaringan lalu coba lagi.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  if (created) {
    return (
      <div className="rounded-2xl border border-border bg-card p-6 text-card-foreground sm:p-8">
        <p className="flex items-center gap-2 font-semibold">
          <Check aria-hidden className="h-5 w-5" />
          Laporan terkirim
        </p>
        <p className="mt-4 text-base leading-relaxed text-muted-foreground">
          Simpan kode tiket ini untuk memeriksa status perbaikan tanpa login.
          Laporanmu masuk antrean divisi {created.divisionName}.
        </p>
        <p className="ticket-code mt-6 break-all text-3xl font-semibold sm:text-4xl">
          {created.ticketCode}
        </p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <Link
            href={ROUTES.ticketDetail(created.ticketCode)}
            className="flex min-h-12 items-center justify-center rounded-xl bg-primary px-6 font-medium text-primary-foreground transition-opacity hover:opacity-90"
          >
            Cek status tiket
          </Link>
          <Link
            href={ROUTES.home}
            className="flex min-h-12 items-center justify-center rounded-xl border border-white/20 bg-white/[0.03] px-6 font-medium transition-colors hover:bg-accent hover:text-accent-foreground"
          >
            Kembali ke beranda
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-8">
      {/* Kartu konteks ruangan: elemen pertama form (ruangan-first). */}
      <section
        aria-label="Lokasi kerusakan"
        className="rounded-2xl border border-umb-emerald/40 bg-white/[0.035] p-5 backdrop-blur-md sm:p-6"
      >
        <p className="micro-label flex items-center gap-2 text-muted-foreground">
          <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-umb-emerald" />
          Lokasi kerusakan
        </p>

        {!pickingRoom && selectedRoom ? (
          <div className="mt-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xl font-semibold leading-tight">
                  Lantai {selectedRoom.floor} • {selectedRoom.name}
                </p>
                <p className="ticket-code mt-1 text-sm text-muted-foreground">
                  {selectedRoom.code}
                  {selectedBuilding ? ` · ${selectedBuilding.name}` : ""}
                </p>
              </div>
              <button
                type="button"
                onClick={changeRoom}
                className="flex min-h-11 items-center rounded-xl border border-white/20 bg-white/[0.03] px-4 text-sm font-medium transition-colors hover:bg-accent"
              >
                Ganti ruangan
              </button>
            </div>

            {selectedAsset ? (
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <span className="ticket-code inline-flex min-h-9 items-center rounded-full bg-status-selesai-soft px-3 text-sm font-semibold text-status-selesai-foreground">
                  {selectedAsset.assetCode}
                </span>
                <span className="text-sm text-muted-foreground">
                  {selectedAsset.name}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    update({ assetId: null });
                    setScanNotice(null);
                  }}
                  className="flex min-h-11 items-center rounded-xl px-2 text-sm font-semibold underline underline-offset-4"
                >
                  {isLab ? "Lepas / ganti PC" : "Lepas aset"}
                </button>
              </div>
            ) : null}

            {isLab && !selectedAsset ? (
              <div className="mt-5">
                {cameraMode === "manual-only" ? (
                  <p className="rounded-xl border border-white/[0.12] bg-white/[0.03] p-4 text-sm leading-relaxed text-muted-foreground">
                    Kamera tidak tersedia di perangkat/peramban ini, jadi
                    pemindaian QR tidak ditampilkan. Pilih nomor PC manual
                    di bawah.
                  </p>
                ) : !scanOpen ? (
                  cameraMode ? (
                    <button
                      type="button"
                      onClick={() => {
                        setScanError(null);
                        setScanNotice(null);
                        setPendingMoveAsset(null);
                        setScanOpen(true);
                      }}
                      className={
                        cameraMode === "scan-primary"
                          ? "flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-6 font-medium text-primary-foreground transition-opacity hover:opacity-90 sm:w-auto"
                          : "flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/[0.03] px-6 font-medium transition-colors hover:bg-accent sm:w-auto"
                      }
                    >
                      <ScanLine aria-hidden className="h-5 w-5" />
                      Scan QR PC
                    </button>
                  ) : null
                ) : (
                  <div>
                    <div
                      id={SCANNER_ELEMENT_ID}
                      className="min-h-64 w-full overflow-hidden rounded-2xl bg-black [&_video]:w-full"
                    />
                    <button
                      type="button"
                      onClick={() => setScanOpen(false)}
                      className="mt-3 flex min-h-11 items-center gap-2 rounded-xl border border-white/20 bg-white/[0.03] px-4 text-sm font-medium transition-colors hover:bg-accent"
                    >
                      <X aria-hidden className="h-4 w-4" />
                      Tutup kamera
                    </button>
                  </div>
                )}

                <p className="mt-5 text-sm font-semibold">
                  {cameraMode === "manual-only"
                    ? "Pilih nomor PC"
                    : "Atau pilih nomor PC manual"}
                </p>
                <div
                  role="group"
                  aria-label="Nomor PC"
                  className="mt-2 grid grid-cols-5 gap-2"
                >
                  {pcAssets.map((asset) => (
                    <button
                      key={asset.id}
                      type="button"
                      aria-pressed={form.assetId === asset.id}
                      onClick={() => update({ assetId: asset.id })}
                      className={cn(
                        "ticket-code flex min-h-11 items-center justify-center rounded-xl border text-sm font-semibold transition-colors",
                        form.assetId === asset.id
                          ? "border-umb-emerald/60 bg-status-selesai-soft text-status-selesai-foreground"
                          : "border-white/[0.12] bg-white/[0.03] hover:bg-accent",
                      )}
                    >
                      {pcNumberFromAssetCode(asset.assetCode) ?? asset.assetCode}
                    </button>
                  ))}
                </div>
                <p className="mt-2 text-sm text-muted-foreground">
                  Kosongkan nomor PC bila kerusakan menyangkut ruangan secara
                  umum.
                </p>
              </div>
            ) : null}

            {!isLab && assets.length > 0 ? (
              <div className="mt-5">
                <label htmlFor="aset" className={labelClass}>
                  Aset{" "}
                  <span className="font-normal text-muted-foreground">
                    (bila ada)
                  </span>
                </label>
                <select
                  id="aset"
                  value={form.assetId ?? ""}
                  onChange={(event) =>
                    update({ assetId: event.target.value || null })
                  }
                  aria-invalid={errors.assetId ? true : undefined}
                  aria-describedby={errors.assetId ? "aset-error" : "aset-bantuan"}
                  className={cn(inputClass, "ticket-code mt-2")}
                >
                  <option value="">
                    Keluhan umum ruangan, tanpa aset spesifik
                  </option>
                  {assets.map((asset) => (
                    <option key={asset.id} value={asset.id}>
                      {asset.assetCode} · {asset.name}
                    </option>
                  ))}
                </select>
                {errors.assetId ? (
                  <FieldError id="aset-error" message={errors.assetId} />
                ) : (
                  <p id="aset-bantuan" className="mt-2 text-sm text-muted-foreground">
                    Kosongkan bila kerusakan menyangkut ruangan secara umum.
                  </p>
                )}
              </div>
            ) : null}
          </div>
        ) : (
          <div className="mt-4">
            <p className="font-semibold">Di ruangan mana kerusakannya?<RequiredMark /></p>
            <div
              role="tablist"
              aria-label="Pilih lantai"
              className="mt-3 flex gap-2"
            >
              {floors.map((floor) => (
                <button
                  key={floor}
                  type="button"
                  role="tab"
                  aria-selected={floorTab === floor}
                  onClick={() => setFloorTab(floor)}
                  className={cn(
                    "flex min-h-11 flex-1 items-center justify-center rounded-xl border px-4 text-sm font-medium transition-colors sm:flex-none sm:px-6",
                    floorTab === floor
                      ? "border-umb-emerald/60 bg-status-selesai-soft text-status-selesai-foreground"
                      : "border-white/[0.12] bg-white/[0.03] text-muted-foreground hover:text-foreground",
                  )}
                >
                  Lantai {floor}
                </button>
              ))}
            </div>
            <div
              id="ruangan-grid"
              role="group"
              aria-label={`Ruangan lantai ${floorTab}`}
              tabIndex={-1}
              className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3"
            >
              {roomsOnFloor.map((room) => (
                <button
                  key={room.id}
                  type="button"
                  onClick={() => selectRoom(room)}
                  className="flex min-h-[72px] flex-col items-start justify-center gap-1 rounded-2xl border border-white/[0.12] bg-white/[0.03] px-4 py-3 text-left transition-colors hover:border-umb-emerald/50 hover:bg-accent"
                >
                  <span className="text-sm font-semibold leading-snug">
                    {room.name}
                  </span>
                  <span className="ticket-code text-xs text-muted-foreground">
                    {room.code} · {ROOM_TYPE_LABELS[room.roomType]}
                  </span>
                </button>
              ))}
            </div>
            {roomsOnFloor.length === 0 ? (
              <p className="mt-3 text-sm text-muted-foreground">
                Belum ada ruangan aktif di lantai ini.
              </p>
            ) : null}
          </div>
        )}

        {scanError ? (
          <p
            role="alert"
            className="mt-4 flex gap-3 rounded-2xl border border-destructive p-4 text-sm font-semibold leading-relaxed text-destructive"
          >
            <CircleAlert aria-hidden className="mt-0.5 h-5 w-5 shrink-0" />
            {scanError}
          </p>
        ) : null}
        {scanNotice ? (
          <div
            role="status"
            className="mt-4 rounded-2xl border border-border bg-card p-4 text-sm leading-relaxed text-card-foreground"
          >
            <p>{scanNotice}</p>
            {pendingMoveAsset ? (
              <button
                type="button"
                onClick={() => {
                  const room = data.rooms.find(
                    (row) => row.id === pendingMoveAsset.roomId,
                  );
                  if (room) selectRoom(room, pendingMoveAsset.id);
                }}
                className="mt-3 flex min-h-11 items-center rounded-xl bg-primary px-4 font-medium text-primary-foreground transition-opacity hover:opacity-90"
              >
                Pindah ke{" "}
                {data.rooms.find((row) => row.id === pendingMoveAsset.roomId)
                  ?.name ?? "ruangan PC tersebut"}
              </button>
            ) : null}
          </div>
        ) : null}
        <FieldError id="ruangan-error" message={errors.roomId ?? errors.buildingId} />
      </section>

      {visibleDuplicate ? (
        <div
          role="alert"
          className="rounded-2xl border border-umb-emerald/40 bg-card p-5 text-card-foreground"
        >
          <p className="font-semibold">
            Sudah ada tiket aktif untuk lokasi ini
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="ticket-code font-semibold">
              {visibleDuplicate.ticketCode}
            </span>
            {(TICKET_STATUSES as readonly string[]).includes(
              visibleDuplicate.status,
            ) ? (
              <StatusBadge status={visibleDuplicate.status as TicketStatus} />
            ) : null}
            <AffectedCountBadge count={visibleDuplicate.affectedCount} />
          </div>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            Sudah ada laporan aktif di lokasi/aset yang kamu pilih — bila
            masalahmu sama, tandai dirimu terdampak agar petugas tahu
            dampaknya meluas, tanpa membuat laporan kembar.
          </p>
          {affectedError ? (
            <p role="alert" className="mt-3 text-sm font-semibold text-destructive">
              {affectedError}
            </p>
          ) : null}
          <div className="mt-4 flex flex-col gap-3 sm:flex-row">
            <button
              type="button"
              disabled={affectedBusy}
              onClick={() => void markAffected(visibleDuplicate)}
              className="flex min-h-12 items-center justify-center rounded-xl bg-primary px-5 font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              {affectedBusy
                ? "Menandai..."
                : "Saya juga mengalami ini (+1)"}
            </button>
            <button
              type="button"
              onClick={() => setDismissedKey(locationKey)}
              className="flex min-h-12 items-center justify-center rounded-xl border border-white/20 bg-white/[0.03] px-5 font-medium transition-colors hover:bg-accent"
            >
              Ini masalah berbeda, buat laporan baru
            </button>
          </div>
          <p className="mt-3 text-sm text-muted-foreground">
            <Link
              href={visibleDuplicate.url}
              className="font-medium underline underline-offset-4"
            >
              Lihat tiket {visibleDuplicate.ticketCode}
            </Link>
          </p>
        </div>
      ) : null}

      {prefill.notice ? (
        <p
          role="status"
          className="flex gap-3 rounded-2xl border border-border bg-card p-4 text-sm leading-relaxed text-card-foreground"
        >
          <CircleAlert aria-hidden className="mt-0.5 h-5 w-5 shrink-0" />
          {prefill.notice}
        </p>
      ) : null}
      {errors.form ? (
        <p
          role="alert"
          className="flex gap-3 rounded-2xl border border-destructive p-4 text-sm font-semibold leading-relaxed text-destructive"
        >
          <CircleAlert aria-hidden className="mt-0.5 h-5 w-5 shrink-0" />
          {errors.form}
        </p>
      ) : null}

      {/* Honeypot anti-bot: tersembunyi dari manusia dan teknologi bantu. */}
      <div aria-hidden className="absolute -left-[9999px] top-auto h-px w-px overflow-hidden">
        <label>
          Website
          <input
            tabIndex={-1}
            autoComplete="off"
            value={honeypot}
            onChange={(event) => setHoneypot(event.target.value)}
          />
        </label>
      </div>

      <fieldset className="space-y-5 border-t border-border pt-8">
        <legend className="text-2xl font-semibold">Masalahnya</legend>

        <div>
          <label htmlFor="kategori" className={labelClass}>
            Kategori<RequiredMark />
          </label>
          <select
            id="kategori"
            required
            value={form.categoryId}
            onChange={(event) => update({ categoryId: event.target.value })}
            aria-invalid={errors.categoryId ? true : undefined}
            aria-describedby={errors.categoryId ? "kategori-error" : undefined}
            className={cn(inputClass, "mt-2")}
          >
            <option value="">Pilih kategori masalah</option>
            {visibleCategories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name} · {category.divisionName}
              </option>
            ))}
          </select>
          <FieldError id="kategori-error" message={errors.categoryId} />
          {divisionFilter ? (
            <p className="mt-2 text-sm text-muted-foreground">
              Kategori difilter ke divisi {divisionFilter} dari pilihanmu di
              beranda.{" "}
              <button
                type="button"
                onClick={() => setDivisionFilter(null)}
                className="inline-flex min-h-11 items-center font-semibold text-foreground underline underline-offset-4"
              >
                Tampilkan semua kategori
              </button>
            </p>
          ) : null}
          {selectedCategory ? (
            <p role="status" className="mt-3 rounded-2xl bg-muted p-3 text-sm leading-relaxed">
              Laporan diarahkan ke divisi{" "}
              <strong>{selectedCategory.divisionName}</strong> dengan prioritas
              awal{" "}
              {TICKET_PRIORITY_LABELS[selectedCategory.defaultPriority].toLowerCase()}.
            </p>
          ) : null}
        </div>

        <div>
          <label htmlFor="judul" className={labelClass}>
            Judul laporan<RequiredMark />
          </label>
          <input
            id="judul"
            required
            value={form.title}
            onChange={(event) => update({ title: event.target.value })}
            placeholder="Contoh: PC 14 tidak menyala sama sekali"
            maxLength={180}
            aria-invalid={errors.title ? true : undefined}
            aria-describedby={errors.title ? "judul-error" : undefined}
            className={cn(inputClass, "mt-2")}
          />
          <FieldError id="judul-error" message={errors.title} />
        </div>

        <div>
          <label htmlFor="deskripsi" className={labelClass}>
            Deskripsi kerusakan<RequiredMark />
          </label>
          <textarea
            id="deskripsi"
            required
            value={form.description}
            onChange={(event) => update({ description: event.target.value })}
            placeholder="Sebutkan gejalanya, sejak kapan terjadi, dan apa yang sudah dicoba."
            rows={5}
            maxLength={2000}
            aria-invalid={errors.description ? true : undefined}
            aria-describedby={errors.description ? "deskripsi-error" : undefined}
            className="mt-2 w-full rounded-xl border border-input bg-background px-3 py-3 text-base text-foreground placeholder:text-muted-foreground"
          />
          <FieldError id="deskripsi-error" message={errors.description} />
        </div>

        <div>
          <label htmlFor="foto" className={labelClass}>
            Foto bukti <span className="font-normal text-muted-foreground">(opsional)</span>
          </label>
          <div className="mt-2">
            <PhotoDropzone
              id="foto"
              file={photo}
              error={errors.photo}
              describedBy={errors.photo ? "foto-error" : "foto-bantuan"}
              onChange={(file) => {
                setPhoto(file);
                setErrors((current) => {
                  const next = { ...current };
                  if (file) {
                    const photoError = validatePhotoMeta(file);
                    if (photoError) next.photo = photoError;
                    else delete next.photo;
                  } else {
                    delete next.photo;
                  }
                  return next;
                });
              }}
            />
          </div>
          {errors.photo ? (
            <FieldError id="foto-error" message={errors.photo} />
          ) : (
            <p id="foto-bantuan" className="mt-2 text-sm leading-relaxed text-muted-foreground">
              {storageConfigured
                ? "Sangat dianjurkan untuk kerusakan fisik: foto membantu teknisi menyiapkan alat/sparepart. Format JPG, PNG, atau WebP, maksimal 5 MB."
                : "Penyimpanan foto di server belum dikonfigurasi, jadi laporan dengan foto belum bisa dikirim. Laporan tanpa foto tetap bisa dikirim."}
            </p>
          )}
        </div>
      </fieldset>

      <fieldset className="space-y-5 border-t border-border pt-8">
        <legend className="text-2xl font-semibold">Data pelapor</legend>
        <div>
          <label htmlFor="nama" className={labelClass}>
            Nama lengkap<RequiredMark />
          </label>
          <input
            id="nama"
            required
            value={form.reporterName}
            onChange={(event) => update({ reporterName: event.target.value })}
            placeholder="Nama mahasiswa, dosen, atau staf"
            autoComplete="name"
            maxLength={150}
            aria-invalid={errors.reporterName ? true : undefined}
            aria-describedby={errors.reporterName ? "nama-error" : undefined}
            className={cn(inputClass, "mt-2")}
          />
          <FieldError id="nama-error" message={errors.reporterName} />
        </div>
        <div>
          <label htmlFor="kontak" className={labelClass}>
            Kontak yang bisa dihubungi<RequiredMark />
          </label>
          <input
            id="kontak"
            required
            value={form.reporterContact}
            onChange={(event) => update({ reporterContact: event.target.value })}
            placeholder="Email kampus atau nomor WhatsApp"
            autoComplete="email"
            maxLength={100}
            aria-invalid={errors.reporterContact ? true : undefined}
            aria-describedby={errors.reporterContact ? "kontak-error" : "kontak-bantuan"}
            className={cn(inputClass, "mt-2")}
          />
          {errors.reporterContact ? (
            <FieldError id="kontak-error" message={errors.reporterContact} />
          ) : (
            <p id="kontak-bantuan" className="mt-2 text-sm text-muted-foreground">
              Kontak hanya untuk keperluan tindak lanjut dan tidak ditampilkan di
              halaman cek tiket publik.
            </p>
          )}
        </div>
      </fieldset>

      <button
        type="submit"
        disabled={submitting}
        className="min-h-12 w-full rounded-xl bg-primary px-6 text-base font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
      >
        {submitting ? "Mengirim laporan..." : "Kirim laporan"}
      </button>
    </form>
  );
}
