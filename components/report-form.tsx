"use client";

import Link from "next/link";
import { useMemo, useState, type FormEvent } from "react";
import { CircleAlert, Check } from "lucide-react";
import type { ReportFormData, ResolvedPrefill } from "@/db/reports";
import { ROUTES } from "@/config/navigation";
import { validatePhotoMeta } from "@/lib/photo";
import {
  validateReportInput,
  hasReportErrors,
  type ReportErrors,
  type ReportInput,
} from "@/lib/report";
import { TICKET_PRIORITY_LABELS } from "@/types/domain";
import { cn } from "@/lib/utils";

interface DuplicateWarning {
  ticketCode: string;
  status: string;
  title: string;
  url: string;
}

interface CreatedReportResponse {
  ticketCode: string;
  divisionName: string;
  priority: string;
}

const inputClass =
  "min-h-12 w-full rounded-xl border border-input bg-background px-3 text-base text-foreground placeholder:text-muted-foreground";
const labelClass = "text-sm font-semibold";

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className="mt-2 text-sm font-semibold text-destructive">
      {message}
    </p>
  );
}

export function ReportForm({
  data,
  prefill,
  storageConfigured,
}: {
  data: ReportFormData;
  prefill: ResolvedPrefill;
  storageConfigured: boolean;
}) {
  const [form, setForm] = useState<ReportInput>({
    reporterName: "",
    reporterContact: "",
    buildingId: prefill.buildingId ?? "",
    roomId: prefill.roomId ?? "",
    assetId: prefill.assetId,
    categoryId: "",
    title: "",
    description: "",
  });
  const [photo, setPhoto] = useState<File | null>(null);
  const [errors, setErrors] = useState<ReportErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [created, setCreated] = useState<CreatedReportResponse | null>(null);
  const [duplicate, setDuplicate] = useState<DuplicateWarning | null>(null);
  const [honeypot, setHoneypot] = useState("");

  const rooms = useMemo(
    () => data.rooms.filter((room) => room.buildingId === form.buildingId),
    [data.rooms, form.buildingId],
  );
  const assets = useMemo(
    () => data.assets.filter((asset) => asset.roomId === form.roomId),
    [data.assets, form.roomId],
  );
  const selectedCategory = data.categories.find(
    (category) => category.id === form.categoryId,
  );
  const selectedAsset = data.assets.find((asset) => asset.id === form.assetId);
  const selectedRoom = data.rooms.find((room) => room.id === form.roomId);

  const update = (patch: Partial<ReportInput>) => {
    setForm((current) => ({ ...current, ...patch }));
    setErrors((current) => {
      const next = { ...current };
      for (const key of Object.keys(patch) as (keyof ReportInput)[]) {
        delete next[key];
      }
      delete next.form;
      return next;
    });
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
      document
        .querySelector<HTMLElement>("[aria-invalid='true']")
        ?.focus();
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
      if (confirmDuplicate) body.set("confirmDuplicate", "1");
      if (photo) body.set("photo", photo);

      const response = await fetch("/api/lapor", { method: "POST", body });
      const payload = (await response.json().catch(() => null)) as
        | (CreatedReportResponse & { errors?: ReportErrors })
        | { errors?: ReportErrors; duplicate?: DuplicateWarning }
        | null;

      if (response.status === 409 && payload && "duplicate" in payload && payload.duplicate) {
        setDuplicate(payload.duplicate);
        setErrors(payload.errors ?? {});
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
      {prefill.notice ? (
        <p
          role="status"
          className="flex gap-3 rounded-2xl border border-border bg-card p-4 text-sm leading-relaxed text-card-foreground"
        >
          <CircleAlert aria-hidden className="mt-0.5 h-5 w-5 shrink-0" />
          {prefill.notice}
        </p>
      ) : null}
      {(prefill.assetId || prefill.roomId) && !prefill.notice ? (
        <p
          role="status"
          className="rounded-2xl border border-border bg-card p-4 text-sm leading-relaxed text-card-foreground"
        >
          Lokasi terisi otomatis dari QR
          {selectedAsset ? (
            <>
              {" "}
              aset <span className="ticket-code font-semibold">{selectedAsset.assetCode}</span>
            </>
          ) : null}
          {selectedRoom ? (
            <>
              {" "}
              di {selectedRoom.name}. Periksa lagi sebelum mengirim.
            </>
          ) : (
            ". Periksa lagi sebelum mengirim."
          )}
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
      {duplicate ? (
        <div
          role="alert"
          className="rounded-2xl border border-border bg-card p-5 text-card-foreground"
        >
          <p className="font-semibold">Sudah ada tiket aktif untuk lokasi ini</p>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            Tiket{" "}
            <span className="ticket-code font-semibold text-foreground">
              {duplicate.ticketCode}
            </span>{" "}
            ({duplicate.title}) masih aktif. Periksa dulu agar laporan tidak
            menumpuk kembar.
          </p>
          <div className="mt-4 flex flex-col gap-3 sm:flex-row">
            <Link
              href={duplicate.url}
              className="flex min-h-12 items-center justify-center rounded-xl bg-primary px-5 font-medium text-primary-foreground transition-opacity hover:opacity-90"
            >
              Lihat tiket {duplicate.ticketCode}
            </Link>
            <button
              type="button"
              disabled={submitting}
              onClick={(event) => void submit(event, true)}
              className="flex min-h-12 items-center justify-center rounded-xl border border-white/20 bg-white/[0.03] px-5 font-medium transition-colors hover:bg-accent disabled:opacity-50"
            >
              Masalah saya berbeda, tetap kirim
            </button>
          </div>
        </div>
      ) : null}

      <fieldset className="space-y-5">
        <legend className="text-2xl font-semibold">Lokasi kerusakan</legend>

        <div>
          <label htmlFor="gedung" className={labelClass}>
            Gedung
          </label>
          <select
            id="gedung"
            value={form.buildingId}
            onChange={(event) =>
              update({ buildingId: event.target.value, roomId: "", assetId: null })
            }
            aria-invalid={errors.buildingId ? true : undefined}
            aria-describedby={errors.buildingId ? "gedung-error" : undefined}
            className={cn(inputClass, "mt-2")}
          >
            <option value="">Pilih gedung</option>
            {data.buildings.map((building) => (
              <option key={building.id} value={building.id}>
                {building.name} ({building.code})
              </option>
            ))}
          </select>
          <FieldError id="gedung-error" message={errors.buildingId} />
        </div>

        <div>
          <label htmlFor="ruangan" className={labelClass}>
            Ruangan
          </label>
          <select
            id="ruangan"
            value={form.roomId}
            disabled={!form.buildingId}
            onChange={(event) =>
              update({ roomId: event.target.value, assetId: null })
            }
            aria-invalid={errors.roomId ? true : undefined}
            aria-describedby={errors.roomId ? "ruangan-error" : undefined}
            className={cn(inputClass, "mt-2 disabled:opacity-50")}
          >
            <option value="">
              {form.buildingId ? "Pilih ruangan" : "Pilih gedung dulu"}
            </option>
            {rooms.map((room) => (
              <option key={room.id} value={room.id}>
                {room.name} ({room.code})
              </option>
            ))}
          </select>
          <FieldError id="ruangan-error" message={errors.roomId} />
        </div>

        <div>
          <label htmlFor="aset" className={labelClass}>
            Aset atau nomor PC <span className="font-normal text-muted-foreground">(bila ada)</span>
          </label>
          <select
            id="aset"
            value={form.assetId ?? ""}
            disabled={!form.roomId}
            onChange={(event) =>
              update({ assetId: event.target.value || null })
            }
            aria-invalid={errors.assetId ? true : undefined}
            aria-describedby={errors.assetId ? "aset-error" : "aset-bantuan"}
            className={cn(inputClass, "ticket-code mt-2 disabled:opacity-50")}
          >
            <option value="">
              {form.roomId
                ? "Keluhan umum ruangan, tanpa aset spesifik"
                : "Pilih ruangan dulu"}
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
      </fieldset>

      <fieldset className="space-y-5 border-t border-border pt-8">
        <legend className="text-2xl font-semibold">Masalahnya</legend>

        <div>
          <label htmlFor="kategori" className={labelClass}>
            Kategori
          </label>
          <select
            id="kategori"
            value={form.categoryId}
            onChange={(event) => update({ categoryId: event.target.value })}
            aria-invalid={errors.categoryId ? true : undefined}
            aria-describedby={errors.categoryId ? "kategori-error" : undefined}
            className={cn(inputClass, "mt-2")}
          >
            <option value="">Pilih kategori masalah</option>
            {data.categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name} · {category.divisionName}
              </option>
            ))}
          </select>
          <FieldError id="kategori-error" message={errors.categoryId} />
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
            Judul laporan
          </label>
          <input
            id="judul"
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
            Deskripsi kerusakan
          </label>
          <textarea
            id="deskripsi"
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
          <input
            id="foto"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(event) => {
              const file = event.target.files?.[0] ?? null;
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
            aria-invalid={errors.photo ? true : undefined}
            aria-describedby={errors.photo ? "foto-error" : "foto-bantuan"}
            className="mt-2 flex min-h-12 w-full items-center rounded-xl border border-input bg-background px-3 py-2 text-base file:mr-3 file:min-h-10 file:rounded-xl file:border-0 file:bg-secondary file:px-3 file:font-semibold file:text-secondary-foreground"
          />
          {errors.photo ? (
            <FieldError id="foto-error" message={errors.photo} />
          ) : (
            <p id="foto-bantuan" className="mt-2 text-sm leading-relaxed text-muted-foreground">
              {storageConfigured
                ? "Sangat dianjurkan untuk kerusakan fisik: foto membantu teknisi menyiapkan alat/sparepart. Format JPG, PNG, atau WebP, maksimal 5 MB."
                : "Penyimpanan foto di server belum dikonfigurasi, jadi laporan dengan foto belum bisa dikirim. Laporan tanpa foto tetap bisa dikirim."}
            </p>
          )}
          {photo ? (
            <button
              type="button"
              onClick={() => {
                setPhoto(null);
                setErrors((current) => {
                  const next = { ...current };
                  delete next.photo;
                  return next;
                });
                const input = document.getElementById("foto") as HTMLInputElement | null;
                if (input) input.value = "";
              }}
              className="mt-2 flex min-h-11 items-center rounded-xl px-2 text-sm font-semibold underline underline-offset-4"
            >
              Hapus foto {photo.name}
            </button>
          ) : null}
        </div>
      </fieldset>

      <fieldset className="space-y-5 border-t border-border pt-8">
        <legend className="text-2xl font-semibold">Data pelapor</legend>
        <div>
          <label htmlFor="nama" className={labelClass}>
            Nama lengkap
          </label>
          <input
            id="nama"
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
            Kontak yang bisa dihubungi
          </label>
          <input
            id="kontak"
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
