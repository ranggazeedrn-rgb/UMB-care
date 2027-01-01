import { getDb } from "@/db";
import {
  createReport,
  findActiveDuplicate,
  ReportValidationError,
} from "@/db/reports";
import {
  hasReportErrors,
  validateReportInput,
  type ReportInput,
} from "@/lib/report";
import {
  clientIp,
  isHoneypotFilled,
  reportRateLimiter,
} from "@/lib/rate-limit";
import { ROUTES } from "@/config/navigation";
import {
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

  // Rate limit per IP + identitas pelapor (maks 3 laporan/15 menit).
  const rateKey = `${clientIp(request)}:${input.reporterContact.trim().toLowerCase()}`;
  const limit = reportRateLimiter.check(rateKey);
  if (!limit.allowed) {
    return Response.json(
      {
        errors: {
          form: `Terlalu banyak laporan dari perangkat/kontak ini. Coba lagi dalam ${Math.ceil(limit.retryAfterSeconds / 60)} menit, atau cek status tiket yang sudah dibuat.`,
        },
      },
      {
        status: 429,
        headers: { "Retry-After": String(limit.retryAfterSeconds) },
      },
    );
  }

  // Deteksi duplikat sebelum foto diunggah agar tidak ada file yatim.
  // Hanya peringatan: pelapor boleh melanjutkan secara eksplisit.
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
              title: duplicate.title,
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

  let photoUrl: string | null = null;
  const photo = formData.get("photo");
  if (photo instanceof File && photo.size > 0) {
    try {
      photoUrl = await uploadReportPhoto({
        name: photo.name,
        size: photo.size,
        type: photo.type,
        bytes: new Uint8Array(await photo.arrayBuffer()),
      });
    } catch (error) {
      if (error instanceof PhotoValidationError) {
        return Response.json({ errors: { photo: error.message } }, { status: 422 });
      }
      if (error instanceof StorageNotConfiguredError) {
        // Gagal jujur sebelum tiket dibuat, agar foto bukti tidak hilang diam-diam.
        return Response.json({ errors: { photo: error.message } }, { status: 503 });
      }
      return Response.json(
        {
          errors: {
            photo:
              error instanceof Error
                ? error.message
                : "Unggah foto gagal. Coba lagi, atau kirim laporan tanpa foto.",
          },
        },
        { status: 502 },
      );
    }
  }

  try {
    const created = await createReport(getDb(), input, photoUrl);
    reportRateLimiter.record(rateKey);
    return Response.json(created, { status: 201 });
  } catch (error) {
    if (error instanceof ReportValidationError) {
      return Response.json({ errors: error.errors }, { status: 422 });
    }
    return Response.json(
      {
        errors: {
          form: "Laporan belum bisa disimpan karena gangguan server. Coba lagi sebentar lagi.",
        },
      },
      { status: 500 },
    );
  }
}
