/**
 * Deteksi dukungan kamera untuk tombol "Scan QR PC" (temuan audit L6).
 *
 * Syarat utama adalah API kamera (`navigator.mediaDevices.getUserMedia`
 * di konteks aman). Perangkat sentuh/mobile yang mendukung kamera
 * mendapat tombol scan sebagai aksi utama; desktop berkamera tetap bisa
 * memindai (tombol sekunder); perangkat tanpa dukungan langsung
 * diarahkan ke grid pilih nomor PC manual tanpa error kamera.
 */

export type CameraScanMode = "scan-primary" | "scan-available" | "manual-only";

export interface CameraEnvironment {
  hasGetUserMedia: boolean;
  isSecureContext: boolean;
  maxTouchPoints: number;
  pointerCoarse: boolean;
}

export function cameraScanMode(env: CameraEnvironment): CameraScanMode {
  if (!env.hasGetUserMedia || !env.isSecureContext) return "manual-only";
  return env.pointerCoarse || env.maxTouchPoints > 0
    ? "scan-primary"
    : "scan-available";
}

/** Membaca lingkungan kamera browser saat ini (client-side saja). */
export function detectCameraScanMode(): CameraScanMode {
  return cameraScanMode({
    hasGetUserMedia: typeof navigator.mediaDevices?.getUserMedia === "function",
    isSecureContext: window.isSecureContext,
    maxTouchPoints: navigator.maxTouchPoints ?? 0,
    pointerCoarse: window.matchMedia?.("(pointer: coarse)").matches ?? false,
  });
}
