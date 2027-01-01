import type { TicketPriority, TriageStatus } from "@/types/domain";

/**
 * Lapisan triage anti-iseng UMB-Care (pondasi AI Triage).
 *
 * Baseline saat ini rule-based dan deterministik. Antarmukanya sengaja
 * kecil — input teks laporan, output label + alasan + saran prioritas —
 * agar nanti implementasinya bisa diganti/ditambah panggilan LLM tanpa
 * mengubah pemanggil (pembuatan tiket dan dashboard admin).
 *
 * Prinsip human-in-the-loop: triage TIDAK PERNAH menolak, menghapus,
 * atau mengubah status/prioritas tiket. Ia hanya memberi label
 * (VALID / PERLU_CEK / INDIKASI_TES), alasan singkat, dan saran
 * prioritas untuk ditinjau admin. Keputusan akhir tetap di tangan admin.
 */

export interface TriageInput {
  title: string;
  description: string;
  /** Laporan menyertakan foto bukti; foto menurunkan kecurigaan tes. */
  hasPhoto?: boolean;
}

export interface TriageResult {
  status: TriageStatus;
  /** Alasan singkat Bahasa Indonesia untuk ditampilkan ke admin. */
  reason: string;
  /** Saran prioritas (mis. kata darurat), atau null bila tidak ada saran. */
  suggestedPriority: TicketPriority | null;
  /** Kata kunci darurat yang terdeteksi, untuk transparansi ke admin. */
  emergencyKeywords: string[];
}

export interface TriageEngine {
  readonly name: string;
  evaluate(input: TriageInput): TriageResult;
}

/** Pola kata yang menandakan laporan percobaan/iseng. */
const TEST_PATTERNS: { pattern: RegExp; label: string }[] = [
  { pattern: /\btes+\b/i, label: "tes" },
  { pattern: /\btest(ing)?\b/i, label: "test" },
  { pattern: /coba[-\s]?coba/i, label: "coba-coba" },
  { pattern: /\bcoba\b/i, label: "coba" },
  { pattern: /\b(dummy|contoh laporan|hanya contoh|sekadar coba)\b/i, label: "contoh/dummy" },
  { pattern: /\b(asdf|qwerty|zxcv|lorem ipsum)\b/i, label: "teks asal ketik" },
];

/** Kata kunci keadaan darurat: saran prioritas tinggi, tetap ditinjau admin. */
const EMERGENCY_KEYWORDS = [
  "korslet",
  "korsleting",
  "asap",
  "terbakar",
  "kebakaran",
  "percikan api",
  "bau gosong",
  "bocor parah",
  "banjir",
  "plafon runtuh",
  "ambruk",
  "tersengat",
  "setrum",
  "gas bocor",
] as const;

function meaningfulWords(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-z0-9]+/i)
    .filter((word) => word.length >= 3);
}

/** Rasio kata unik; teks repetitif ("rusak rusak rusak") rasionya rendah. */
function uniqueWordRatio(words: string[]): number {
  if (words.length === 0) return 0;
  return new Set(words).size / words.length;
}

function hasRepeatedCharacters(text: string): boolean {
  return /(.)\1{7,}/.test(text.replace(/\s+/g, ""));
}

export const ruleBasedTriage: TriageEngine = {
  name: "rule-based-v1",
  evaluate(input: TriageInput): TriageResult {
    const title = input.title.trim();
    const description = input.description.trim();
    const combined = `${title} ${description}`;
    const lower = combined.toLowerCase();
    const words = meaningfulWords(combined);

    const emergencyKeywords = EMERGENCY_KEYWORDS.filter((keyword) =>
      lower.includes(keyword),
    );
    const suggestedPriority: TicketPriority | null =
      emergencyKeywords.length > 0 ? "TINGGI" : null;

    const testHits = TEST_PATTERNS.filter(({ pattern }) =>
      pattern.test(combined),
    ).map(({ label }) => label);

    const tooShort = description.length < 20 || words.length < 4;
    const repetitive =
      (words.length >= 6 && uniqueWordRatio(words) < 0.4) ||
      hasRepeatedCharacters(combined);

    // Kata darurat menang atas label tes: laporan korslet yang kebetulan
    // memuat kata "coba" tetap harus dilihat admin sebagai perlu cek
    // dengan saran prioritas tinggi, bukan dicap tes.
    if (emergencyKeywords.length > 0) {
      return {
        status: testHits.length > 0 || tooShort ? "PERLU_CEK" : "VALID",
        reason: `Kata darurat terdeteksi (${emergencyKeywords.join(", ")}); disarankan prioritas tinggi, mohon admin verifikasi.`,
        suggestedPriority,
        emergencyKeywords: [...emergencyKeywords],
      };
    }

    if (testHits.length > 0) {
      // Foto bukti + deskripsi cukup panjang menurunkan cap tes menjadi
      // perlu cek: bisa saja laporan sah yang menyebut kata "coba".
      const looksSubstantive = input.hasPhoto === true && description.length >= 60;
      return {
        status: looksSubstantive ? "PERLU_CEK" : "INDIKASI_TES",
        reason: looksSubstantive
          ? `Memuat pola percobaan (${testHits.join(", ")}) tetapi ada foto dan deskripsi rinci; mohon admin cek.`
          : `Memuat pola laporan percobaan (${testHits.join(", ")}).`,
        suggestedPriority,
        emergencyKeywords: [],
      };
    }

    if (repetitive) {
      return {
        status: "INDIKASI_TES",
        reason: "Teks sangat repetitif, menyerupai isian asal.",
        suggestedPriority,
        emergencyKeywords: [],
      };
    }

    if (tooShort) {
      return {
        status: "PERLU_CEK",
        reason: "Deskripsi sangat pendek; detail kerusakan belum jelas.",
        suggestedPriority,
        emergencyKeywords: [],
      };
    }

    return {
      status: "VALID",
      reason: "Tidak ada pola percobaan atau kejanggalan teks.",
      suggestedPriority,
      emergencyKeywords: [],
    };
  },
};

/** Titik masuk tunggal triage; ganti engine di sini bila LLM disambungkan. */
export function evaluateTriage(input: TriageInput): TriageResult {
  return ruleBasedTriage.evaluate(input);
}
