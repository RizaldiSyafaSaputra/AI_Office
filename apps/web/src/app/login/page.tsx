'use client';

import { createOfficeBrowserClient } from '@office/database';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

export default function OwnerLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);

    try {
      const supabase = createOfficeBrowserClient();
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) {
        setErrorMsg(error.message);
        return;
      }

      router.push('/');
      router.refresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <form
        onSubmit={handleLogin}
        className="w-full max-w-md space-y-4 rounded-2xl border border-slate-800 bg-slate-900/90 p-6 shadow-xl"
      >
        <div>
          <h1 className="text-lg font-bold text-white">
            🔐 Owner Login — AI Pixel Office
          </h1>
          <p className="mt-1 text-xs text-slate-400">
            Masuk dengan akun Owner Supabase untuk mengaktifkan Web Command
            Console &amp; akses RLS.
          </p>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-300">
            Email Owner
          </label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="owner@email.com"
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-slate-100 focus:border-sky-500 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-300">
            Password
          </label>
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-slate-100 focus:border-sky-500 focus:outline-none"
          />
        </div>

        {errorMsg ? (
          <p className="rounded-lg bg-rose-950/60 px-3 py-2 text-xs text-rose-300">
            ⚠️ {errorMsg}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-xl bg-sky-600 py-2.5 text-sm font-semibold text-white transition hover:bg-sky-500 disabled:opacity-50"
        >
          {loading ? 'Memverifikasi...' : 'Masuk ke Kantor Virtual'}
        </button>
      </form>
    </main>
  );
}
