# 🕹️ AI Pixel Office — Multi-Agent Virtual Software House

Monorepo TypeScript untuk kantor virtual 2D Pixel Art tempat 4 Karyawan AI (**Aria** Manager, **Rian** Researcher & Docs, **Fira** UI/Frontend, **Bima** Backend/System) mengeksekusi tugas koding secara aman di PC lokal Anda, dikendalikan dari **Web Command Console** maupun **Telegram Bot**.

---

## Struktur Reusable Monorepo

- `packages/contracts` (`@office/contracts`) — Skema Zod, tipe domain, profil karyawan AI, & kontrak event Realtime.
- `packages/database` (`@office/database`) — Supabase Client factories, Data Access Repositories, Realtime helpers, & migrasi SQL.
- `packages/ai-core` (`@office/ai-core`) — Kelas dasar `BaseAgent`, `ProviderRegistry` (Gemini-first, modular), `defineOfficeTool`, & `TokenBudgetGuard`.
- `packages/workspace-tools` (`@office/workspace-tools`) — `PathSandbox`, `RepoMapBuilder`, `SurgicalEditor`, `CommandAllowlist`, & `GitBranchService`.
- `packages/ui` (`@office/ui`) — Komponen UI domain (`AgentAvatarBadge`, `StatusPill`, `TokenMeterBar`, `PlanChecklistCard`).
- `apps/worker` (`@office/worker`) — Mesin eksekutor lokal + listener antrean Web & Telegram.
- `apps/web` (`@office/web`) — Dashboard Kantor 2D & Web Command Console (Next.js App Router).

---

## Langkah Manual Setup Awal (Phase 1)

1. **Buat Project Baru di Supabase Dashboard** (khusus untuk `AI Pixel Office`):
   - Buka **SQL Editor** dan jalankan seluruh isi file `packages/database/supabase/migrations/001_init_office.sql`.
   - Buka **Authentication -> Users -> Add User** untuk membuat 1 akun Owner pribadi Anda.
   - *(Opsional)* Jalankan query `INSERT INTO public.projects ...` di bagian paling bawah file SQL tersebut untuk mendaftarkan folder project lokal Anda (misal `CMMS` & `Inspeksi System`).
2. **Isi Environment Variables**:
   - Salin `apps/web/.env.example` menjadi `apps/web/.env.local`, lalu isi `NEXT_PUBLIC_SUPABASE_URL` dan `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (atau `anon` key).
   - Salin `apps/worker/.env.example` menjadi `apps/worker/.env`, lalu isi `SUPABASE_URL` dan `SUPABASE_SECRET_KEY` (atau `service_role` key).
3. **Jalankan Aplikasi**:
   ```bash
   # Jalankan semua (Web + Worker) secara paralel
   npm run dev

   # Atau jalankan terpisah
   npm run dev:web
   npm run dev:worker
   ```
