import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { DEFAULT_HASH, HASH_SECTIONS } from "@/config/navigation";
import {
  cleanHashUrl,
  hashHref,
  normalizePathname,
  isHashId,
  normalizeHash,
  resolveHash,
} from "@/lib/hash-routing";

describe("normalizeHash", () => {
  it("membuang tanda pagar dan spasi, lalu mengecilkan huruf", () => {
    assert.equal(normalizeHash("#FAQ"), "faq");
    assert.equal(normalizeHash("  #Menunggu-Sparepart  "), "menunggu-sparepart");
    assert.equal(normalizeHash("kategori"), "kategori");
  });

  it("mengembalikan string kosong untuk hash kosong atau hanya pagar", () => {
    assert.equal(normalizeHash(""), "");
    assert.equal(normalizeHash("#"), "");
    assert.equal(normalizeHash("   "), "");
  });

  it("mendekode percent-encoding yang valid", () => {
    assert.equal(normalizeHash("#alur%2Dlapor"), "alur-lapor");
  });

  it("tidak melempar error untuk percent-encoding rusak", () => {
    assert.equal(normalizeHash("#%E0%A4%A"), "");
  });
});

describe("resolveHash", () => {
  it("mengembalikan hash yang dikenal pada scope-nya", () => {
    assert.equal(resolveHash("technician", "#selesai", "menunggu"), "selesai");
    assert.equal(resolveHash("admin", "#qr-generator", "ringkasan"), "qr-generator");
  });

  it("jatuh ke fallback untuk hash asing atau rusak", () => {
    assert.equal(resolveHash("technician", "#tidak-ada", "menunggu"), "menunggu");
    // normalizeHash mengecilkan huruf, jadi hash huruf besar tetap dikenal.
    assert.equal(resolveHash("technician", "#MENUNGGU", "diproses"), "menunggu");
    assert.equal(resolveHash("technician", "#%E0%A4%A", "menunggu"), "menunggu");
    assert.equal(resolveHash("technician", "", "menunggu"), "menunggu");
    assert.equal(resolveHash("technician", "#", "menunggu"), "menunggu");
  });

  it("menolak hash milik scope lain", () => {
    assert.equal(resolveHash("admin", "#selesai", "ringkasan"), "ringkasan");
    assert.equal(resolveHash("landing", "#detail", "kategori"), "kategori");
  });

  it("menerima semua hash yang terdaftar di tiap scope", () => {
    const scopes = Object.keys(HASH_SECTIONS) as (keyof typeof HASH_SECTIONS)[];
    for (const scope of scopes) {
      for (const section of HASH_SECTIONS[scope]) {
        assert.equal(resolveHash(scope, `#${section.id}`, DEFAULT_HASH[scope]), section.id);
      }
    }
  });
});

describe("isHashId", () => {
  it("membedakan id yang terdaftar dan tidak", () => {
    assert.equal(isHashId("landing", "faq"), true);
    assert.equal(isHashId("landing", "detail"), false);
    assert.equal(isHashId("ticketDetail", "feedback"), true);
  });
});

describe("hashHref", () => {
  it("menggabungkan pathname dan hash dengan satu pagar", () => {
    assert.equal(hashHref("/", "faq"), "/#faq");
    assert.equal(hashHref("/teknisi", "#selesai"), "/teknisi#selesai");
    assert.equal(hashHref("/admin", ""), "/admin");
    assert.equal(hashHref("cek-tiket/UMBC-2027-0001", "timeline"), "/cek-tiket/UMBC-2027-0001#timeline");
  });
});

describe("normalizePathname", () => {
  it("meringkas slash berulang dan membuang trailing slash", () => {
    assert.equal(normalizePathname("/admin/////"), "/admin");
    assert.equal(normalizePathname("/admin/"), "/admin");
    assert.equal(normalizePathname("//teknisi//"), "/teknisi");
    assert.equal(normalizePathname("/"), "/");
    assert.equal(normalizePathname("admin"), "/admin");
  });
});

describe("cleanHashUrl (regresi bug /admin/////)", () => {
  it("menghasilkan URL tab yang bersih dari pathname rusak", () => {
    assert.equal(cleanHashUrl("/admin/////", "", "tiket"), "/admin#tiket");
    assert.equal(cleanHashUrl("/admin/", "", "#ringkasan"), "/admin#ringkasan");
    assert.equal(cleanHashUrl("/admin", "", "qr-generator"), "/admin#qr-generator");
    assert.equal(cleanHashUrl("/teknisi//", "", "selesai"), "/teknisi#selesai");
    assert.equal(cleanHashUrl("/", "", "faq"), "/#faq");
  });

  it("mempertahankan query string", () => {
    assert.equal(
      cleanHashUrl("/admin///", "?dari=qr", "tiket"),
      "/admin?dari=qr#tiket",
    );
  });

  it("hashHref pathname kosong tidak menyisipkan slash", () => {
    assert.equal(hashHref("", "tiket"), "#tiket");
    assert.equal(hashHref("/admin/////", "tiket"), "/admin#tiket");
  });
});
