import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  parseReportPrefill,
  sanitizePrefillValue,
  validateReportInput,
  type ReportInput,
} from "@/lib/report";
import { sniffPhotoType, validatePhotoBytes, validatePhotoMeta } from "@/lib/photo";
import {
  buildPhotoObjectPath,
  readStorageConfig,
  StorageNotConfiguredError,
  uploadReportPhoto,
} from "@/lib/storage";

const VALID_INPUT: ReportInput = {
  reporterName: "Mahasiswa Uji",
  reporterContact: "mahasiswa@umb.ac.id",
  buildingId: "11111111-1111-4111-8111-111111111111",
  roomId: "22222222-2222-4222-8222-222222222222",
  assetId: "33333333-3333-4333-8333-333333333333",
  categoryId: "44444444-4444-4444-8444-444444444444",
  title: "PC 14 tidak menyala",
  description: "PC tidak menyala sejak pagi, lampu power mati total.",
};

describe("parsing prefill QR", () => {
  it("menerima slug ruangan dan aset", () => {
    assert.deepEqual(
      parseReportPrefill({ room: "LAB-208", asset: "LAB208-PC-14" }),
      { room: "LAB-208", asset: "LAB208-PC-14", division: null },
    );
  });

  it("menyamakan huruf kecil dan mengambil nilai pertama dari array", () => {
    assert.deepEqual(
      parseReportPrefill({ room: ["lab-208", "KELAS-101"], asset: "lab208-pc-14" }),
      { room: "LAB-208", asset: "LAB208-PC-14", division: null },
    );
  });

  it("menolak nilai sampah dengan aman", () => {
    for (const raw of ["../etc/passwd", "LAB 1", "LAB1;DROP", "", "  ", "-LAB1", "A".repeat(101)]) {
      assert.equal(sanitizePrefillValue(raw), null, raw);
    }
    assert.equal(sanitizePrefillValue(undefined), null);
  });
});

describe("validasi input laporan", () => {
  it("menerima input lengkap", () => {
    assert.deepEqual(validateReportInput(VALID_INPUT), {});
  });

  it("menolak field kosong dengan pesan Bahasa Indonesia", () => {
    const errors = validateReportInput({
      reporterName: "",
      reporterContact: "",
      buildingId: "",
      roomId: "",
      assetId: "bukan-uuid",
      categoryId: "",
      title: "pendek",
      description: "singkat",
    });
    assert.match(errors.reporterName ?? "", /nama/i);
    assert.match(errors.reporterContact ?? "", /kontak/i);
    assert.match(errors.buildingId ?? "", /gedung/i);
    assert.match(errors.roomId ?? "", /ruangan/i);
    assert.match(errors.assetId ?? "", /aset/i);
    assert.match(errors.categoryId ?? "", /kategori/i);
    assert.match(errors.title ?? "", /judul/i);
    assert.match(errors.description ?? "", /deskripsi|jelaskan/i);
  });

  it("aset boleh kosong untuk keluhan umum ruangan", () => {
    assert.deepEqual(validateReportInput({ ...VALID_INPUT, assetId: null }), {});
  });
});

const JPEG_BYTES = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
const PNG_BYTES = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);

describe("validasi foto bukti", () => {
  it("mengenali magic bytes JPG dan PNG", () => {
    assert.equal(sniffPhotoType(JPEG_BYTES), "image/jpeg");
    assert.equal(sniffPhotoType(PNG_BYTES), "image/png");
    assert.equal(sniffPhotoType(new Uint8Array([1, 2, 3])), null);
  });

  it("menolak tipe dan ukuran di luar batas", () => {
    assert.match(
      validatePhotoMeta({ name: "a.gif", size: 100, type: "image/gif" }) ?? "",
      /JPG, PNG, atau WebP/,
    );
    assert.match(
      validatePhotoMeta({ name: "a.jpg", size: 6 * 1024 * 1024, type: "image/jpeg" }) ?? "",
      /5 MB/,
    );
  });

  it("menolak file yang mengaku JPG tetapi isinya bukan", () => {
    const error = validatePhotoBytes(
      { name: "jahat.jpg", size: PNG_BYTES.length, type: "image/jpeg" },
      PNG_BYTES,
    );
    assert.match(error ?? "", /tidak cocok/);
  });
});

describe("penyimpanan foto", () => {
  it("belum terkonfigurasi bila env tidak lengkap", () => {
    assert.equal(readStorageConfig({}), null);
    assert.equal(
      readStorageConfig({ SUPABASE_URL: "https://contoh.supabase.co" }),
      null,
    );
  });

  it("upload tanpa konfigurasi gagal jujur, bukan sukses palsu", async () => {
    await assert.rejects(
      () =>
        uploadReportPhoto(
          { name: "bukti.jpg", size: JPEG_BYTES.length, type: "image/jpeg", bytes: JPEG_BYTES },
          { env: {} },
        ),
      (error: unknown) => error instanceof StorageNotConfiguredError,
    );
  });

  it("nama objek dibuat server, bukan dari nama file pengguna", () => {
    const path = buildPhotoObjectPath(
      "image/jpeg",
      new Date("2027-01-02T00:00:00Z"),
      "550e8400-e29b-41d4-a716-446655440000",
    );
    assert.equal(path, "tickets/2027/550e8400-e29b-41d4-a716-446655440000.jpg");
  });

  it("upload terkonfigurasi mengirim ke bucket privat dan mengembalikan path internal", async () => {
    const calls: { url: string; headers: Record<string, string> }[] = [];
    const url = await uploadReportPhoto(
      {
        name: "../../jahat.jpg",
        size: JPEG_BYTES.length,
        type: "image/jpeg",
        bytes: JPEG_BYTES,
      },
      {
        env: {
          SUPABASE_URL: "https://contoh.supabase.co/",
          SUPABASE_SERVICE_ROLE_KEY: "kunci-uji",
          SUPABASE_STORAGE_BUCKET: "umb-care-photos",
        },
        id: "550e8400-e29b-41d4-a716-446655440000",
        now: new Date("2027-01-02T00:00:00Z"),
        fetchImpl: async (requestUrl, init) => {
          calls.push({ url: requestUrl, headers: init.headers });
          return { ok: true, status: 200 };
        },
      },
    );
    // Bucket privat: yang disimpan hanya path object internal.
    assert.equal(
      url,
      "tickets/2027/550e8400-e29b-41d4-a716-446655440000.jpg",
    );
    assert.equal(calls.length, 1);
    assert.ok(!calls[0].url.includes("jahat"));
    assert.equal(calls[0].headers["Content-Type"], "image/jpeg");
  });
});
