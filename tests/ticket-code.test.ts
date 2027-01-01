import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  formatTicketCode,
  isValidTicketCode,
  normalizeTicketCode,
  parseTicketCode,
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
