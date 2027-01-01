// Memeriksa rasio kontras pasangan token warna yang dipakai di app/globals.css.
// Jalankan: node scripts/check-contrast.mjs
// Nilai di bawah harus sama dengan token semantik di app/globals.css.
// Branch design/umb-emerald dark-only (DESIGN.md); token rgba diwakili
// nilai efektifnya di atas kanvas #09090B.

const TOKENS = {
  background: "#09090B",
  foreground: "#FAFAFA",
  card: "#0A0A0C",
  "card-foreground": "#FAFAFA",
  // rgb(255 255 255 / 0.04) di atas #09090B
  muted: "#141416",
  "muted-foreground": "#A1A1AA",
  "foreground-secondary": "#A1A1AA",
  "heading-dim": "#A1A1AA",
  primary: "#FAFAFA",
  "primary-foreground": "#09090B",
  destructive: "#FF7A70",
  // rgb(255 255 255 / 0.10) di atas #09090B
  border: "#222224",
  ring: "#10B981",
  "umb-emerald": "#10B981",
  // Teks soft pill status/prioritas, dicek di atas kanvas (latar pill
  // transparan 12-14% hanya sedikit lebih terang dari kanvas).
  "status-menunggu-foreground": "#D4D4D8",
  "status-diproses-foreground": "#FDBA74",
  "status-menunggu-sparepart-foreground": "#FDE68A",
  "status-selesai-foreground": "#6EE7B7",
  "status-ditolak-foreground": "#FCA5A5",
  // Dot status/prioritas: penanda grafis, ambang komponen UI 3.0.
  "status-menunggu": "#A1A1AA",
  "status-diproses": "#F97316",
  "status-menunggu-sparepart": "#FACC15",
  "status-selesai": "#10B981",
  "status-ditolak": "#FF7A70",
};

// [teks, latar, minimum]. 4.5 untuk teks normal, 3.0 untuk batas komponen UI.
// heading-dim kini #A1A1AA (UX audit): frasa sekunder two-tone tetap
// terbaca dan wajib lolos AA seperti teks penting lain.
const PAIRS = [
  ["foreground", "background", 4.5],
  ["foreground", "card", 4.5],
  ["foreground", "muted", 4.5],
  ["card-foreground", "card", 4.5],
  ["muted-foreground", "background", 4.5],
  ["muted-foreground", "card", 4.5],
  ["muted-foreground", "muted", 4.5],
  ["foreground-secondary", "background", 4.5],
  ["heading-dim", "background", 4.5],
  ["heading-dim", "card", 4.5],
  ["primary-foreground", "primary", 4.5],
  ["destructive", "background", 4.5],
  ["destructive", "card", 4.5],
  ["ring", "background", 3],
  ["umb-emerald", "background", 3],
  ["border", "background", 1.2],
  ["status-menunggu-foreground", "background", 4.5],
  ["status-diproses-foreground", "background", 4.5],
  ["status-menunggu-sparepart-foreground", "background", 4.5],
  ["status-selesai-foreground", "background", 4.5],
  ["status-ditolak-foreground", "background", 4.5],
  ["status-menunggu", "background", 3],
  ["status-diproses", "background", 3],
  ["status-menunggu-sparepart", "background", 3],
  ["status-selesai", "background", 3],
  ["status-ditolak", "background", 3],
];

function luminance(hex) {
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

function contrast(foreground, background) {
  const [lighter, darker] = [luminance(foreground), luminance(background)].sort(
    (a, b) => b - a,
  );
  return (lighter + 0.05) / (darker + 0.05);
}

let failed = false;

console.log("Tema gelap (dark-only)");
for (const [text, surface, minimum] of PAIRS) {
  const ratio = contrast(TOKENS[text], TOKENS[surface]);
  const pass = ratio >= minimum;
  if (!pass) failed = true;
  console.log(
    `  ${pass ? "LULUS" : "GAGAL"}  ${text} di atas ${surface}: ${ratio.toFixed(2)} (min ${minimum})`,
  );
}

if (failed) {
  console.error("Ada pasangan warna yang belum memenuhi ambang kontras.");
  process.exit(1);
}
console.log("Semua pasangan warna memenuhi ambang kontras.");
