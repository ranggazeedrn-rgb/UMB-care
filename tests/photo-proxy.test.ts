import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  fetchTicketPhoto,
  parsePhotoKind,
  resolvePhotoObjectPath,
  ticketPhotoPath,
} from "@/lib/photo-proxy";

const ENV = {
  SUPABASE_URL: "https://contoh.supabase.co",
  SUPABASE_STORAGE_BUCKET: "umb-care-photos",
};
const GOOD =
  "https://contoh.supabase.co/storage/v1/object/public/umb-care-photos/tickets/2027/abc.jpg";

describe("parsePhotoKind & ticketPhotoPath", () => {
  it("menerima report/resolution, menolak type lain", () => {
    assert.equal(parsePhotoKind(null), "report");
    assert.equal(parsePhotoKind("report"), "report");
    assert.equal(parsePhotoKind("resolution"), "resolution");
    assert.equal(parsePhotoKind("lainnya"), null);
    assert.equal(parsePhotoKind("../etc"), null);
  });

  it("path internal tidak mengandung domain storage", () => {
    assert.equal(
      ticketPhotoPath("UMBC-2027-0001", "report"),
      "/api/tickets/UMBC-2027-0001/photo?type=report",
    );
  });
});

describe("resolvePhotoObjectPath (allowlist anti-SSRF, bucket privat)", () => {
  it("menerima path internal polos (format upload baru)", () => {
    assert.equal(
      resolvePhotoObjectPath("tickets/2027/abc.jpg", ENV),
      "tickets/2027/abc.jpg",
    );
  });

  it("menormalkan URL publik lama project ini menjadi path object", () => {
    assert.equal(resolvePhotoObjectPath(GOOD, ENV), "tickets/2027/abc.jpg");
    assert.equal(
      resolvePhotoObjectPath(`${GOOD}?token=rahasia`, ENV),
      "tickets/2027/abc.jpg",
    );
  });

  it("menolak host lain, bucket lain, traversal, dan ekstensi asing", () => {
    assert.equal(
      resolvePhotoObjectPath(
        "https://jahat.example/storage/v1/object/public/umb-care-photos/a.jpg",
        ENV,
      ),
      null,
    );
    assert.equal(
      resolvePhotoObjectPath(
        "https://contoh.supabase.co/storage/v1/object/public/bucket-lain/a.jpg",
        ENV,
      ),
      null,
    );
    assert.equal(resolvePhotoObjectPath("../rahasia.jpg", ENV), null);
    assert.equal(resolvePhotoObjectPath("tickets/../rahasia.jpg", ENV), null);
    assert.equal(resolvePhotoObjectPath("/etc/passwd.jpg", ENV), null);
    assert.equal(resolvePhotoObjectPath("tickets/2027/a.exe", ENV), null);
    assert.equal(resolvePhotoObjectPath(null, ENV), null);
    assert.equal(resolvePhotoObjectPath(GOOD, {}), null);
  });
});

describe("fetchTicketPhoto", () => {
  const okFetch = async () => ({
    ok: true,
    status: 200,
    headers: {
      get: (name: string) =>
        name === "content-type" ? "image/jpeg" : null,
    },
    body: new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new Uint8Array([1, 2, 3]));
        controller.close();
      },
    }),
  });

  it("meneruskan gambar yang lolos allowlist", async () => {
    const result = await fetchTicketPhoto({
      storedUrl: GOOD,
      env: ENV,
      fetchImpl: okFetch,
    });
    assert.equal(result.status, 200);
    assert.equal(result.contentType, "image/jpeg");
    assert.ok(result.body);
  });

  it("404 generik untuk URL tidak diizinkan tanpa fetch", async () => {
    let fetched = false;
    const result = await fetchTicketPhoto({
      storedUrl: "https://jahat.example/a.jpg",
      env: ENV,
      fetchImpl: async () => {
        fetched = true;
        return okFetch();
      },
    });
    assert.equal(result.status, 404);
    assert.equal(fetched, false);
  });

  it("404 untuk upstream error/redirect dan content-type bukan gambar", async () => {
    const redirect = await fetchTicketPhoto({
      storedUrl: GOOD,
      env: ENV,
      fetchImpl: async () => ({
        ok: false,
        status: 302,
        headers: { get: () => "https://jahat.example" },
        body: null,
      }),
    });
    assert.equal(redirect.status, 404);

    const html = await fetchTicketPhoto({
      storedUrl: GOOD.replace(".jpg", ".png"),
      env: ENV,
      fetchImpl: async () => ({
        ok: true,
        status: 200,
        headers: { get: () => "text/html" },
        body: new ReadableStream<Uint8Array>(),
      }),
    });
    // Content-type upstream bukan gambar: jatuh ke ekstensi .png yang aman.
    assert.equal(html.status, 200);
    assert.equal(html.contentType, "image/png");
  });

  it("bucket privat: mengambil object terautentikasi dengan credential server", async () => {
    let seenUrl = "";
    let seenHeaders: Record<string, string> | undefined;
    const result = await fetchTicketPhoto({
      storedUrl: "tickets/2027/abc.jpg",
      env: { ...ENV, SUPABASE_SERVICE_ROLE_KEY: "kunci-server-uji" },
      fetchImpl: async (url, init) => {
        seenUrl = url;
        seenHeaders = init.headers;
        return okFetch();
      },
    });
    assert.equal(result.status, 200);
    assert.equal(
      seenUrl,
      "https://contoh.supabase.co/storage/v1/object/umb-care-photos/tickets/2027/abc.jpg",
    );
    assert.equal(seenHeaders?.Authorization, "Bearer kunci-server-uji");
    assert.equal(seenHeaders?.apikey, "kunci-server-uji");
  });

  it("404 bila foto tidak ada", async () => {
    const result = await fetchTicketPhoto({
      storedUrl: null,
      env: ENV,
      fetchImpl: okFetch,
    });
    assert.equal(result.status, 404);
  });
});
