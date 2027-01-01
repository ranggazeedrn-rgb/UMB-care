import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  divisionSlugForName,
  parseDivisionSlug,
  parseReportPrefill,
  resolveDivisionPrefill,
} from "@/lib/report";
import { parseAdminTicketView } from "@/lib/admin-view";
import { assetQrLabel, filterQrLabels, roomQrLabel } from "@/lib/qr";

const CATEGORIES = [
  { id: "cat-it-1", divisionName: "IT & Lab Komputer" },
  { id: "cat-it-2", divisionName: "IT & Lab Komputer" },
  { id: "cat-net-1", divisionName: "Jaringan & Wi-Fi" },
  { id: "cat-sarpras-1", divisionName: "Sarana & Prasarana" },
  { id: "cat-bersih-1", divisionName: "Kebersihan & Sanitasi" },
];

describe("prefill divisi dari kartu landing", () => {
  it("memetakan keempat slug ke divisi dan kategori pertamanya", () => {
    assert.deepEqual(resolveDivisionPrefill(CATEGORIES, "it-lab"), {
      divisionName: "IT & Lab Komputer",
      categoryId: "cat-it-1",
    });
    assert.equal(
      resolveDivisionPrefill(CATEGORIES, "jaringan")?.categoryId,
      "cat-net-1",
    );
    assert.equal(
      resolveDivisionPrefill(CATEGORIES, "sarpras")?.categoryId,
      "cat-sarpras-1",
    );
    assert.equal(
      resolveDivisionPrefill(CATEGORIES, "kebersihan")?.categoryId,
      "cat-bersih-1",
    );
  });

  it("slug tidak dikenal diabaikan aman", () => {
    assert.equal(parseDivisionSlug("divisi-ngawur"), null);
    assert.equal(parseDivisionSlug(undefined), null);
    assert.equal(resolveDivisionPrefill(CATEGORIES, null), null);
    assert.equal(parseDivisionSlug(" IT-LAB "), "it-lab");
  });

  it("kombinasi dengan parameter ruangan/aset QR tetap bekerja", () => {
    assert.deepEqual(
      parseReportPrefill({ room: "LAB-208", divisi: "jaringan" }),
      { room: "LAB-208", asset: null, division: "jaringan" },
    );
    assert.deepEqual(
      parseReportPrefill({ asset: "LAB208-PC-14", divisi: "it-lab" }),
      { room: null, asset: "LAB208-PC-14", division: "it-lab" },
    );
  });

  it("slug dari nama divisi konsisten dua arah", () => {
    assert.equal(divisionSlugForName("IT & Lab Komputer"), "it-lab");
    assert.equal(divisionSlugForName("Divisi Lain"), null);
  });
});

function luminance(hex: string): number {
  const value = hex.replace("#", "");
  const channels = [0, 2, 4].map((index) =>
    parseInt(value.slice(index, index + 2), 16),
  );
  const [r, g, b] = channels.map((channel) => {
    const srgb = channel / 255;
    return srgb <= 0.03928 ? srgb / 12.92 : Math.pow((srgb + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(foreground: string, background: string): number {
  const [lighter, darker] = [luminance(foreground), luminance(background)].sort(
    (a, b) => b - a,
  );
  return (lighter + 0.05) / (darker + 0.05);
}

describe("kontras token teks (UX audit)", () => {
  it("heading-dim/foreground-secondary #A1A1AA lolos AA di atas #09090B", () => {
    assert.ok(contrast("#A1A1AA", "#09090B") >= 4.5);
  });

  it("token lama #52525B memang di bawah AA untuk teks", () => {
    assert.ok(contrast("#52525B", "#09090B") < 4.5);
  });

  it("teks utama dan muted lolos AA", () => {
    assert.ok(contrast("#FAFAFA", "#09090B") >= 4.5);
    assert.ok(contrast("#A1A1AA", "#0A0A0C") >= 4.5);
  });
});

describe("filter label QR", () => {
  const labels = [
    roomQrLabel("https://umb-care.vercel.app", {
      name: "Lab Komputer 208",
      code: "LAB-208",
      qrCodeSlug: "LAB-208",
      floor: 2,
    }),
    roomQrLabel("https://umb-care.vercel.app", {
      name: "Lobi Utama",
      code: "LOBI",
      qrCodeSlug: "LOBI",
      floor: 1,
    }),
    assetQrLabel("https://umb-care.vercel.app", {
      name: "PC Praktikum 14",
      assetCode: "LAB208-PC-14",
      qrCodeSlug: "LAB208-PC-14",
      roomName: "Lab Komputer 208",
      roomCode: "LAB-208",
      roomFloor: 2,
    }),
  ];

  it("filter lantai dan ruangan", () => {
    assert.equal(
      filterQrLabels(labels, { floor: 2, roomCode: "", query: "" }).length,
      2,
    );
    assert.equal(
      filterQrLabels(labels, { floor: null, roomCode: "LOBI", query: "" })
        .length,
      1,
    );
    assert.equal(
      filterQrLabels(labels, { floor: 1, roomCode: "LAB-208", query: "" })
        .length,
      0,
    );
  });

  it("pencarian kode/nama tidak peka huruf", () => {
    const found = filterQrLabels(labels, {
      floor: null,
      roomCode: "",
      query: "lab208-pc-14",
    });
    assert.equal(found.length, 1);
    assert.equal(found[0].slug, "LAB208-PC-14");
    assert.equal(
      filterQrLabels(labels, { floor: null, roomCode: "", query: "lobi" })
        .length,
      1,
    );
  });
});


describe("toggle tampilan tiket admin", () => {
  it("hanya menerima kartu/tabel, sisanya jatuh ke kartu", () => {
    assert.equal(parseAdminTicketView("tabel"), "tabel");
    assert.equal(parseAdminTicketView("kartu"), "kartu");
    assert.equal(parseAdminTicketView(null), "kartu");
    assert.equal(parseAdminTicketView("acak"), "kartu");
  });
});
