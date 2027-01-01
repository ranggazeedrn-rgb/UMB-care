import Link from "next/link";
import {
  ArrowRight,
  ChevronDown,
  ClipboardCheck,
  PenLine,
  QrCode,
  Route,
} from "lucide-react";
import { CheckTicketForm } from "@/components/check-ticket-form";
import { SiteFooter, SiteHeader } from "@/components/site-header";
import { PriorityBadge, StatusBadge } from "@/components/ticket-badges";
import { ROUTES } from "@/config/navigation";
import { SERVICE_DIVISIONS } from "@/config/services";

const STEPS = [
  {
    icon: QrCode,
    title: "Pindai QR atau pilih lokasi",
    body: "Stiker QR di ruangan dan meja PC mengisi gedung, ruangan, dan nomor aset secara otomatis. Tanpa QR, lokasi bisa dipilih manual.",
  },
  {
    icon: PenLine,
    title: "Tulis laporan",
    body: "Pilih kategori, jelaskan kerusakannya, lalu lampirkan foto bukti bila ada. Nama dan kontak kampus cukup, tanpa login.",
  },
  {
    icon: Route,
    title: "Diarahkan ke divisi",
    body: "Kategori menentukan divisi penanggung jawab secara otomatis, dan kamu langsung menerima kode tiket untuk melacaknya.",
  },
  {
    icon: ClipboardCheck,
    title: "Pantau sampai selesai",
    body: "Teknisi memperbarui status dan catatan perbaikan. Setelah selesai, kamu bisa memberi penilaian dan ulasan.",
  },
] as const;

const FAQ = [
  {
    question: "Apakah harus login untuk melapor?",
    answer:
      "Tidak. Mode lapor cepat cukup memakai nama dan kontak yang bisa dihubungi, misalnya email kampus atau nomor WhatsApp. Setelah laporan terkirim kamu menerima kode tiket untuk melacak progresnya.",
  },
  {
    question: "Bagaimana cara melaporkan PC lab yang rusak?",
    answer:
      "Pindai stiker QR di meja PC tersebut. Form laporan akan terisi gedung, ruangan, dan nomor PC secara otomatis. Bila stiker rusak, buka halaman buat laporan dan pilih asetnya secara manual, contohnya LAB1-PC-14.",
  },
  {
    question: "Siapa yang menangani laporan saya?",
    answer:
      "Kategori yang kamu pilih menentukan divisinya: IT & Lab Komputer, Jaringan & Wi-Fi, Sarana & Prasarana, atau Kebersihan & Sanitasi. Divisi tujuan ditampilkan di form sebelum laporan dikirim.",
  },
  {
    question: "Bagaimana cara memeriksa status laporan?",
    answer:
      "Masukkan kode tiket, contohnya UMBC-2027-0012, pada bagian cek tiket di halaman ini. Kamu bisa melihat detail laporan dan riwayat perubahan status tanpa login.",
  },
  {
    question: "Apa arti status menunggu sparepart?",
    answer:
      "Perbaikan sedang tertunda karena teknisi menunggu komponen atau alat pengganti. Catatan teknisi di riwayat status menjelaskan alasannya, dan tiket tetap tercatat sampai selesai.",
  },
  {
    question: "Bisakah memberi penilaian setelah perbaikan?",
    answer:
      "Bisa. Setelah status tiket selesai, tab umpan balik pada halaman cek tiket membuka penilaian bintang 1 sampai 5 beserta ulasan singkat.",
  },
] as const;

const BRACKET_TAGS = ["[ IT & LAB ]", "[ JARINGAN ]", "[ SARPRAS ]", "[ KEBERSIHAN ]"] as const;

function SectionHeading({
  label,
  core,
  dim,
  body,
}: {
  label: string;
  core: string;
  dim: string;
  body: string;
}) {
  return (
    <div className="grid gap-4 lg:grid-cols-[11rem_minmax(0,1fr)] lg:gap-10">
      <p className="micro-label pt-2 text-muted-foreground">{label}</p>
      <div className="max-w-2xl">
        <h2 className="text-2xl font-semibold leading-tight tracking-[-0.025em] sm:text-[2rem]">
          <span className="text-foreground">{core}</span>{" "}
          <span className="text-heading-dim">{dim}</span>
        </h2>
        <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">{body}</p>
      </div>
    </div>
  );
}

