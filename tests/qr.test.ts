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
    assert.equal(buildReportPath({ assetSlug: "LAB1-PC14" }), "/lapor?asset=LAB1-PC14");
  });

  it("membangun path laporan dari slug ruangan", () => {
    assert.equal(buildReportPath({ roomSlug: "LAB1" }), "/lapor?room=LAB1");
    assert.equal(
      buildReportPath({ roomSlug: "LAB1", assetSlug: "LAB1-PC14" }),
      "/lapor?room=LAB1&asset=LAB1-PC14",
    );
  });

  it("membuang slug tidak valid", () => {
    assert.equal(buildReportPath({ assetSlug: "../jahat" }), "/lapor");
    assert.equal(buildReportPath({}), "/lapor");
  });

  it("membangun URL absolut dan menolak origin berbahaya", () => {
    assert.equal(
      buildReportUrl("https://umb-care.example.ac.id/", { assetSlug: "LAB1-PC14" }),
      "https://umb-care.example.ac.id/lapor?asset=LAB1-PC14",
    );
    assert.throws(() => buildReportUrl("javascript:alert(1)", {}), RangeError);
    assert.throws(() => buildReportUrl("bukan-url", {}), RangeError);
  });

  it("label aset memakai kode aset sebagai judul dan slug untuk ketik manual", () => {
    const label = assetQrLabel("https://umb-care.example.ac.id", {
      name: "PC Praktikum 14",
      assetCode: "LAB1-PC-14",
      qrCodeSlug: "LAB1-PC14",
      roomName: "Lab Komputer 1",
    });
    assert.equal(label.title, "LAB1-PC-14");
    assert.equal(label.slug, "LAB1-PC14");
    assert.equal(label.url, "https://umb-care.example.ac.id/lapor?asset=LAB1-PC14");
    assert.match(label.subtitle, /Lab Komputer 1/);
  });

  it("label ruangan mengarah ke prefill ruangan", () => {
    const label = roomQrLabel("https://umb-care.example.ac.id", {
      name: "Lab Komputer 1",
      code: "LAB-KOM-1",
      qrCodeSlug: "LAB1",
      buildingName: "Gedung A",
    });
    assert.equal(label.url, "https://umb-care.example.ac.id/lapor?room=LAB1");
    assert.match(label.subtitle, /Gedung A/);
  });
});
