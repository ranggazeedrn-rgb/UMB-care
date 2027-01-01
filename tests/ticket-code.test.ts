import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  currentTicketYear,
  formatTicketCode,
  isTicketCodeUniqueViolation,
  isValidTicketCode,
  nextTicketCode,
  normalizeTicketCode,
  parseTicketCode,
  withTicketCodeRetry,
} from "@/lib/ticket-code";

describe("formatTicketCode", () => {
  it("memformat tahun dan nomor urut dengan empat digit", () => {
    assert.equal(formatTicketCode(2027, 12), "UMBC-2027-0012");
    assert.equal(formatTicketCode(2027, 1), "UMBC-2027-0001");
    assert.equal(formatTicketCode(2027, 9999), "UMBC-2027-9999");
  });

  it("menolak nomor urut 0, negatif, pecahan, dan di atas 9999", () => {
    assert.throws(() => formatTicketCode(2027, 0), RangeError);
    assert.throws(() => formatTicketCode(2027, -3), RangeError);
    assert.throws(() => formatTicketCode(2027, 1.5), RangeError);
    assert.throws(() => formatTicketCode(2027, 10000), RangeError);
  });

  it("menolak tahun yang bukan empat digit", () => {
    assert.throws(() => formatTicketCode(27, 1), RangeError);
    assert.throws(() => formatTicketCode(20270, 1), RangeError);
  });
});

describe("parseTicketCode", () => {
  it("menerima kode baku dan mengembalikan bagiannya", () => {
    assert.deepEqual(parseTicketCode("UMBC-2027-0012"), {
      code: "UMBC-2027-0012",
      year: 2027,
      sequence: 12,
    });
  });

  it("menormalkan huruf kecil, spasi, dan nomor tanpa padding", () => {
    assert.equal(parseTicketCode("umbc-2027-12")?.code, "UMBC-2027-0012");
    assert.equal(parseTicketCode("UMB-C-2027-0012"), null);
    assert.equal(parseTicketCode(" umbc - 2027 - 0012 ")?.code, "UMBC-2027-0012");
  });

  it("menolak format salah dan nomor urut nol", () => {
    assert.equal(parseTicketCode("UMBC-2027-0000"), null);
    assert.equal(parseTicketCode("UMBC-27-0012"), null);
    assert.equal(parseTicketCode("UMBC-2027-12345"), null);
    assert.equal(parseTicketCode("TIKET-2027-0012"), null);
    assert.equal(parseTicketCode(""), null);
    assert.equal(parseTicketCode("UMBC-2027-00a2"), null);
  });
});

describe("normalizeTicketCode dan isValidTicketCode", () => {
  it("mengembalikan kode baku untuk input valid", () => {
    assert.equal(normalizeTicketCode(" umbc-2027-7 "), "UMBC-2027-0007");
  });

  it("mengembalikan string bersih untuk input tidak valid", () => {
    assert.equal(normalizeTicketCode("  abc 123 "), "ABC123");
  });

  it("memvalidasi hanya kode yang bisa diurai", () => {
    assert.equal(isValidTicketCode("UMBC-2027-0012"), true);
    assert.equal(isValidTicketCode("umbc-2027-12"), true);
    assert.equal(isValidTicketCode("UMBC-2027-0000"), false);
    assert.equal(isValidTicketCode("halo"), false);
  });
});

describe("nextTicketCode dan currentTicketYear", () => {
  it("mulai dari 0001 bila belum ada tiket pada tahun itu", () => {
    assert.equal(nextTicketCode(2027, null), "UMBC-2027-0001");
    assert.equal(nextTicketCode(2027, 0), "UMBC-2027-0001");
  });

  it("melanjutkan dari nomor terbesar yang sudah ada", () => {
    assert.equal(nextTicketCode(2027, 1), "UMBC-2027-0002");
    assert.equal(nextTicketCode(2027, 9998), "UMBC-2027-9999");
  });

  it("menolak bila kuota tahunan habis", () => {
    assert.throws(() => nextTicketCode(2027, 9999), RangeError);
  });

  it("memakai tahun Asia/Jakarta, bukan UTC", () => {
    // 2026-12-31 17:30 UTC sudah 2027-01-01 00:30 di Jakarta.
    assert.equal(currentTicketYear(new Date("2026-12-31T17:30:00Z")), 2027);
    assert.equal(currentTicketYear(new Date("2026-12-31T16:30:00Z")), 2026);
  });
});

describe("withTicketCodeRetry", () => {
  const uniqueViolation = () =>
    Object.assign(new Error("duplicate key"), {
      cause: {
        code: "23505",
        constraint: "tickets_ticket_code_key",
        message: 'duplicate key value violates unique constraint "tickets_ticket_code_key"',
      },
    });

  it("mengulang hanya saat kalah balapan ticket_code", async () => {
    let attempts = 0;
    const result = await withTicketCodeRetry(async () => {
      attempts += 1;
      if (attempts < 3) throw uniqueViolation();
      return "UMBC-2027-0003";
    });
    assert.equal(result, "UMBC-2027-0003");
    assert.equal(attempts, 3);
  });

  it("tidak mengulang error lain", async () => {
    let attempts = 0;
    await assert.rejects(
      withTicketCodeRetry(async () => {
        attempts += 1;
        throw new Error("koneksi putus");
      }),
      /koneksi putus/,
    );
    assert.equal(attempts, 1);
  });

  it("menyerah setelah maxAttempts", async () => {
    let attempts = 0;
    await assert.rejects(
      withTicketCodeRetry(async () => {
        attempts += 1;
        throw uniqueViolation();
      }, 2),
    );
    assert.equal(attempts, 2);
  });

  it("membedakan unique violation ticket_code dari kolom lain", () => {
    assert.equal(isTicketCodeUniqueViolation(uniqueViolation()), true);
    assert.equal(
      isTicketCodeUniqueViolation({ code: "23505", constraint: "users_email_key" }),
      false,
    );
    assert.equal(isTicketCodeUniqueViolation(new Error("biasa")), false);
    assert.equal(isTicketCodeUniqueViolation(null), false);
  });
});