export default function Home() {
  return (
    <>
      <SiteHeader />
      <main className="flex-1">
        <section className="hero-glow relative overflow-hidden border-b border-white/[0.08]">
          <div className="mx-auto grid w-full max-w-6xl gap-12 px-4 pb-16 pt-14 sm:px-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:items-end lg:gap-14 lg:px-8 lg:pb-20 lg:pt-20">
            <div>
              <p className="micro-label flex items-center gap-2 text-muted-foreground">
                <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-umb-emerald" />
                Universitas Mayasari Bakti
              </p>
              <h1 className="mt-5 text-4xl font-semibold leading-[1.02] tracking-[-0.035em] md:text-6xl">
                Fasilitas rusak,
                <br />
                lapor di sini.{" "}
                <span className="text-heading-dim">Kami catat sampai selesai.</span>
              </h1>
              <ul aria-label="Kategori layanan" className="mt-7 flex flex-wrap gap-x-6 gap-y-2">
                {BRACKET_TAGS.map((tag) => (
                  <li key={tag}>
                    <Link
                      href="/#kategori"
                      className="micro-label flex min-h-11 items-center text-muted-foreground transition-colors hover:text-foreground"
                    >
                      {tag}
                    </Link>
                  </li>
                ))}
              </ul>
              <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-muted-foreground">
                UMB-Care mencatat kerusakan PC lab, jaringan, sarana prasarana,
                dan kebersihan kampus dalam satu antrean yang jelas penanggung
                jawabnya, bukan tercecer di grup chat. Tanpa login: pindai QR
                di ruangan atau PC, atau isi form secara manual.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Link
                  href={ROUTES.report}
                  className="flex min-h-12 items-center justify-center rounded-sm bg-primary px-6 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
                >
                  Buat laporan
                </Link>
                <Link
                  href="/#cek-tiket"
                  className="flex min-h-12 items-center justify-center gap-2 rounded-sm border border-white/20 bg-white/[0.03] px-6 text-sm font-medium text-foreground transition-colors hover:bg-white/[0.06]"
                >
                  Cek status tiket
                  <ArrowRight aria-hidden className="h-4 w-4" />
                </Link>
              </div>
            </div>

            <div className="glass-panel rounded-md p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="micro-label text-muted-foreground">[ Contoh tiket ]</p>
                <StatusBadge status="DIPROSES" />
              </div>
              <p className="ticket-code mt-6 text-3xl font-semibold tracking-tight sm:text-4xl">
                UMBC-2027-0012
              </p>
              <dl className="mt-6 space-y-3 border-t border-white/[0.08] pt-5 text-sm">
                <div className="flex flex-wrap justify-between gap-2">
                  <dt className="text-muted-foreground">Lokasi</dt>
                  <dd className="font-medium">Lab Komputer 1, Gedung A</dd>
                </div>
                <div className="flex flex-wrap justify-between gap-2">
                  <dt className="text-muted-foreground">Aset</dt>
                  <dd className="ticket-code font-medium">LAB1-PC-14</dd>
                </div>
                <div className="flex flex-wrap justify-between gap-2">
                  <dt className="text-muted-foreground">Kategori</dt>
                  <dd className="font-medium">Hardware PC / Monitor</dd>
                </div>
                <div className="flex flex-wrap justify-between gap-2">
                  <dt className="text-muted-foreground">Divisi</dt>
                  <dd className="font-medium">IT &amp; Lab Komputer</dd>
                </div>
              </dl>
              <div className="mt-5 flex flex-wrap items-center gap-2">
                <PriorityBadge priority="TINGGI" />
                <span className="text-sm text-muted-foreground">
                  Contoh tampilan, bukan data nyata.
                </span>
              </div>
            </div>
          </div>
        </section>

        <section id="kategori" className="scroll-mt-20 border-b border-white/[0.08]">
          <div className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
            <SectionHeading
              label="[ Kategori ]"
              core="Kategori layanan"
              dim="dengan penanggung jawab yang jelas."
              body="Setiap kategori terhubung ke satu divisi penanggung jawab. Saat kamu memilih kategori di form, laporan otomatis diarahkan ke divisi tersebut dengan prioritas awalnya."
            />
            <div className="mt-10 lg:ml-[13.5rem]">
              {SERVICE_DIVISIONS.map((division) => (
                <div
                  key={division.name}
                  className="grid gap-4 border-t border-white/[0.08] py-7 last:border-b lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] lg:gap-12"
                >
                  <div>
                    <h3 className="text-xl font-semibold tracking-[-0.025em]">
                      {division.name}
                    </h3>
                    <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
                      {division.description}
                    </p>
                  </div>
                  <ul>
                    {division.categories.map((category) => (
                      <li
                        key={category.name}
                        className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] py-3 last:border-b-0"
                      >
                        <span className="text-[15px] font-medium">{category.name}</span>
                        <PriorityBadge priority={category.defaultPriority} />
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="alur-lapor" className="scroll-mt-20 border-b border-white/[0.08]">
          <div className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
            <SectionHeading
              label="[ Alur lapor ]"
              core="Empat langkah"
              dim="dari kerusakan ditemukan sampai bisa dinilai."
              body="Dari menemukan kerusakan sampai perbaikan selesai dan bisa dinilai, semuanya tercatat dalam satu tiket."
            />
            <ol className="mt-10 grid lg:ml-[13.5rem] lg:grid-cols-4">
              {STEPS.map((step, index) => (
                <li
                  key={step.title}
                  className="relative border-l border-white/[0.08] pb-8 pl-6 last:pb-0 lg:border-l-0 lg:border-t lg:pb-0 lg:pl-0 lg:pr-6 lg:pt-6"
                >
                  <span
                    aria-hidden
                    className="ticket-code absolute -left-px top-0 -translate-x-1/2 bg-background py-1 pr-2 text-sm font-medium text-muted-foreground lg:left-0 lg:-translate-y-1/2 lg:translate-x-0 lg:pr-3"
                  >
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <step.icon aria-hidden className="h-6 w-6 text-umb-emerald" />
                  <h3 className="mt-3 text-lg font-semibold tracking-[-0.025em]">
                    {step.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    {step.body}
                  </p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="cek-tiket" className="scroll-mt-20 border-b border-white/[0.08]">
          <div className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
            <SectionHeading
              label="[ Cek tiket ]"
              core="Cek status tiket"
              dim="tanpa login, cukup kode tiketmu."
              body="Masukkan kode tiket yang kamu terima setelah melapor. Halaman detail menampilkan lokasi, divisi penanggung jawab, dan riwayat perubahan statusnya."
            />
            <div className="glass-panel mt-10 rounded-md p-5 sm:p-6 lg:ml-[13.5rem] lg:max-w-xl">
              <CheckTicketForm />
            </div>
          </div>
        </section>

        <section id="faq" className="scroll-mt-20">
          <div className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
            <SectionHeading
              label="[ FAQ ]"
              core="Pertanyaan umum"
              dim="seputar pelaporan fasilitas kampus."
              body="Hal yang paling sering ditanyakan seputar pelaporan fasilitas kampus."
            />
            <div className="mt-10 max-w-3xl lg:ml-[13.5rem]">
              {FAQ.map((item) => (
                <details key={item.question} className="group border-t border-white/[0.08] last:border-b">
                  <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-3 text-[15px] font-medium marker:hidden [&::-webkit-details-marker]:hidden">
                    {item.question}
                    <ChevronDown
                      aria-hidden
                      className="h-5 w-5 shrink-0 transition-transform duration-200 group-open:rotate-180"
                    />
                  </summary>
                  <p className="max-w-2xl pb-5 text-[15px] leading-relaxed text-muted-foreground">
                    {item.answer}
                  </p>
                </details>
              ))}
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
