import { getDb } from "@/db";
import { getTicketPhotoUrls } from "@/db/reports";
import { fetchTicketPhoto, parsePhotoKind } from "@/lib/photo-proxy";
import { parseTicketCode } from "@/lib/ticket-code";

export const dynamic = "force-dynamic";

/**
 * Proxy foto bukti: menyajikan foto tiket dari route internal agar
 * browser tidak pernah melihat domain Supabase Storage.
 *
 * Model akses sama dengan /cek-tiket/[kode]: kode tiket adalah kuncinya.
 * Tidak ada listing/enumerasi; kode/type/foto yang tidak ada semuanya
 * 404 generik. URL storage hanya di-fetch server setelah allowlist
 * ketat di lib/photo-proxy.ts (anti-SSRF).
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ kode: string }> },
) {
  const notFound = () =>
    Response.json({ error: "Foto tidak ditemukan." }, { status: 404 });

  const kind = parsePhotoKind(new URL(request.url).searchParams.get("type"));
  if (!kind) return notFound();

  const { kode } = await params;
  let decoded = kode;
  try {
    decoded = decodeURIComponent(kode);
  } catch {
    return notFound();
  }
  const parsed = parseTicketCode(decoded);
  if (!parsed) return notFound();

  if (!process.env.DATABASE_URL) {
    return Response.json(
      { error: "Foto belum bisa dimuat saat ini." },
      { status: 503 },
    );
  }

  try {
    const urls = await getTicketPhotoUrls(getDb(), parsed.code);
    if (!urls) return notFound();
    const storedUrl =
      kind === "report" ? urls.photoUrl : urls.resolutionPhotoUrl;
    if (!storedUrl) return notFound();

    const photo = await fetchTicketPhoto({ storedUrl });
    if (photo.status !== 200 || !photo.body || !photo.contentType) {
      return notFound();
    }

    return new Response(photo.body, {
      status: 200,
      headers: {
        "Content-Type": photo.contentType,
        "Content-Disposition": "inline",
        "Cache-Control": "private, max-age=300",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return Response.json(
      { error: "Foto belum bisa dimuat saat ini." },
      { status: 503 },
    );
  }
}
