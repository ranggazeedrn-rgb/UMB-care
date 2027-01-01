import { getDb } from "@/db";
import { createReport, ReportValidationError } from "@/db/reports";
import type { ReportInput } from "@/lib/report";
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
