import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  assetQrLabel,
  buildReportPath,
  buildReportUrl,
  roomQrLabel,
} from "@/lib/qr";

describe("helper URL QR", () => {
  it("membangun path laporan dari slug aset PC lab", () => {
    assert.equal(buildReportPath({ assetSlug: "LAB208-PC-14" }), "/lapor?asset=LAB208-PC-14");
  });

  it("membangun path laporan dari slug ruangan", () => {
    assert.equal(buildReportPath({ roomSlug: "LAB-208" }), "/lapor?room=LAB-208");
    assert.equal(
      buildReportPath({ roomSlug: "LAB-208", assetSlug: "LAB208-PC-14" }),
      "/lapor?room=LAB-208&asset=LAB208-PC-14",
    );
  });

  it("membuang slug tidak valid", () => {
    assert.equal(buildReportPath({ assetSlug: "../jahat" }), "/lapor");
    assert.equal(buildReportPath({}), "/lapor");
  });

  it("membangun URL absolut dan menolak origin berbahaya", () => {
    assert.equal(
      buildReportUrl("https://umb-care.example.ac.id/", { assetSlug: "LAB208-PC-14" }),
      "https://umb-care.example.ac.id/lapor?asset=LAB208-PC-14",
    );
    assert.throws(() => buildReportUrl("javascript:alert(1)", {}), RangeError);
    assert.throws(() => buildReportUrl("bukan-url", {}), RangeError);
  });

  it("label aset memakai kode aset sebagai judul dan slug untuk ketik manual", () => {
    const label = assetQrLabel("https://umb-care.example.ac.id", {
      name: "PC Praktikum 14",
      assetCode: "LAB208-PC-14",
      qrCodeSlug: "LAB208-PC-14",
      roomName: "Lab Komputer 208",
      roomFloor: 2,
    });
    assert.equal(label.title, "LAB208-PC-14");
    assert.equal(label.slug, "LAB208-PC-14");
    assert.equal(label.url, "https://umb-care.example.ac.id/lapor?asset=LAB208-PC-14");
    assert.match(label.subtitle, /Lab Komputer 208/);
    assert.match(label.subtitle, /Lantai 2/);
  });

  it("label ruangan mengarah ke prefill ruangan", () => {
    const label = roomQrLabel("https://umb-care.example.ac.id", {
      name: "Lab Komputer 208",
      code: "LAB-208",
      qrCodeSlug: "LAB-208",
      floor: 2,
      buildingName: "Gedung Utama Universitas Mayasari Bakti",
    });
    assert.equal(label.url, "https://umb-care.example.ac.id/lapor?room=LAB-208");
    assert.match(label.subtitle, /Lantai 2/);
    assert.match(label.subtitle, /Gedung Utama/);
  });
});
