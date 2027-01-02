import assert from "node:assert/strict";
import { describe, it, mock } from "node:test";
import { cameraScanMode } from "@/lib/camera-support";
import { classifyDbValue, loadDbValue } from "@/lib/db-result";
import { qrLoadState, qrPrintEnabled } from "@/lib/qr";

describe("L2 klasifikasi hasil database", () => {
  it("data ada -> ok, baris tidak ada -> not-found", () => {
    assert.deepEqual(classifyDbValue({ code: "UMBC-2027-0001" }), {
      state: "ok",
      value: { code: "UMBC-2027-0001" },
    });
    assert.deepEqual(classifyDbValue(null), { state: "not-found" });
    assert.deepEqual(classifyDbValue(undefined), { state: "not-found" });
  });

  it("koleksi kosong adalah data sah (ok), bukan kegagalan", () => {
    assert.deepEqual(classifyDbValue([]), { state: "ok", value: [] });
    assert.equal(classifyDbValue({ rooms: [], assets: [] }).state, "ok");
  });

  it("query gagal -> unavailable dan error hanya masuk log server", async () => {
    const log = mock.method(console, "error", () => {});
    const result = await loadDbValue("uji", async () => {
      throw new Error("koneksi putus");
    });
    assert.deepEqual(result, { state: "unavailable" });
    assert.equal(log.mock.callCount(), 1);
    log.mock.restore();
  });

  it("query berhasil null -> not-found, bukan unavailable", async () => {
    assert.deepEqual(await loadDbValue("uji", async () => null), {
      state: "not-found",
    });
  });
});

describe("L3 keadaan muat label QR", () => {
  it("DB gagal -> error, cetak nonaktif, bukan contoh", () => {
    const state = qrLoadState({
      databaseConfigured: true,
      loadFailed: true,
      roomCount: 0,
      assetCount: 0,
    });
    assert.equal(state, "error");
    assert.equal(qrPrintEnabled(state), false);
  });

  it("query berhasil tapi kosong -> empty, cetak nonaktif", () => {
    const state = qrLoadState({
      databaseConfigured: true,
      loadFailed: false,
      roomCount: 0,
      assetCount: 0,
    });
    assert.equal(state, "empty");
    assert.equal(qrPrintEnabled(state), false);
  });

  it("database belum terhubung -> example, cetak nonaktif", () => {
    const state = qrLoadState({
      databaseConfigured: false,
      loadFailed: false,
      roomCount: 0,
      assetCount: 0,
    });
    assert.equal(state, "example");
    assert.equal(qrPrintEnabled(state), false);
  });

  it("data asli termuat -> ready, cetak aktif", () => {
    const state = qrLoadState({
      databaseConfigured: true,
      loadFailed: false,
      roomCount: 10,
      assetCount: 40,
    });
    assert.equal(state, "ready");
    assert.equal(qrPrintEnabled(state), true);
  });
});

describe("L6 dukungan kamera Scan QR PC", () => {
  const base = {
    hasGetUserMedia: true,
    isSecureContext: true,
    maxTouchPoints: 0,
    pointerCoarse: false,
  };

  it("mobile/sentuh berkamera -> scan sebagai aksi utama", () => {
    assert.equal(cameraScanMode({ ...base, pointerCoarse: true }), "scan-primary");
    assert.equal(cameraScanMode({ ...base, maxTouchPoints: 5 }), "scan-primary");
  });

  it("desktop berkamera tetap bisa scan (aksi sekunder)", () => {
    assert.equal(cameraScanMode(base), "scan-available");
  });

  it("tanpa getUserMedia -> manual saja, tanpa error kamera", () => {
    assert.equal(
      cameraScanMode({ ...base, hasGetUserMedia: false, pointerCoarse: true }),
      "manual-only",
    );
  });

  it("konteks tidak aman -> manual saja", () => {
    assert.equal(cameraScanMode({ ...base, isSecureContext: false }), "manual-only");
  });
});
