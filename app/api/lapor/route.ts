import { getDb } from "@/db";
import {
  createReport,
  findActiveDuplicate,
  ReportValidationError,
  validateReportReferences,
} from "@/db/reports";
import {
  hasReportErrors,
  validateReportInput,
  type ReportInput,
} from "@/lib/report";
import { submitReportWithPhoto } from "@/lib/report-submit";
import {
  clientIp,
  isHoneypotFilled,
  reportIpRateLimiter,
  reportRateLimiter,
} from "@/lib/rate-limit";
import { ROUTES } from "@/config/navigation";
import {
  deleteReportPhoto,
  PhotoValidationError,
  StorageNotConfiguredError,
  uploadReportPhoto,
} from "@/lib/storage";

export const dynamic = "force-dynamic";

function field(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

export async function POST(request: Request) {
  if (!process.env.DATABASE_URL) {
    return Response.json(
      {
        errors: {
          form: "Database UMB-Care belum terhubung di server ini, jadi laporan belum bisa disimpan. Coba lagi nanti, atau hubungi admin kampus.",
        },
      },
      { status: 503 },
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return Response.json(
      { errors: { form: "Data laporan tidak terbaca. Muat ulang halaman lalu coba lagi." } },
      { status: 400 },
    );
  }

  // Divisi tidak dibaca dari kiriman klien: server menurunkannya dari kategori.
  const input: ReportInput = {
    reporterName: field(formData, "reporterName"),
    reporterContact: field(formData, "reporterContact"),
    buildingId: field(formData, "buildingId"),
    roomId: field(formData, "roomId"),
    assetId: field(formData, "assetId") || null,
    categoryId: field(formData, "categoryId"),
    title: field(formData, "title"),
    description: field(formData, "description"),
  };

  // Honeypot: field tersembunyi yang hanya diisi bot. Tolak generik
  // tanpa membuat tiket dan tanpa memberi tahu bot alasannya.
  if (isHoneypotFilled(formData.get("website"))) {
    return Response.json(
      { errors: { form: "Laporan belum bisa dikirim. Coba lagi sebentar lagi." } },
      { status: 400 },
    );
  }

  const validation = validateReportInput(input);
  if (hasReportErrors(validation)) {
    return Response.json({ errors: validation }, { status: 422 });
  }

  // Rate limit kunci IP utama + kontak. Percobaan yang lolos validasi
  // bentuk dasar tercatat di tahap server (sukses maupun gagal
  // referensi/upload/simpan); typo field dasar dan peringatan duplikat
  // tidak dihitung agar pelapor sah tidak terkunci.
  const ip = clientIp(request);
  const rateKey = `${ip}:${input.reporterContact.trim().toLowerCase()}`;
  const limit = reportRateLimiter.check(rateKey);
  const ipLimit = reportIpRateLimiter.check(ip);
  if (!limit.allowed || !ipLimit.allowed) {
    const retryAfter = Math.max(
      limit.retryAfterSeconds,
      ipLimit.retryAfterSeconds,
    );
    return Response.json(
      {
        errors: {
          form: `Terlalu banyak laporan dari perangkat/kontak ini. Coba lagi dalam ${Math.ceil(retryAfter / 60)} menit, atau cek status tiket yang sudah dibuat.`,
        },
      },
      {
        status: 429,
        headers: { "Retry-After": String(retryAfter) },
      },
    );
  }
  const recordAttempt = () => {
    reportRateLimiter.record(rateKey);
    reportIpRateLimiter.record(ip);
  };

  // Deteksi duplikat sebelum foto diunggah agar tidak ada file yatim.
  // Hanya peringatan: pelapor boleh melanjutkan secara eksplisit.
  // Respons seminimal mungkin: tanpa judul/deskripsi/PII tiket lain.
  if (field(formData, "confirmDuplicate") !== "1") {
    try {
      const duplicate = await findActiveDuplicate(
        getDb(),
        input.roomId,
        input.assetId,
      );
      if (duplicate) {
        return Response.json(
          {
            duplicate: {
              ticketCode: duplicate.ticketCode,
              status: duplicate.status,
              affectedCount: duplicate.affectedCount,
              url: ROUTES.ticketDetail(duplicate.ticketCode),
            },
            errors: {
              form: `Sudah ada tiket aktif ${duplicate.ticketCode} untuk lokasi/aset ini. Periksa tiket tersebut dulu; bila masalahmu berbeda, kirim ulang dengan konfirmasi.`,
            },
          },
          { status: 409 },
        );
      }
    } catch {
      // Gagal memeriksa duplikat tidak boleh memblokir laporan sah;
      // pembuatan tiket di bawah tetap menegakkan validasi master data.
    }
  }

  const photo = formData.get("photo");
  try {
    const created = await submitReportWithPhoto({
      // Referensi DB divalidasi SEBELUM upload: kegagalan di sini tidak
      // meninggalkan file orphan di storage.
      validateReferences: async () => {
        await validateReportReferences(getDb(), input);
      },
      uploadPhoto: async () => {
        if (!(photo instanceof File) || photo.size === 0) return null;
        return uploadReportPhoto({
          name: photo.name,
          size: photo.size,
          type: photo.type,
          bytes: new Uint8Array(await photo.arrayBuffer()),
        });
      },
      createReport: (photoPath) => createReport(getDb(), input, photoPath),
      deletePhoto: (photoPath) => deleteReportPhoto(photoPath),
      onCleanupError: (error) => {
        console.error("Cleanup foto orphan gagal:", error);
      },
    });
    recordAttempt();
    return Response.json(created, { status: 201 });
  } catch (error) {
    // Percobaan tahap server tercatat meski gagal.
    recordAttempt();
    if (error instanceof ReportValidationError) {
      return Response.json({ errors: error.errors }, { status: 422 });
    }
    if (error instanceof PhotoValidationError) {
      return Response.json({ errors: { photo: error.message } }, { status: 422 });
    }
    if (error instanceof StorageNotConfiguredError) {
      // Gagal jujur sebelum tiket dibuat, agar foto bukti tidak hilang diam-diam.
      return Response.json({ errors: { photo: error.message } }, { status: 503 });
    }
    // Detail teknis hanya di log server; klien menerima pesan generik.
    console.error("Pengiriman laporan gagal:", error);
    const isPhoto = photo instanceof File && photo.size > 0;
    return Response.json(
      {
        errors: isPhoto
          ? {
              photo:
                "Unggah foto gagal. Coba lagi, atau kirim laporan tanpa foto.",
            }
          : {
              form: "Laporan belum bisa disimpan karena gangguan server. Coba lagi sebentar lagi.",
            },
      },
      { status: isPhoto ? 502 : 500 },
    );
  }
}
