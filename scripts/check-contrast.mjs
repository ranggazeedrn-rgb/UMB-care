// Memeriksa rasio kontras pasangan token warna yang dipakai di app/globals.css.
// Jalankan: node scripts/check-contrast.mjs
// Nilai di bawah harus sama dengan token semantik di app/globals.css.

const THEMES = {
  dark: {
    background: "#09090B",
    foreground: "#F2F0EA",
    card: "#101013",
    "card-foreground": "#F2F0EA",
    muted: "#16161A",
    "muted-foreground": "#A6A6AE",
    primary: "#F2F0EA",
    "primary-foreground": "#0B0B0D",
    signal: "#FFB224",
    "signal-foreground": "#1C1400",
    destructive: "#FF7A70",
    border: "#26262C",
    ring: "#FFB224",
    "status-menunggu": "#FACC15",
    "status-menunggu-foreground": "#1C1400",
    "status-diproses": "#FFB224",
    "status-diproses-foreground": "#1C1400",
    "status-menunggu-sparepart": "#F97316",
    "status-menunggu-sparepart-foreground": "#1C0D00",
    "status-selesai": "#10B981",
    "status-selesai-foreground": "#04150D",
    "status-ditolak": "#FF7A70",
    "status-ditolak-foreground": "#2B0A08",
  },
  light: {
    background: "#F4F2EC",
    foreground: "#0E0E10",
    card: "#FBFAF7",
    "card-foreground": "#0E0E10",
    muted: "#ECE9E1",
    "muted-foreground": "#5F5F67",
    primary: "#101012",
    "primary-foreground": "#FBFAF7",
    signal: "#FFB224",
    "signal-foreground": "#1C1400",
    destructive: "#B42318",
    border: "#D9D5CB",
    ring: "#B45309",
    "status-menunggu": "#FACC15",
    "status-menunggu-foreground": "#1C1400",
    "status-diproses": "#FFB224",
    "status-diproses-foreground": "#1C1400",
    "status-menunggu-sparepart": "#F97316",
    "status-menunggu-sparepart-foreground": "#1C0D00",
    "status-selesai": "#10B981",
    "status-selesai-foreground": "#04150D",
    "status-ditolak": "#B42318",
    "status-ditolak-foreground": "#FBFAF7",
  },
};

// [teks, latar, minimum]. 4.5 untuk teks normal, 3.0 untuk batas komponen UI.
const PAIRS = [
  ["foreground", "background", 4.5],
  ["foreground", "card", 4.5],
  ["foreground", "muted", 4.5],
  ["card-foreground", "card", 4.5],
  ["muted-foreground", "background", 4.5],
  ["muted-foreground", "card", 4.5],
  ["muted-foreground", "muted", 4.5],
  ["primary-foreground", "primary", 4.5],
  ["signal-foreground", "signal", 4.5],
  ["destructive", "background", 4.5],
  ["destructive", "card", 4.5],
  // signal adalah token isi; keterbacaannya dicek lewat signal-foreground.
  ["ring", "background", 3],
  ["border", "background", 1.2],
  ["status-menunggu-foreground", "status-menunggu", 4.5],
  ["status-diproses-foreground", "status-diproses", 4.5],
  ["status-menunggu-sparepart-foreground", "status-menunggu-sparepart", 4.5],
  ["status-selesai-foreground", "status-selesai", 4.5],
  ["status-ditolak-foreground", "status-ditolak", 4.5],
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

for (const [themeName, tokens] of Object.entries(THEMES)) {
  console.log(`Tema ${themeName}`);
  for (const [text, surface, minimum] of PAIRS) {
    const ratio = contrast(tokens[text], tokens[surface]);
    const pass = ratio >= minimum;
    if (!pass) failed = true;
    console.log(
      `  ${pass ? "LULUS" : "GAGAL"}  ${text} di atas ${surface}: ${ratio.toFixed(2)} (min ${minimum})`,
    );
  }
}

if (failed) {
  console.error("Ada pasangan warna yang belum memenuhi ambang kontras.");
  process.exit(1);
}
console.log("Semua pasangan warna memenuhi ambang kontras.");
