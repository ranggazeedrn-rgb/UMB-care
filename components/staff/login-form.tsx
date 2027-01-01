"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

export function LoginForm({ nextPath }: { nextPath: string | null }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const payload = (await response.json().catch(() => null)) as {
        error?: string;
        redirectTo?: string;
      } | null;
      if (!response.ok) {
        setError(payload?.error ?? "Login gagal. Coba lagi.");
        return;
      }
      const destination =
        nextPath && (nextPath === "/admin" || nextPath === "/teknisi")
          ? nextPath
          : (payload?.redirectTo ?? "/teknisi");
      router.push(destination);
      router.refresh();
    } catch {
      setError("Koneksi terputus. Periksa jaringan lalu coba lagi.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form
      onSubmit={submit}
      className="glass-panel mt-10 rounded-2xl p-6 sm:p-8"
    >
      <div>
        <label htmlFor="login-email" className="text-sm font-semibold">
          Email petugas
        </label>
        <input
          id="login-email"
          type="email"
          autoComplete="username"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="nama@umb.ac.id"
          className="mt-2 min-h-12 w-full rounded-xl border border-input bg-background px-3 text-base text-foreground placeholder:text-muted-foreground"
        />
      </div>
      <div className="mt-5">
        <label htmlFor="login-password" className="text-sm font-semibold">
          Password
        </label>
        <input
          id="login-password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          className="mt-2 min-h-12 w-full rounded-xl border border-input bg-background px-3 text-base text-foreground"
        />
      </div>
      {error ? (
        <p role="alert" className="mt-4 text-sm font-semibold text-destructive">
          {error}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={busy}
        className="mt-6 min-h-12 w-full rounded-xl bg-primary px-6 font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
      >
        {busy ? "Memeriksa..." : "Masuk"}
      </button>
      <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
        Hanya untuk teknisi dan admin. Pelapor tidak perlu login untuk membuat
        laporan atau mengecek tiket.
      </p>
    </form>
  );
}
