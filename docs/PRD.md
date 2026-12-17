# PRD & Architecture Blueprint — AI Pixel Office (Multi-Agent Virtual Software House)

> **Status**: v1.2 (MVP Phase 1–4 Selesai & Terverifikasi • Phase 5A–5D Terdokumentasi)  
> **Mode Tahap Awal**: Hybrid Local-Worker (`LOCAL_MODE` di Laptop + Cloud DB & Web Hosting Ready)  
> **Input Kontrol (Omni-Channel)**: Web Office Command Console (Langsung di Browser) **&** Telegram Bot (`grammY`) — Sinkron 2 Arah  
> **Tech Stack Utama**: TypeScript Clean Monorepo (`pnpm` + `Turborepo`) • Next.js (App Router) + Phaser 3 + EasyStar.js • Node.js Worker + Vercel AI SDK + MCP SDK + grammY • Supabase (PostgreSQL + Realtime + Auth)  
> **Deploy Target**: Frontend (`apps/web`) → Vercel | Database & Command Bus → Supabase Cloud | Agent Worker (`apps/worker`) → Laptop Lokal (Tahap 1) / Railway atau VPS (Tahap 2)

---

## 1. Ringkasan Eksekutif (Executive Summary)

**AI Pixel Office** adalah sistem _Multi-Agent Virtual Software House_ pribadi yang menggabungkan:

1. **Kontrol Dua Jalur (_Omni-Channel_: Web UI & Telegram)**: Pengguna bebas memilih project, memberi perintah tugas baru, menyetujui/merevisi rencana kerja, hingga melakukan _Merge/Rollback_ **langsung melalui Web Kantor 2D** saat di depan layar, **ataupun lewat chat Telegram** saat sedang mobile. Kedua jalur tersinkronisasi _real-time_ (tugas yang dimulai dari Web bisa dipantau dan di-_approve_ lewat Telegram, begitu pula sebaliknya).
2. **Eksekusi Kode Nyata & Aman di PC Lokal**: Tim AI (1 Manager + 3 Spesialis) dapat membaca, meriset, menulis, mengedit kode, dan mengetes _build_ langsung di folder workspace laptop (`D:\Project Experiment\...`) di dalam _isolated Git branch_.
3. **Efisiensi Token Ekstrem**: Menggunakan strategi **Gemini-First** yang diperkuat plugin open-source GitHub (**Tree-sitter/Repomix Repo-Map**, **Serena/LSP Symbol MCP**, **Context7 Docs MCP**, dan **Project Memory Cache**) agar AI tidak membaca seluruh file secara berulang.
4. **Visualisasi Kantor 2D Pixel Art Interaktif**: Dashboard berbasis **Next.js + Phaser 3** yang bukan sekadar layar pemantau, melainkan _Command & Monitoring Center_ tempat pengguna memberi perintah sekaligus melihat karakter karyawan AI bergerak antar-ruangan, rapat di _Meeting Room_, mengetik di meja kerja, dan melaporkan pemakaian token.
5. **Arsitektur Monorepo _High-Maintainability_ (DRY & Modular)**: Kode dipecah ke dalam _reusable packages_ (`contracts`, `database`, `ai-core`, `workspace-tools`, `ui`) sehingga penambahan karyawan AI baru, _channel_ perintah baru, atau fitur UI baru tidak pernah menulis ulang logika inti.

Arsitektur dirancang **Modular & Dual-Mode**:

- **Provider-Agnostic**: Tahap awal 100% menggunakan keluarga model **Google Gemini** (satu pintu API), namun setiap agent dapat diganti modelnya atau disambungkan ke API eksternal (**OpenAI/ChatGPT, DeepL, Claude, dll.**) hanya melalui file konfigurasi.
- **Deployment-Flexible**: Tahap awal menjalankan _Worker_ di laptop (Rp 0 biaya VPS), namun menggunakan **Supabase Realtime & PostgreSQL** sehingga Web Kantor 2D bisa dibuka dari **Vercel** dan _Worker_ siap dipindah ke VPS/Railway (mode GitHub) kapan saja tanpa merombak kode.

---

## 2. Arsitektur Sistem (System Architecture Blueprint)

### 2.1 Diagram Arsitektur Hybrid (Tahap Awal: Local Worker + Cloud Dashboard)

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                           PENGGUNA (OWNER / BOSS)                           │
│  📱 Telegram App (Chat & Inline Btn)  │  💻 Browser Web Office (Command+2D) │
└───────────────────┬───────────────────┴──────────────────┬──────────────────┘
                    │ Telegram Bot API                     │ HTTPS + WSS
                    ▼                                      ▼
┌───────────────────────────────────────────┐   ┌─────────────────────────────┐
│     LOCAL AGENT WORKER (apps/worker)      │   │    WEB OFFICE (apps/web)    │
│         Berjalan di Laptop Lokal          │   │    Next.js + Phaser 3 UI    │
│───────────────────────────────────────────│   │    (Localhost / Vercel)     │
│ 1. Channel Adapters (Input & Notifier)    │   │─────────────────────────────│
│    ├─ TelegramAdapter (grammY)            │   │ • Web Command Console       │
│    └─ WebQueueSubscriber (Supabase Event) │   │   (Input Task, Approve,     │
│ 2. Unified Command Dispatcher             │   │    Revise, Merge, Rollback) │
│    (Satu pintu logika untuk Web & Tele)   │   │ • 2D Tilemap & Sprites      │
│ 3. Core Orchestrator (@office/ai-core)    │   │ • EasyStar Pathfinding      │
│    ├─ Gemini Pro / Flash (Vercel AI SDK)  │   │ • Live Agent HUD, Logs, &   │
│    └─ [Modular Slot: OpenAI / DeepL API]  │   │   Token Usage Analytics     │
│ 4. Code Engine (@office/workspace-tools)  │   └──────────────┬──────────────┘
│    ├─ Repo-Map & Surgical/Serena Symbol   │                  │
│    ├─ Context7 MCP (Up-to-date Docs)      │                  │ Kirim Command
│    └─ Git Sandbox & Safe Command Runner   │                  │ & Subscribe
└──────────┬────────────────────────┬───────┘                  │ Realtime
           │ Baca/Edit & Git        │ Baca Antrean Command,    │
           │ Auto-Branch            │ Simpan State & Broadcast │
           ▼                        ▼                          ▼
┌─────────────────────────┐   ┌───────────────────────────────────────────────┐
│   LOCAL WORKSPACE PC    │   │                SUPABASE CLOUD                 │
│ D:\Project Experiment\* │   │ • PostgreSQL (Tasks, Command Queue, Memory)   │
│ (Protected via Git)     │   │ • Realtime (office:events & postgres_changes) │
└─────────────────────────┘   │ • Supabase Auth + RLS (Single-Owner Lock)     │
                              └───────────────────────────────────────────────┘
```

### 2.2 Mengapa Kombinasi Ini Dipilih?

1. **Perintah dari Web Vercel ke Laptop Tanpa _Port-Forwarding / Ngrok_**: Saat kamu mengetik perintah atau menekan tombol _Approve/Merge_ di Web (`apps/web`), aplikasi menulis ke tabel antrean **`task_commands`** di Supabase. `apps/worker` di laptop mendengarkan tabel tersebut secara _real-time_ via koneksi keluar (_outbound WSS_), langsung mengeksekusinya, dan memancarkan hasilnya kembali ke Web sekaligus Telegram.
2. **Pola _Unified Command Dispatcher_ (Anti Duplikasi Logika)**: Telegram dan Web hanya bertindak sebagai _Channel Adapter_ tipis. Keduanya memanggil fungsi bisnis yang 100% sama (`createTask`, `approvePlan`, `revisePlan`, `mergeBranch`, `rollbackBranch`), sehingga tidak pernah ada perbedaan perilaku antara klik di Web vs klik di Telegram.
3. **Satu Bahasa (100% TypeScript) & Siap Cloud 24/7**: Seluruh _packages_, Bot, Orchestrator, dan Game 2D memakai TypeScript. Saat nanti ingin jalan tanpa laptop, cukup ubah `WORKER_MODE=CLOUD_GIT` dan jalankan `apps/worker` di Railway/VPS.

---

## 3. Formasi Tim AI & Modular Model Routing

### 3.1 Daftar Karyawan AI (MVP: 1 Manager + 3 Spesialis)

| ID Agent     | Nama & Role                    | Tanggung Jawab Utama                                                                                                                                                                                                            | Default Model (Gemini-First)                          | Slot Ekspansi Masa Depan                             |
| ------------ | ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- | ---------------------------------------------------- |
| `manager`    | **Aria — Manager / Tech Lead** | Menerima perintah dari **Web Console maupun Telegram**, membaca _Repo-Map_ & _Project Memory_, menyusun rencana kerja (_Task Breakdown_), meminta _Approval_, membuat _Git branch_, membagi tugas, dan me-_review_ hasil akhir. | `gemini-2.5-pro` (Reasoning & Planning tajam)         | Claude Sonnet / OpenAI o-series                      |
| `researcher` | **Rian — Researcher & Docs**   | Mencari dokumentasi library terbaru via **Context7 MCP**, menganalisis struktur kode lama, memperbarui _Project Memory_, serta menulis dokumentasi / README / PRD.                                                              | `gemini-2.5-flash` (Konteks besar, cepat, super irit) | ChatGPT API / **DeepL API** (via Tool/MCP translasi) |
| `frontend`   | **Fira — UI & Frontend Dev**   | Merancang komponen UI/UX modern (React, Next.js, TailwindCSS, grafik, animasi, responsivitas) dan mengedit kode _frontend_ secara presisi.                                                                                      | `gemini-2.5-pro` atau `gemini-2.5-flash`              | Figma MCP / `shadcn` MCP / UI Generator API          |
| `backend`    | **Bima — Backend & System**    | Membangun API route, controller, skema database/validasi, serta menjalankan pengecekan `tsc --noEmit` / `lint` / `test` di terminal lokal untuk memastikan bebas _error_.                                                       | `gemini-2.5-pro` (Akurasi logika & debugging tinggi)  | Supabase MCP / Security Linter Tool                  |

### 3.2 Desain Konfigurasi Modular (`agents.config.ts`)

Agar mudah mengganti AI per-agent tanpa membongkar sistem:

```typescript
export interface AgentProfile {
  id: "manager" | "researcher" | "frontend" | "backend";
  displayName: string;
  roleTitle: string;
  provider: "google" | "openai" | "anthropic" | "custom";
  model: string;
  temperature: number;
  maxSteps: number;
  allowedMcpServers: string[];
  externalTools?: (
    | "deepl_translate"
    | "web_search"
    | "git_ops"
    | "run_check"
  )[];
  deskTile: { x: number; y: number }; // Koordinat meja di map Phaser 3
}
```

---

## 4. Strategi Penghematan Token & Plugin Open-Source (GitHub)

Masalah terbesar sistem Multi-Agent adalah boros token karena setiap agent membaca ulang banyak file. Sistem ini menerapkan **5 Lapisan Penghemat Token**:

| Lapis | Nama Teknik / Plugin GitHub                                              | Cara Kerja                                                                                                                                                                                                               | Estimasi Penghematan                                       |
| ----- | ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------- |
| **1** | **Project Memory Cache** (`Supabase` + `.ai-office/memory.md`)           | Menyimpan ringkasan arsitektur project (tech stack, lokasi komponen penting, konvensi kode). Saat tugas baru masuk, Manager membaca ringkasan 500 kata ini, bukan memindai seluruh folder.                               | **70%–90%** pada sesi kedua dst.                           |
| **2** | **Repo-Map Generator** (`repomix` / `web-tree-sitter`)                   | Menghasilkan peta struktur direktori & daftar nama fungsi/kelas (_signatures_ saja tanpa isi kode) agar Manager tahu persis file mana yang relevan untuk ditugaskan.                                                     | **~80%** dibanding baca banyak file mentah.                |
| **3** | **Symbol-Level Editing MCP** (`oraios/serena` atau _Surgical Diff Tool_) | Agent mengambil dan mengedit **simbol/fungsi spesifik** (`find_symbol`, `read_lines`, `replace_symbol_body` / `apply_diff`) alih-alih membaca & menulis ulang 1 file 800 baris secara utuh.                              | **60%–85%** token _input & output_ koding.                 |
| **4** | **Context7 MCP** (`upstash/context7`)                                    | Mengambil potongan dokumentasi resmi versi terbaru (Next.js, Tailwind, Phaser, Prisma, Supabase) langsung ke konteks `researcher` tanpa _browsing_ halaman web penuh iklan/HTML kotor.                                   | **~75%** token riset + cegah kode usang.                   |
| **5** | **Approval Gate + Gemini Caching & Budget Cap**                          | AI **dilarang** mulai koding sebelum rencana disetujui oleh Boss (via **Web UI** atau **Telegram**). Dilengkapi _hard cap_ batas token per-tugas (`MAX_TOKENS_PER_TASK`) agar tidak terjadi _infinite loop_ antar-agent. | Mencegah **100%** pemborosan akibat salah paham instruksi. |

---

## 5. Fitur & Prioritas

### P0 — MVP (Wajib di Rilis Pertama - Local Worker Mode)

| Fitur                                    | Deskripsi                                                                                                                                                                                                             |
| ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Web Command Console (`apps/web`)**     | Panel chat & kontrol langsung di samping/bawah Kantor 2D: _Project Switcher_, input instruksi ke Manager AI, kartu _Review & Edit Plan_, serta tombol aksi cepat (`Jalankan`, `Revisi`, `Merge`, `Rollback`, `Stop`). |
| **Telegram Command Center (`grammY`)**   | Autentikasi _Single Owner_ (`TELEGRAM_ALLOWED_USER_ID`), perintah `/projects`, `/task <instruksi>`, `/status`, `/cancel`, serta tombol _inline_ yang tersinkronisasi 2 arah dengan Web Console.                       |
| **Cross-Channel Sync & Approval Flow**   | Tugas yang dikirim lewat Web otomatis muncul juga notifikasinya di Telegram (dan sebaliknya). Klik tombol `[✅ Jalankan]` atau `[🔀 Merge]` di salah satu platform otomatis memperbarui status di platform lainnya.   |
| **Core Orchestrator (4 Agent)**          | Siklus kerja Manager $\rightarrow$ Researcher/Frontend/Backend $\rightarrow$ Build/Typecheck Verifier $\rightarrow$ Final Summary menggunakan `@office/ai-core` (Vercel AI SDK).                                      |
| **Token-Saver Toolset**                  | Integrasi Repo-Map ringkas, Surgical File Reader/Editor (baca per baris/simbol), Context7 MCP, dan Project Memory otomatis.                                                                                           |
| **2D Pixel Art Office (`Phaser 3`)**     | Peta kantor 2D dengan ruang _Lounge_, _Meeting Room_, _Manager Room_, dan _3 Meja Spesialis_. Karakter bergerak mulus dengan _A_ Pathfinding* (`easystarjs`) + indikator *Worker Online/Offline\*.                    |
| **Real-Time Sync (`Supabase Realtime`)** | Pergerakan karakter, _speech/status bubble_ di atas kepala karakter, antrean _command_, dan indikator status kerja tersinkronisasi _real-time_ antara Worker, Web UI, dan Telegram.                                   |
| **HUD Monitoring & Token Meter**         | Panel samping di Web Next.js untuk melihat _Active Task_, _Live Activity Log_ tiap agent, serta jumlah pemakaian token (_input/output/cached_) per tugas.                                                             |

### P1 — Post-MVP (Pengayaan Fitur & Multi-AI)

| Fitur                           | Deskripsi                                                                                                                                                    |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Multi-Provider Plug-in UI**   | Pengaturan di Web Dashboard untuk mengganti model per-agent (misal mengaktifkan DeepL API untuk `researcher` atau OpenAI/Claude untuk agent tertentu).       |
| **Interactive Character Click** | Klik karakter pixel di Phaser 3 untuk membuka _drawer_ berisi _thought process_, file yang sedang dibuka, dan _diff_ kodingan _live_ dari karyawan tersebut. |
| **Visual Diff Viewer di Web**   | Melihat perbandingan perubahan kode (_Before vs After_) langsung di dashboard web sebelum menekan tombol _Merge_ di Telegram.                                |
| **Voice Command Telegram**      | Kirim _Voice Note_ di Telegram $\rightarrow$ ditranskripsi otomatis oleh Gemini Audio $\rightarrow$ menjadi tiket kerja untuk Manager AI.                    |

### P2 — Cloud 24/7 & Ekspansi Tim

| Fitur                              | Deskripsi                                                                                                                   |
| ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| **`CLOUD_GIT_MODE` Worker**        | Menjalankan Worker di Railway/VPS 24 jam tanpa laptop; otomatis `git clone`, buat _branch_, dan buka _GitHub Pull Request_. |
| **Hire New Agent (Custom Staff)**  | Menambah karyawan spesialis baru di kantor (misal: _QA Tester Agent_ dengan Playwright MCP, atau _Security Auditor Agent_). |
| **Day/Night Cycle & Office Sound** | Efek visual siang/malam di kantor 2D sesuai jam lokal + efek suara retro opsional saat tugas selesai.                       |

---

## 6. Alur Kerja End-to-End (Omni-Channel: Web UI & Telegram)

```mermaid
sequenceDiagram
    actor Boss as Boss (via Web UI ATAU Telegram)
    participant Supa as Supabase (Command Queue + Realtime)
    participant Worker as Local Worker (Unified Dispatcher)
    participant Mgr as Aria (Manager AI)
    participant Spec as Spesialis (Rian/Fira/Bima)
    participant Git as Local Git & Files (D:\)
    participant Web as 2D Pixel Office (Next.js + Phaser)

    Boss->>Supa: 1. Kirim perintah tugas (ketik di Web Console ATAU chat Telegram)
    Supa-->>Worker: Trigger Command 'CREATE_TASK'
    Worker->>Supa: Buat record Task (PLANNING) + Broadcast "manager: thinking"
    Supa-->>Web: Karakter Manager jalan ke meja & muncul bubble "Analyzing repo..."
    Worker->>Mgr: Kirim instruksi + Project Memory + Repo-Map ringkas
    Mgr-->>Worker: Hasilkan Rencana Kerja (Sub-tasks & Agent yang ditugaskan)
    Worker->>Boss: 2. Tampilkan Plan + Tombol [✅ Jalankan] [✏️ Revisi] di Web UI & Telegram sekaligus

    Boss->>Supa: 3. Klik [✅ Jalankan] (bisa diklik dari Web ATAU dari Telegram)
    Supa-->>Worker: Trigger Command 'APPROVE_PLAN' (Idempotent Lock)
    Worker->>Git: Buat safety branch otomatis: git checkout -b ai/task-104
    Worker->>Supa: Broadcast "MEETING_START"
    Supa-->>Web: Semua karakter yang terlibat berkumpul di Ruang Meeting (3 detik)

    loop Eksekusi Tiap Sub-Task sesuai Giliran/Paralel
        Mgr->>Spec: Delegasi sub-task spesifik + daftar file target
        Worker->>Supa: Broadcast "agent: working" (desk target & nama file)
        Supa-->>Web: Spesialis jalan ke mejanya, animasi mengetik + bubble status
        Spec->>Git: Baca/Edit fungsi spesifik (Serena/Surgical Edit) & cek Context7
        Spec-->>Mgr: Laporan sub-task selesai + ringkasan perubahan
    end

    Mgr->>Git: Jalankan verifikasi aman (misal: tsc --noEmit / lint)
    alt Jika ada error kompilasi (Maks 2x auto-fix)
        Mgr->>Spec: Minta perbaikan pada baris error spesifik
    end

    Git->>Git: git add & git commit di branch ai/task-104
    Worker->>Supa: Update Task (REVIEW_READY) + simpan total Token Usage
    Supa-->>Web: Karakter kembali ke Lounge + tombol [🔀 Merge] [⏪ Rollback] aktif di Web
    Worker->>Boss: 4. Notifikasi selesai + ringkasan diff & Token ke Web UI & Telegram
```

### Guardrails Keamanan Lokal & Sinkronisasi 2 Jalur

1. **Dual-Channel Auth Lock**:
   - Jalur **Telegram** dikunci dengan whitelist `TELEGRAM_ALLOWED_USER_ID`.
   - Jalur **Web Console** dikunci dengan **Supabase Auth + Row-Level Security (RLS)** dimana hanya `owner_id` yang bisa melakukan `INSERT` ke tabel `task_commands`.
2. **Idempotent Command Queue (Anti Bentrok Klik Ganda)**: Jika Boss menekan `[✅ Jalankan]` di Web lalu tidak sengaja menekannya lagi di Telegram, `CommandDispatcher` memvalidasi status `tasks` saat ini sehingga perintah kedua otomatis diabaikan dengan aman.
3. **Worker Heartbeat Indicator**: `apps/worker` mengirim sinyal _Presence_ ke Supabase Realtime. Di pojok atas Web Kantor 2D terdapat indikator **`🟢 Laptop Worker: Online`** atau **`⚪ Laptop Worker: Offline (Queued)`** sehingga Boss selalu tahu apakah mesin lokal sedang menyala.
4. **Workspace Sandbox & Git Dirty-State Protection**: File editor memvalidasi `path.resolve()` agar AI **hanya** menyentuh folder `D:\Project Experiment\<project-pilihan>` di dalam _branch_ `ai/task-*`, serta menolak perintah terminal destruktif.

---

## 7. Desain Kantor 2D Pixel Art (Next.js + Phaser 3)

### 7.1 Tata Letak Ruangan (Tilemap 32x32 px)

```
┌───────────────────────────┬───────────────────────────┬────────────────────┐
│  ☕ LOUNGE / BREAK ROOM   │    📋 MEETING ROOM        │  👔 MANAGER ROOM   │
│  (Tempat karakter nongkrong│  (Meja panjang + papan    │  [Meja Aria - PM]  │
│   saat status IDLE)       │   tulis saat pembagian    │                    │
│                           │   tugas / briefing)       │                    │
├───────────────────────────┴───────────┬───────────────┴────────────────────┤
│            走廊 / HALLWAY              │     📚 RESEARCH & DOCS CORNER     │
│                                       │     [Meja Rian - Researcher]       │
├───────────────────┬───────────────────┼────────────────────────────────────┤
│ 🎨 FRONTEND POD   │ ⚙️ BACKEND POD    │     🖥️ BUILD & SERVER RACK        │
│ [Meja Fira - UI]  │ [Meja Bima - Dev] │  (Lampu indikator hijau/merah saat │
│                   │                   │   menjalankan typecheck / build)   │
└───────────────────┴───────────────────┴────────────────────────────────────┘
```

### 7.2 State Machine Karakter di Phaser 3

Setiap sprite karyawan memiliki 6 _state_ visual:

- `IDLE`: Berada di _Lounge_ (minum kopi / duduk di sofa / jalan santai).
- `WALKING`: Berjalan mengikuti rute _EasyStar.js_ menuju lokasi tujuan.
- `BRIEFING`: Duduk/berdiri mengelilingi meja _Meeting Room_ bersama Manager.
- `WORKING`: Duduk menghadap komputer di meja masing-masing + animasi mengetik + _speech bubble_ ikon (`🔍 Searching docs`, `✏️ Editing Page.tsx`, `⚙️ Checking types`).
- `ERROR_FIXING`: Muncul ikon tanda seru kuning/merah di atas kepala saat memperbaiki _error build_.
- `CELEBRATING`: Ikon centang hijau `✅` sesaat setelah tugas tuntas sebelum kembali ke _Lounge_.

### 7.3 Kontrak Event Supabase Realtime (`office:events`)

Payload ringan yang dikirim `apps/worker` ke `apps/web`:

```typescript
export type OfficeRealtimeEvent =
  | {
      type: "AGENT_STATE_CHANGED";
      taskId: string;
      agentId: "manager" | "researcher" | "frontend" | "backend";
      state: "IDLE" | "BRIEFING" | "WORKING" | "ERROR_FIXING" | "CELEBRATING";
      targetZone: "lounge" | "meeting" | "desk" | "server_rack";
      bubbleText?: string; // Contoh: "Editing PdmBarChart.tsx (L40-L72)"
      timestamp: string;
    }
  | {
      type: "TOKEN_UPDATED";
      taskId: string;
      agentId: string;
      inputTokens: number;
      outputTokens: number;
      cachedTokens: number;
    }
  | {
      type: "TASK_STATUS_CHANGED";
      taskId: string;
      status:
        | "PLANNING"
        | "WAITING_APPROVAL"
        | "IN_PROGRESS"
        | "VERIFYING"
        | "REVIEW_READY"
        | "COMPLETED"
        | "CANCELLED";
      summary?: string;
    };
```

---

## 8. Skema Cloud Database (Supabase PostgreSQL)

Mengikuti _best practices_ PostgreSQL & Supabase (`timestamptz`, `text`, indeks pada semua _Foreign Key_, dan _Row-Level Security_ aktif):

```sql
-- Aktifkan ekstensi vector untuk ekspansi pencarian memori semantik (opsional P1)
create extension if not exists vector;

-- 1. Daftar Project yang Dikelola
create table public.projects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  slug text not null unique,
  local_path text not null,          -- Contoh: 'D:/Project Experiment/CMMS'
  repo_url text,                     -- Disiapkan untuk CLOUD_GIT_MODE nanti
  default_branch text not null default 'main',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index projects_owner_id_idx on public.projects (owner_id);

-- 2. Buku Catatan / Memori Arsitektur Project (Penghemat Token Utama)
create table public.project_memories (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  memory_key text not null,          -- Contoh: 'architecture_overview', 'conventions'
  content text not null,             -- Ringkasan padat struktur & aturan project
  updated_by_agent text not null default 'manager',
  updated_at timestamptz not null default now(),
  unique (project_id, memory_key)
);

create index project_memories_project_id_idx on public.project_memories (project_id);

-- 3. Tugas / Tiket Kerja (Bisa berasal dari Web UI maupun Telegram)
create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  origin_channel text not null default 'web'
    check (origin_channel in ('web', 'telegram')),
  telegram_chat_id bigint,           -- Nullable jika dibuat dari Web UI
  telegram_message_id bigint,        -- Disimpan untuk sinkronisasi edit pesan Telegram
  prompt text not null,              -- Instruksi asli dari Boss (Web / Telegram)
  plan_markdown text,                -- Rencana pembagian kerja buatan Manager AI
  git_branch text,                   -- Contoh: 'ai/task-a1b2c3'
  status text not null default 'PLANNING'
    check (status in (
      'PLANNING', 'WAITING_APPROVAL', 'IN_PROGRESS',
      'VERIFYING', 'REVIEW_READY', 'MERGED', 'ROLLED_BACK', 'FAILED', 'CANCELLED'
    )),
  result_summary text,
  total_input_tokens bigint not null default 0,
  total_output_tokens bigint not null default 0,
  total_cached_tokens bigint not null default 0,
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

create index tasks_project_id_idx on public.tasks (project_id);
create index tasks_status_created_idx on public.tasks (status, created_at desc);

-- 4. Antrean Perintah Omni-Channel (Web UI & Telegram -> Local Worker)
create table public.task_commands (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  task_id uuid references public.tasks(id) on delete cascade, -- Null saat CREATE_TASK baru
  created_by uuid references auth.users(id) on delete set null,
  source_channel text not null
    check (source_channel in ('web', 'telegram')),
  command_type text not null
    check (command_type in (
      'CREATE_TASK', 'APPROVE_PLAN', 'REVISE_PLAN',
      'MERGE_BRANCH', 'ROLLBACK_BRANCH', 'CANCEL_TASK'
    )),
  payload jsonb not null default '{}'::jsonb, -- Contoh: { "prompt": "...", "feedback": "..." }
  status text not null default 'PENDING'
    check (status in ('PENDING', 'PROCESSING', 'EXECUTED', 'FAILED')),
  error_message text,
  created_at timestamptz not null default now(),
  processed_at timestamptz
);

create index task_commands_project_id_idx on public.task_commands (project_id);
create index task_commands_task_id_idx on public.task_commands (task_id);
create index task_commands_pending_idx on public.task_commands (created_at asc)
  where status = 'PENDING';

-- 5. Sub-Task / Pembagian Tugas ke Karyawan Spesialis
create table public.task_steps (
  id bigint generated always as identity primary key,
  task_id uuid not null references public.tasks(id) on delete cascade,
  step_order int not null,
  assigned_agent text not null
    check (assigned_agent in ('manager', 'researcher', 'frontend', 'backend')),
  title text not null,
  target_files text[] not null default '{}',
  status text not null default 'PENDING'
    check (status in ('PENDING', 'RUNNING', 'DONE', 'FAILED', 'SKIPPED')),
  output_notes text,
  started_at timestamptz,
  finished_at timestamptz
);

create index task_steps_task_id_idx on public.task_steps (task_id);

-- 6. Log Aktivitas & Pemakaian Token Detail per Panggilan AI
create table public.agent_activity_logs (
  id bigint generated always as identity primary key,
  task_id uuid not null references public.tasks(id) on delete cascade,
  agent_id text not null,
  provider text not null default 'google',
  model text not null,
  action_type text not null,         -- 'THINK', 'TOOL_CALL', 'EDIT_FILE', 'DELEGATE', 'CHECK'
  message text not null,
  input_tokens int not null default 0,
  output_tokens int not null default 0,
  cached_tokens int not null default 0,
  created_at timestamptz not null default now()
);

create index agent_activity_logs_task_id_idx on public.agent_activity_logs (task_id, created_at);

-- 7. Row-Level Security (RLS) - Kontrol Penuh & Aman untuk Owner dari Web Dashboard
alter table public.projects enable row level security;
alter table public.project_memories enable row level security;
alter table public.tasks enable row level security;
alter table public.task_commands enable row level security;
alter table public.task_steps enable row level security;
alter table public.agent_activity_logs enable row level security;

create policy "Owner full access on projects"
  on public.projects for all
  to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

create policy "Owner select and insert commands from Web UI"
  on public.task_commands for select
  to authenticated
  using (
    exists (
      select 1 from public.projects p
      where p.id = task_commands.project_id and p.owner_id = (select auth.uid())
    )
  );

create policy "Owner insert commands from Web UI"
  on public.task_commands for insert
  to authenticated
  with check (
    (select auth.uid()) = created_by
    and exists (
      select 1 from public.projects p
      where p.id = task_commands.project_id and p.owner_id = (select auth.uid())
    )
  );

create policy "Owner read access on tasks"
  on public.tasks for select
  to authenticated
  using (
    exists (
      select 1 from public.projects p
      where p.id = tasks.project_id and p.owner_id = (select auth.uid())
    )
  );

create policy "Owner read access on task_steps"
  on public.task_steps for select
  to authenticated
  using (
    exists (
      select 1 from public.tasks t
      join public.projects p on p.id = t.project_id
      where t.id = task_steps.task_id and p.owner_id = (select auth.uid())
    )
  );

create policy "Owner read access on agent_activity_logs"
  on public.agent_activity_logs for select
  to authenticated
  using (
    exists (
      select 1 from public.tasks t
      join public.projects p on p.id = t.project_id
      where t.id = agent_activity_logs.task_id and p.owner_id = (select auth.uid())
    )
  );

create policy "Owner manage project_memories"
  on public.project_memories for all
  to authenticated
  using (
    exists (
      select 1 from public.projects p
      where p.id = project_memories.project_id and p.owner_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1 from public.projects p
      where p.id = project_memories.project_id and p.owner_id = (select auth.uid())
    )
  );
```

> **Mengapa menggunakan pola `task_commands` Queue?**  
> Web UI tidak langsung mengubah `tasks.status` secara mentah, melainkan mengirim _intent/command_ (`INSERT` ke `task_commands`). Dengan begitu, **Local Worker tetap menjadi satu-satunya pengeksekusi status & operasi Git**, mencegah konflik data apabila tombol di Web dan Telegram ditekan bersamaan.

---

## 9. Struktur Monorepo Modular & High-Maintainability (`D:\Project Experiment\AI-Pixel-Office`)

Struktur dirancang mengikuti prinsip **DRY (_Don't Repeat Yourself_)**, **Clean Architecture**, dan **Package-by-Capability** menggunakan `pnpm workspaces` + `Turborepo`.  
Semua logika yang berpotensi dipakai ulang (kontrak tipe, query database, mesin agent AI, alat manipulasi kode, hingga komponen UI dasar) **dipisahkan ke dalam `packages/*`**, sehingga `apps/worker` dan `apps/web` tetap ramping dan mudah dirawat.

### 9.1 Pohon Direktori Lengkap

```text
AI-Pixel-Office/
├── package.json                       # Script root (dev, build, lint, typecheck)
├── pnpm-workspace.yaml                # Definisi workspace apps/* dan packages/*
├── turbo.json                         # Caching build & typecheck antar-package
├── tsconfig.base.json                 # Konfigurasi TypeScript ketat bersama (Shared TSConfig)
├── .env.example
│
├── packages/                          # ♻️ REUSABLE PACKAGES (Tulis Sekali, Pakai Berulang)
│   │
│   ├── contracts/                     # @office/contracts — Single Source of Truth (Zero Deps Berat)
│   │   ├── src/
│   │   │   ├── agents.schema.ts       # Skema Zod profil karyawan, role, & koordinat meja
│   │   │   ├── commands.schema.ts     # Skema validasi perintah (CREATE_TASK, APPROVE, MERGE, dll)
│   │   │   ├── events.schema.ts       # Kontrak payload OfficeRealtimeEvent (Worker <-> Phaser)
│   │   │   ├── tasks.schema.ts        # Enum status task, step, & format rencana kerja
│   │   │   ├── constants.ts           # Konstanta global (zona ruangan, batas default, warna status)
│   │   │   └── index.ts               # Barrel export bersih
│   │   └── package.json
│   │
│   ├── database/                      # @office/database — Data Access Layer & Realtime Helpers
│   │   ├── supabase/
│   │   │   └── migrations/            # File migrasi SQL terversi (001_init_office.sql)
│   │   ├── src/
│   │   │   ├── clients/               # Factory client reusable:
│   │   │   │   ├── browser.client.ts  # Untuk komponen client Next.js
│   │   │   │   ├── server.client.ts   # Untuk SSR / Middleware Next.js
│   │   │   │   └── admin.client.ts    # Service-role client khusus Local Worker
│   │   │   ├── repositories/          # Query terpusat (Web & Worker TIDAK tulis query mentah sendiri)
│   │   │   │   ├── projects.repo.ts   # getActiveProjects, upsertProjectMemory, dll
│   │   │   │   ├── tasks.repo.ts      # createTask, updateTaskStatus, getTaskWithSteps
│   │   │   │   ├── commands.repo.ts   # enqueueCommand (dipakai Web & Tele), claimPendingCommand
│   │   │   │   └── logs.repo.ts       # appendActivityLog, aggregateTokenUsage
│   │   │   ├── realtime/
│   │   │   │   └── officeChannel.ts   # Helper publish/subscribe channel 'office:events' & Presence
│   │   │   ├── database.types.ts      # Auto-generated Supabase TypeScript types
│   │   │   └── index.ts
│   │   └── package.json
│   │
│   ├── ai-core/                       # @office/ai-core — Mesin Multi-Agent & Provider Modular
│   │   ├── src/
│   │   │   ├── base/
│   │   │   │   ├── BaseAgent.ts       # Kelas induk semua karyawan AI (logging, retry, event hook otomatis)
│   │   │   │   └── defineTool.ts      # Factory pembuat tool standar (validasi Zod + pelacak token)
│   │   │   ├── providers/
│   │   │   │   └── ProviderRegistry.ts# Adapter Vercel AI SDK (Gemini, OpenAI, Anthropic, Custom API)
│   │   │   ├── mcp/
│   │   │   │   └── McpManager.ts      # Lifecycle & koneksi reusable ke server MCP (Context7, Serena, dll)
│   │   │   ├── prompts/
│   │   │   │   └── PromptComposer.ts  # Penyusun system prompt modular (Role + Memory + Output Format)
│   │   │   ├── guards/
│   │   │   │   └── TokenBudgetGuard.ts# Penghitung & pemutus arus jika token melebihi kuota
│   │   │   └── index.ts
│   │   └── package.json
│   │
│   ├── workspace-tools/               # @office/workspace-tools — Manipulasi File, AST, & Git Aman
│   │   ├── src/
│   │   │   ├── security/
│   │   │   │   ├── PathSandbox.ts     # Pengunci akses direktori (anti path-traversal)
│   │   │   │   └── CommandAllowlist.ts# Validator perintah terminal aman
│   │   │   ├── indexer/
│   │   │   │   └── RepoMapBuilder.ts  # Pembuat peta struktur folder & fungsi (hemat token)
│   │   │   ├── editor/
│   │   │   │   └── SurgicalEditor.ts  # Baca line-range, cari simbol, & terapkan patch/diff presisi
│   │   │   ├── git/
│   │   │   │   └── GitBranchService.ts# Auto-branch, dirty check, commit, diff summary, merge, rollback
│   │   │   └── index.ts
│   │   └── package.json
│   │
│   └── ui/                            # @office/ui — Komponen React & Utilitas Format Bersama
│       ├── src/
│       │   ├── primitives/            # Button, Badge, Card, Modal, Drawer, Tooltip, Tabs
│       │   ├── domain/                # Komponen siap pakai bertema AI Office:
│       │   │   ├── AgentAvatarBadge.tsx
│       │   │   ├── StatusPill.tsx
│       │   │   ├── TokenMeterBar.tsx
│       │   │   ├── PlanChecklistCard.tsx
│       │   │   └── CodeDiffViewer.tsx
│       │   ├── utils/
│       │   │   └── formatters.ts      # Format angka token, durasi waktu, relative timestamp
│       │   └── index.ts
│       └── package.json
│
├── apps/                              # 🚀 APPLICATIONS (Hanya Merakit Package di Atas)
│   │
│   ├── worker/                        # Mesin Eksekutor Lokal & Omni-Channel Listener
│   │   ├── src/
│   │   │   ├── index.ts               # Bootstrap: nyalakan Channel Adapters + Presence Heartbeat
│   │   │   ├── config/
│   │   │   │   ├── env.ts             # Validasi env worker via Zod
│   │   │   │   └── staff.registry.ts  # Daftar konfigurasi aktif karyawan (model, meja, tools)
│   │   │   ├── agents/                # Definisi tipis tiap karyawan (mewarisi BaseAgent!)
│   │   │   │   ├── manager.agent.ts   # Prompt & skema breakdown Aria
│   │   │   │   ├── researcher.agent.ts# Prompt & toolset Rian (Context7 + Memory)
│   │   │   │   ├── frontend.agent.ts  # Prompt & toolset Fira (UI/React/Tailwind)
│   │   │   │   └── backend.agent.ts   # Prompt & toolset Bima (API/DB/Typecheck)
│   │   │   ├── application/           # Use-Cases Terpusat (Dipakai bersama oleh Web & Telegram)
│   │   │   │   ├── CommandDispatcher.ts # Satu pintu router semua task_commands
│   │   │   │   ├── TaskWorkflowRunner.ts# Orkestrasi langkah Plan -> Meeting -> Work -> Verify
│   │   │   │   └── NotificationHub.ts # Kirim update serentak ke Web Realtime & Telegram
│   │   │   └── channels/              # Plugin Adapter Input/Output (Mudah ditambah channel baru)
│   │   │       ├── channel.interface.ts # Kontrak ICommandChannel & INotifier
│   │   │       ├── telegram/          # Adapter grammY (commands, inline keyboards, formatter pesan)
│   │   │       └── web-queue/         # Subscriber Supabase 'task_commands' dari Web Console
│   │   └── package.json
│   │
│   └── web/                           # Dashboard Kantor 2D + Web Command Center (Next.js)
│       ├── public/assets/
│       │   ├── tilemaps/              # office-map.json (Tiled) & tileset pixel art
│       │   └── sprites/               # Spritesheet karakter modular
│       ├── src/
│       │   ├── app/                   # Routing tipis Next.js App Router (tanpa logika bisnis berat)
│       │   │   ├── login/page.tsx
│       │   │   ├── layout.tsx
│       │   │   └── page.tsx           # Merakit OfficeStage + CommandConsole + TelemetrySidebar
│       │   ├── features/              # Feature-Sliced Modules (Terisolasi & Mudah Di-maintain)
│       │   │   ├── office-game/       # Engine Phaser 3 (100% terpisah dari state React biasa)
│       │   │   │   ├── OfficeCanvas.tsx
│       │   │   │   ├── bridge/GameEventBus.ts
│       │   │   │   ├── scenes/OfficeScene.ts
│       │   │   │   ├── entities/BaseCharacterSprite.ts # Class reusable untuk N karakter!
│       │   │   │   ├── entities/SpeechBubble.ts
│       │   │   │   └── systems/PathfinderSystem.ts
│       │   │   ├── command-console/   # Fitur Pemberi Perintah Langsung dari Web
│       │   │   │   ├── CommandInputBar.tsx    # Chat prompt + pemilih project aktif
│       │   │   │   ├── PlanApprovalPanel.tsx  # Tombol Jalankan / Revisi Plan di Web
│       │   │   │   └── BranchDecisionBar.tsx  # Tombol Merge / Rollback hasil kerja AI
│       │   │   ├── telemetry/         # Fitur Pemantauan Real-Time
│       │   │   │   ├── LiveActivityFeed.tsx
│       │   │   │   ├── WorkerStatusBadge.tsx  # Indikator Laptop Online/Offline
│       │   │   │   └── TokenAnalyticsPanel.tsx
│       │   │   └── project-manager/   # Modal tambah/atur folder project & lihat Project Memory
│       │   └── hooks/                 # Custom React Hooks Reusable
│       │       ├── useOfficeRealtime.ts
│       │       ├── useOfficeCommand.ts # Satu hook untuk kirim perintah apapun ke task_commands
│       │       └── useActiveTask.ts
│       └── package.json
```

### 9.2 Panduan Maintainability: Cara Menambah Fitur Baru Tanpa Menulis Ulang Kode

Dengan pemisahan _package_ di atas, setiap kali ada penambahan fitur atau perubahan teknologi di masa depan, kamu cukup menyentuh **1 lokasi spesifik**:

| Skenario Perubahan / Fitur Baru                                              | File yang Ditambah / Diubah                                                                                        | Kode yang Otomatis Dipakai Ulang (0% Tulis Ulang)                                                                                                                  |
| ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Menambah Karyawan AI ke-5** (misal: _QA Tester Agent_)                     | Tambah profil di `@office/contracts` + buat 1 file `qa.agent.ts` turunan `BaseAgent` di `apps/worker/src/agents/`. | Logging token, koneksi MCP, _pathfinding_ karakter Phaser (`BaseCharacterSprite`), _speech bubble_, dan tampilan di Web/Telegram otomatis mendukung karakter ke-5! |
| **Mengganti / Menambah Provider AI** (misal: pasang DeepL atau Claude)       | Daftarkan adapter di `ProviderRegistry.ts` (`@office/ai-core`) atau buat 1 tool via `defineTool()`.                | Seluruh alur _orchestrator_, sistem _approval_, penghitung token, dan UI sama sekali tidak berubah.                                                                |
| **Menambah Jalur Perintah Baru** (misal: Discord Bot / WhatsApp / CLI)       | Buat 1 folder adapter baru di `apps/worker/src/channels/` yang memanggil `commands.repo.enqueueCommand()`.         | `CommandDispatcher`, `TaskWorkflowRunner`, keamanan Git, dan sinkronisasi ke Kantor 2D dipakai ulang 100%.                                                         |
| **Mengubah Struktur Tabel / Query Supabase**                                 | Ubah 1 fungsi di `@office/database/src/repositories/*.repo.ts`.                                                    | Baik `apps/web` maupun `apps/worker` langsung mendapatkan perubahan tipe & logika tanpa berburu query yang tercecer di komponen UI.                                |
| **Membuat Halaman Baru di Web** (misal: halaman `/history` atau `/settings`) | Rakit komponen dari `@office/ui` (`StatusPill`, `TokenMeterBar`, `CodeDiffViewer`) + hook `useOfficeCommand`.      | Tidak perlu membuat ulang komponen tombol, kartu _plan_, pemformat angka token, maupun logika pemanggilan Supabase.                                                |

---

## 10. Konfigurasi Environment & MCP

### 10.1 Worker Environment (`apps/worker/.env.example`)

```env
# --- MODE EKSEKUSI ---
WORKER_MODE="LOCAL"
WORKSPACE_ROOT_DIR="D:/Project Experiment"
MAX_TOKENS_PER_TASK=150000

# --- AI PROVIDERS (GEMINI-FIRST, MODULAR) ---
GOOGLE_GENERATIVE_AI_API_KEY="AIzaSy..."
# Opsional untuk ekspansi nanti (biarkan kosong di MVP):
# OPENAI_API_KEY=""
# DEEPL_API_KEY=""
# ANTHROPIC_API_KEY=""

# --- TELEGRAM BOT (grammY - Opsional jika hanya ingin pakai Web saat dev awal, tapi disarankan aktif keduanya) ---
TELEGRAM_BOT_TOKEN="123456789:ABCdef..."
TELEGRAM_ALLOWED_USER_ID="987654321" # User ID Telegram pribadi kamu (Wajib!)

# --- SUPABASE CLOUD (Service Role khusus Worker Lokal) ---
SUPABASE_URL="https://xxxx.supabase.co"
SUPABASE_SERVICE_ROLE_KEY="eyJhbG..."

# --- MCP PLUGINS ---
ENABLE_CONTEXT7_MCP="true"
ENABLE_SERENA_LSP_MCP="false" # Default fallback ke @office/workspace-tools SurgicalEditor
```

### 10.2 Web Office Environment (`apps/web/.env.example`)

```env
NEXT_PUBLIC_SUPABASE_URL="https://xxxx.supabase.co"
NEXT_PUBLIC_SUPABASE_ANON_KEY="eyJhbG..."
```

### Konfigurasi MCP (`mcp.config.json` di `apps/worker`)

```json
{
  "mcpServers": {
    "context7": {
      "command": "npx",
      "args": ["-y", "@upstash/context7-mcp"]
    },
    "serena": {
      "command": "uvx",
      "args": [
        "--from",
        "git+https://github.com/oraios/serena",
        "serena-mcp-server"
      ],
      "enabled": false
    }
  }
}
```

> **Catatan Praktis**: Di dalam `apps/worker`, kita menyediakan **`surgicalFs.ts` + `repoMap.ts` bawaan (100% native TypeScript)** sehingga fitur hemat token (_baca rentang baris, cari simbol, edit diff, dan peta struktur repo_) **langsung jalan sejak hari pertama** tanpa instalasi berat, dan bisa mengaktifkan **Serena LSP MCP** untuk navigasi simbol tingkat lanjut.

---

## 11. Roadmap Implementasi Bertahap (Development Phases)

Agar pembangunan terukur, modular, dan bisa langsung diuji coba di setiap tahap:

- **✅ Phase 1 — Clean Monorepo Foundation & Database Layer (Selesai)**
  - Inisialisasi `npm workspaces` di `D:\Project Experiment\AI-Pixel-Office` beserta 5 reusable packages (`@office/contracts`, `@office/database`, `@office/ai-core`, `@office/workspace-tools`, `@office/ui`).
  - Migrasi SQL, _Grants_, _Realtime Publication_, & RLS (termasuk tabel antrean `task_commands`) diterapkan ke **Supabase (`supabase-aiOffice`)** serta _seed_ project lokal (`CMMS`, `Inspeksi System`, `Production System`, `🧪 Sandbox Uji Coba`).
- **✅ Phase 2 — Unified Command Bus, Git Sandbox, & Dual Channels (Selesai)**
  - `@office/workspace-tools` (`PathSandbox`, `GitBranchService`, `SurgicalEditor`, `RepoMapBuilder`, `SafeCommandExecutor`).
  - `CommandDispatcher` & `NotificationHub` di `apps/worker` beserta 2 adapter sinkron 2 arah: **`WebQueueSubscriber`** dan **`TelegramAdapter`** (`grammY` — `@IndividualAgent_Bot`).
- **✅ Phase 3 (3A, 3B, 3C) — Multi-Agent AI Core, Surgical Tools, & Context7 MCP (Selesai)**
  - **3A:** `AriaManagerAgent` (`gemini-2.5-flash`), _structured planning_, _Token Meter Live_, tombol `+ Project Baru`.
  - **3B:** 3 Spesialis AI (`Rian`, `Fira`, `Bima`) + _role-scoped surgical workspace tools_ + `ai@5` / `@ai-sdk/google@2` (dukungan _native_ Gemini 2.5 `thoughtSignature`) + _auto-commit_ di _safety branch_ `ai/task-*`.
  - **3C:** Real `McpManager` (**Context7 MCP** _lazy-connect_ + slot **Serena LSP MCP**), `AutoMemoryUpdater` pasca-_merge_ (0 token tambahan), tool `save_project_memory`, dan modal **`🧠 Project Memory`** di Web UI.
- **✅ Phase 4 (4A, 4B, 4C) — Kantor 2D Pixel Art Phaser 3 & Production Build (Selesai)**
  - **4A:** Peta kantor 2D pixel art 24×15 (6 ruangan) dengan _procedural textures_ & wrapper _SSR-safe_ `OfficeCanvasLoader`.
  - **4B:** `BaseCharacterSprite` reusable + `EasyStar.js` A* Pathfinding + *Speech Bubbles* + tombol **`🎮 Tes Animasi (0 Token)`** + sinkronisasi *live\*.
  - **4C:** Klik karakter $\rightarrow$ `AgentInspectorDrawer` (_Activity Log_ & token detail), lampu _Server Rack_ reaktif, `audio: { noAudio: true, disableWebAudio: true }`, serta verifikasi `next build` siap _deploy_ Vercel.

---

## 12. Mitigasi Risiko

| Potensi Risiko| Mitigasi Teknis di Arsitektur Ini|
| **AI terjebak _loop_ debat & menghabiskan kuota token Gemini** | Batas keras `maxSteps` per agent (misal 8 langkah) + `MAX_TOKENS_PER_TASK` di `tokenBudget.ts`. Jika melewati batas, Worker otomatis _pause_ dan melapor ke Telegram. |
| **AI merusak kodingan yang sedang dikerjakan manual di VS Code** | `GitBranchService` selalu memeriksa `git status` terlebih dahulu dan hanya bekerja di _branch_ baru `ai/task-<id>`. Kode utama tidak pernah tersentuh sebelum kamu klik `[🔀 Merge]` di **Web Console** maupun **Telegram**. |
| **Bentrok aksi ganda (klik tombol di Web & Telegram bersamaan)** | Semua aksi melewati antrean `task_commands` dan divalidasi secara _idempotent_ oleh `CommandDispatcher` di Worker; aksi duplikat pada status yang sudah berubah otomatis ditolak dengan aman. |
| **Rate Limit pada Gemini API (terutama jika memakai Free Tier)** | Antrean eksekusi berurutan (_sequential/controlled concurrency_) dengan _exponential backoff_ otomatis, serta memprioritaskan `gemini-2.5-flash` untuk tugas selain arsitektur berat. |
| **Phaser 3 error `window is not defined` di Next.js SSR** | Komponen `PhaserCanvas.tsx` di-load menggunakan `next/dynamic` dengan `{ ssr: false }` dan berkomunikasi dengan React melalui _Event Bus_ bersih. |
| **Orang asing mencoba chat ke Bot Telegram kamu** | Middleware paling awal di `grammY` mengecek `ctx.from?.id === Number(env.TELEGRAM_ALLOWED_USER_ID)`; selain ID kamu akan langsung diabaikan tanpa memanggil AI sama sekali. |

---

## 13. Update & Future Expansion Catalog (Panggil Berdasarkan Nomor Phase)

Bagian ini menyimpan seluruh rencana pembaruan ke depan beserta arsitektur solusinya. Kapan pun ingin menerapkan salah satu pembaruan di bawah, cukup sebutkan **kode Phase-nya** (misal: _"Eksekusi Phase 5A"_ atau _"Eksekusi Phase 6B"_).

> **Catatan Fitur Terbaru yang Sudah Aktif (Phase 4C+):**
>
> - ✅ **Touchpad Pinch/Scroll Zoom In/Out (100%–250%) + Drag-to-Pan + Tombol `− | 100% | +`** pada Kantor 2D Pixel Art (`OfficeScene.ts` & `OfficeCanvas.tsx`).

### Katalog Pembaruan Siap Eksekusi

| Kode Phase | Nama Pembaruan| Ringkasan Solusi & Manfaat| Dampak Token / Biaya|

| **✅ Phase 5A** | **Visual Code Diff Viewer di Web _(Selesai)_**| Worker menyimpan `git diff` saat `REVIEW_READY`. Di Web Dashboard muncul tombol **`👁️ Lihat Diff Kode`** dengan tampilan baris hijau (`+`) & merah (`-`) untuk _review_ dari HP/browser sebelum _Merge_ atau _Rollback_.| **0 token Gemini** (murni `git diff` lokal)|
| **Phase 5B** | **Perintah Voice Note Telegram**| Kirim pesan suara (_Voice Note_) ke `@IndividualAgent_Bot` $\rightarrow$ Worker mentranskripsi audio dengan **Gemini Multimodal Audio** lalu meneruskannya ke `CommandDispatcher` seperti perintah teks.| Sangat irit (~300–500 token per rekaman 15 dtk)|
| **✅ Phase 5C** | **Panel Settings Multi-AI & Manajemen 20 Karakter/NPC _(Selesai)_**| Ikon **⚙️ Settings** membuka modal 2 tab tersinkron Supabase (`office_ai_providers` & `office_characters`): **Tab Karakter/NPC** untuk edit Nama, Posisi, Divisi, Lantai Kerja (`L1–L3`), toggle **🤖 AI Worker Aktif / 💤 NPC Santai**, & Model AI (_live-sync_ ke Kantor 2D & Worker); **Tab Provider AI** untuk menambah **Claude**, **DeepSeek**, **OpenAI/ChatGPT**, **OpenRouter**, dll. dengan API Key tetap aman di `apps/worker/.env`.| **0 token** untuk UI; biaya sesuai model AI yang dipilih|
| **Phase 5D** | **`CLOUD_GIT_MODE` Worker 24/7 (Tanpa Laptop)**| Menjalankan `apps/worker` di **Railway / Fly.io / VPS**. Saat laptop mati, Worker otomatis `git clone/pull` dari **GitHub Private Repo**, edit di _branch_ `ai/task-*`, lalu **`git push` & membuka Pull Request (PR)** otomatis di GitHub.| Biaya VPS/Railway (mulai gratis/trial s.d. ~\$5/bln)|

| **✅ Phase 6A** | **Gedung 3 Lantai + 16 NPC Interaktif (`L1–L3`) _(Selesai)_** | Peta diperluas menjadi 3 lantai (`28×16`) dengan tombol tangga **`⬆️ Naik` / `⬇️ Turun`** & **`L1 / L2 / L3`**: **L1 Software Engineering** (4 AI Utama + 6 NPC Engineering), **L2 Creative & Future Specialists** (10 NPC Design/Product/Data/Growth/Ops), dan **L3 Rooftop Chill & Recreation** (Taman, Arcade, Cafe, Nap Lounge). Batas maks **10 karakter/lantai** dengan perpindahan lintas lantai lewat tangga, animasi istirahat & obrolan lebih lama/hidup, dan semua NPC bisa diklik dengan _Floating Action Bubble_ & _Inspector Drawer_.| **0 token Gemini** (murni frontend Phaser 3)|
| **✅ Phase 6B-1** | **3D Foundation & 3D Characters di Atas Peta 2D (_2.5D Hybrid_) _(Selesai)_** | Pasang `three`, `@react-three/fiber` v9, `@react-three/drei` v10 (*OrbitControls* 360° & zoom touchpad) pada tombol **`🧊 3D`**. Membangun **20 Karakter 3D Low-Poly / Voxel** (4 AI Utama + 16 NPC dengan warna divisi, nama, animasi jalan & idle, klik ke *Inspector Drawer*) yang bergerak di atas peta lantai 2D datar (`L1–L3`) agar bentuk karakter & performa FPS teruji bersih. | **0 token Gemini** (murni frontend 3D) |
| **✅ Phase 6B-2** | **Gedung Kantor 3D Multi-Lantai (`L1–L3`) & Furnitur 3D _(Selesai)_** | Seluruh ruangan **L1 (Engineering)**, **L2 (Creative)**, dan **L3 (Rooftop Garden, Arcade, Cafe, Beanbag)** beserta dinding 3D *cutaway* ala *The Sims* (toggle **`🧱 Cutaway / Rendah / Penuh`**), pagar kaca Rooftop, **15 jenis furnitur 3D Low-Poly** (meja monitor menyala, *Server Rack* ber-LED reaktif, sofa, *arcade*, *beanbag*, *easel*, dll.), dan **tangga 3D yang bisa diklik langsung** dengan animasi transisi lantai halus. | **0 token Gemini** (murni frontend 3D) |
| **✅ Phase 6B-3** | **Pathfinding A\* 3D (Anti Tembus Tembok), Live Realtime & Interaksi Boss 3D _(Selesai)_** | Menggunakan `EasyStar.js` di dunia 3D agar karakter **wajib berjalan lewat pintu & memutari meja** (0% tembus tembok saat *idle* maupun saat menerima task), sinkron *Supabase Realtime* (4 AI Utama jalan ke Meeting/Desk/Server Rack + tombol **`🎮 Tes Animasi`** 0 token), obrolan *speech bubble* 3D, serta klik karakter 3D untuk *Floating Action Bubble* (`👏`, `☕`, `👋`, `😤`, `ℹ️`), reaksi ekspresi 3D, & *Inspector Drawer*. | **0 token Gemini** (murni frontend 3D) |
| **✅ Phase 6B-4** | **Gedung Bertingkat 3 Lantai Kaca, Pintu Kaca Otomatis & Animasi Duduk _(Selesai)_** | 1. **Mode Gedung Bertingkat (`🏢 Gedung 3L` vs `📍 1 Lantai`):** menampilkan L1, L2, & L3 bertumpuk vertikal seperti gedung 3 lantai utuh dengan **dinding kaca transparan** + pilar baja sudut.<br>2. **Pintu Kaca Geser Otomatis (`AutoGlassDoor3D`):** pintu kaca ganda di setiap bukaan ruangan yang otomatis **bergeser membuka/menutup** saat karakter lewat.<br>3. **Kursi 3D & Animasi Duduk:** penambahan kursi kantor ergonomis, kursi rapat, & kursi kafe 3D beserta **animasi karakter duduk** (kaki menekuk di kursi, badan menghadap layar/meja, tangan mengetik). | **0 token Gemini** (murni frontend 3D) |
| **✅ Phase 6B-5** | **3D Lighting Polish, Optimasi Memori & Loader `.glb` _(Selesai)_** | Pencahayaan 3 preset (**`🌙 Malam` / `🌅 Senja` / `☀️ Siang`**) dengan `ACESFilmicToneMapping`, toggle kualitas GPU laptop (**`⚡ Hemat` / `✨ Ultra`**), serta *loader* opsional `CustomGlbModel` (`apps/web/public/models/` + `customModels.config.ts`) dengan *auto-fallback* aman ke model Voxel bawaan. | **0 token Gemini** (murni frontend 3D) |
| **✅ Phase 6B-6** | **Redesign Tema _Cozy Modern Open-Plan Office_ (Lega & Nyaman) _(Selesai)_** | Mengubah tema gelap futuristik menjadi **Cozy Modern Startup Studio**: palet lantai beton abu-abu hangat + kayu _oak_ terang, kursi putih ergonomis, pot keramik putih, jendela & partisi kaca bingkai hitam minimalis (*black-framed glass*), dan merombak layout dari banyak sekat ruangan sempit menjadi **Open-Plan lega** (*workstation islands* berpartisi meja pendek, hanya Meeting Room berpartisi kaca bingkai hitam, area diskusi bundar terbuka + stool putih, & Rooftop open-air tanpa sekat tengah). | **0 token Gemini** (murni frontend 3D & layout) |
| **✅ Phase 6B-7** | **Atap Kaca / Pergola & Lampu Gantung Rooftop (L3) _(Selesai)_** | Pergola kayu *oak* dengan **atap kaca transparan** di atas Rooftop Cafe Bar & Nap Lounge L3 lengkap dengan **lampu gantung kafe hangat (*warm string lights*)** yang menyala keemasan di mode Malam/Senja, serta **2 *pendant lamp* kubah hitam modern** menggantung hangat di atas meja Meeting Room L1 & L2. | **0 token Gemini** (murni frontend 3D) |
| **✅ Phase 6B-8** | **Detail Karakter 3D Berkepribadian, Partikel & Animasi Lift Kaca _(Selesai)_** | Aksesori *low-poly* unik per peran (kacamata & dasi Manager, *headphone* Frontend/Creative, topi *cap* Backend/DevOps, kacamata lab Researcher/QA/Data, & *beanie* santai), partikel 3D melayang (`❤️`, `☕`, `✨`, `⚡`, `💻`), serta poros **Lift Kaca Transparan** dengan animasi meluncur vertikal halus saat karakter berpindah antar lantai (`L1 ↔ L2 ↔ L3`). | **0 token Gemini** (murni frontend 3D) |
| **✅ Phase 6B-9** | **UX Kamera (_Follow Character_ + _Auto Day/Night_) & Bar Kontrol Rapi _(Selesai)_** | Tombol **`🎥 Ikuti`** pada *Action Bubble* agar kamera 3D mengikuti karakter secara *live* (termasuk saat naik/turun lantai) + pill status **`🎥 Mengikuti ...`**, mode pencahayaan **`🕒 Auto`** sinkron jam asli laptop (`Siang / Senja / Malam`), serta bar kontrol bawah minimalis lewat *popover* **`🎨 Tampilan`** (`Dinding`, `Pencahayaan`, `GPU`, `Hidup ON/OFF`). | **0 token Gemini** (murni frontend 3D & UI) |
| **✅ Phase 6C** | **Ambient Autonomous Office Life (Kantor Hidup Saat Idle) _(Selesai)_** | Modul `AmbientLifeSystem.ts` di Phaser 3: saat tidak ada tugas (`IDLE`), karakter otomatis berjalan santai di lorong/mesin kopi/papan tulis via `EasyStar.js` dan berdiskusi berpasangan (_watercooler chat_) dengan _speech bubble_ dialog ringan sesuai perannya. Otomatis berhenti (_auto-preempt_) begitu tugas nyata masuk.| **0 token Gemini** (skrip dialog & _wander_ murni di frontend)|
| **✅ Phase 6D** | **Interaksi Boss $\leftrightarrow$ Karakter + Ekspresi Wajah _(Selesai)_** | Klik karakter memunculkan aksi interaktif: **👏 Puji (_Praise_)**, **😤 Tegur/Marahi (_Scold_)**, **☕ Traktir Kopi**, dan **👋 Sapa**. Dilengkapi 4 varian ekspresi sprite (`normal`, `happy`, `nervous`, `focused`), partikel _emote_ melayang (`❤️✨`, `💦⚡`, `☕`), balasan _bubble_ unik, & _Morale Meter_ di _Inspector Drawer_.| **0 token Gemini** (murni frontend & state ringan)|
| **✅ Phase 6E** | **Minimalist Fullscreen Office + Collapsible Left HUD _(Selesai)_** | Kanvas Kantor AI (`2D Phaser 3` / `3D`) tampil **_full screen_ (`100vw × 100vh`)** imersif dengan _floating bar_ tipis di atas. Seluruh kartu lainnya (_Web Command Console_, _Plan/Merge Control_, _Token Meter_, _Tim Staff_, & _Live Event Stream_) dipindah ke **panel samping kiri** dilengkapi tombol panah (**`◀` / `▶`**) untuk _hide/unhide_ agar layar terasa super minimalis & lega.| **0 token Gemini** (murni _layout_ UI React/Tailwind)|
| **✅ Phase 6F** | **Redesign Live Event Stream (Bahasa Manusia & Jelas) _(Selesai)_** | Mengubah daftar mentah `[11.50] AGENT_STATE_CHANGED` / `TASK_STATUS_CHANGED` menjadi **_Live Activity Feed_ modern dengan bahasa Indonesia yang jelas & mudah dipahami** (misal: `⚙️ Bima sedang mengedit src/index.ts`, `👔 Aria menyusun rencana kerja`, `✅ Branch ai/task-xxxx berhasil di-merge!`), lengkap dengan avatar/ikon warna per status, filter tipe _event_, dan pengelompokan _event_ berulang agar tidak spam.| **0 token Gemini** (murni _formatter_ & UI komponen frontend)|
| **Phase 7** | **Autonomous Multi-Sprint Project Builder _(Pro / Paid Billing Tier)_** | Mode _"1 Perintah Besar $\rightarrow$ 1 Sistem Utuh"_ (misal: Sistem Laundry, POS/Kasir, E-Commerce, Company Profile dari nol):<br>1. **Epic Multi-Sprint Planner:** Aria memecah 1 perintah besar menjadi beberapa Sprint otomatis (_Setup & DB $\rightarrow$ Fitur Inti $\rightarrow$ Laporan_) dengan _checkpoint_ Approval.<br>2. **Auto-Fix Build Loop:** Bima otomatis menjalankan `tsc` / `next build` dan memperbaiki error hingga lulus (maks 3 putaran).<br>3. **Starter Template & Approved `npm install`:** Clone _starter_ Next.js/Tailwind + izin _install package_ lewat tombol Approval Boss.<br>4. **Multi-Model Pro Routing:** Manager & Backend naik ke model kelas Pro (`gemini-2.5-pro` / Claude / OpenAI). | **High Token Usage** (ratusan ribu token/project; disarankan setelah aktifkan _billing_ API berbayar) |
| **✅ Phase 8A** | **9Router Gateway: Preset 1-Klik & Auto-Sync Models _(Selesai)_** | Preset **⚡ 9Router Proxy (Lokal)** (`http://localhost:20128/v1`) di modal **⚙️ Settings** + route proxy lokal `/api/providers/sync-models` & tombol **🔄 Sync Model / Combo** (`GET /v1/models`) lengkap dengan pemilih interaktif (badge `COMBO`, filter pencarian, & tombol Edit provider) agar bisa memilih Combo maupun 1 model spesifik per provider (Antigravity, OpenAI Codex, dll.). | **0 token** (murni API lokal `localhost:20128`) |
| **Phase 8B** | **9Router Gateway: Live Health Indicator & Pre-Flight Guard** | Worker memeriksa koneksi 9Router secara berkala dan menampilkan status **`9Router: Online / Offline`** di Dashboard. Jika karakter memakai 9Router namun aplikasinya belum menyala, sistem memberi peringatan jelas sebelum menjalankan tiket. | **0 token** (ping ringan lokal) |
| **Phase 8C** | **9Router Gateway: Role-Based Combo Routing & Direct Fallback** | Mendukung pemetaan _combo/alias_ 9Router per peran (misal _combo_ cepat untuk Researcher/Frontend, _combo_ reasoning untuk Manager/Backend) serta opsi **_auto-fallback_** otomatis ke Direct Gemini API jika 9Router sedang mati/sibuk. | Hemat & anti _rate-limit_ (mengikuti kuota akun di 9Router) |
| **Phase 8D** | **Token Analytics: Tab Tiket / Harian / Mingguan + Info Router** | Menambah tab **`Tiket Ini \| Hari Ini \| Minggu Ini`** pada `TokenMeterBar` (reset otomatis harian/mingguan dari `agent_activity_logs` Supabase) beserta label provider/router yang digunakan pada setiap eksekusi. | **0 token** (agregasi query Supabase) |
| **✅ Phase 9A** | **Single-Floor Isometric Campus (`36×22`) & Furnitur Arsitektur Premium _(Selesai)_** | Mengubah konsep 3D dari gedung bertingkat menjadi **1 Lantai Campus Luas (`36×22`)** bergaya referensi *AGENT OFFICE* dengan **8 ruangan fungsional** (**Lobby `AGENT OFFICE`**, **Ruang Rapat**, **Ruang CEO/Manager**, **Ruang Software Engineering**, **Ruang Server**, **Ruang Security**, **Ruang Pantry**, & **Ruang Tengah** dengan 2 Meja Billiard & Sofa), eksterior taman cemara + trotoar + lampu jalan + pergola, **21 jenis furnitur arsitektur premium Three.js (`RoundedBox`, `Lightformer` refleksi studio offline, Server Rack LED reaktif)**, pintu kaca geser otomatis, serta **14 penghuni aktif** dengan tombol fokus kamera per ruangan (`🏢 Semua \| 🎱 Tengah \| 💻 Eng \| 👔 CEO \| 📋 Rapat \| 🛡️ Sec/Srv \| 🛎️ Lobby`). | **0 token** (murni frontend 3D) |
| **✅ Phase 9B** | **Karakter 3D Bergaya Sims (*Smooth Stylized Humanoid*) _(Selesai)_** | Mengganti model tubuh kotak Voxel menjadi **Karakter 3D Humanoid Halus bergaya The Sims** (`SimsCharacterMesh.tsx`) dengan kepala oval ekspresif, 6 variasi gaya rambut, 4 variasi pakaian berlapis, sendi bahu/siku/pinggul/lutut halus, kristal **Plumbob** berputar di atas kepala sesuai status, serta animasi berjalan, duduk, mengetik, & selebrasi natural untuk seluruh 14 penghuni Campus. | **0 token** (murni frontend 3D) |
| **✅ Phase 9C** | **Sistem Anti-Tabrakan & Anti-Tumpang-Tindih Karakter _(Selesai)_** | Menambahkan **`CampusOccupancyManager`** (`CampusOccupancyManager.ts`) di `apps/web/src/features/office-3d/`: reservasi kursi & spot berhenti agar dua karakter tidak memilih kursi yang sama (*eviction* otomatis saat kursi dipakai tugas), **steering jarak personal anti-osilasi** + aturan *right-hand passing* di lorong/pintu dengan proyeksi aman anti-tembok, serta putaran tatap wajah otomatis saat karakter berdiri mengobrol. | **0 token** (murni frontend 3D) |
| **Phase 9D** | **Sinkronisasi Settings Ruangan Campus, Live Realtime & Audit Penuh** | Menyesuaikan pilihan zona/divisi di modal **⚙️ Settings** agar selaras dengan 8 ruangan Campus (1 lantai tanpa L1–L3 pada tampilan 3D, sambil menjaga integrasi **9Router**, **Worker**, dan **2D Phaser** tetap aman), serta audit menyeluruh jalur A*, pintu kaca otomatis, *Live Realtime* tugas ke `campusMap`, dan performa FPS. | **0 token** (UI & audit) |

### Catatan Pilihan & Cara Download Aset Khusus **Phase 6B (3D Virtual Office)**

Tidak wajib membuat model 3D secara manual di Blender sebelum mulai. Saat eksekusi **Phase 6B**, cukup pilih salah satu dari 3 jalur aset berikut:

1. **Opsi 1 — Procedural Voxel / Low-Poly 3D via Kode (Paling Cepat & Rp 0):** Gedung, meja, monitor, dan karakter 3D dibuat langsung lewat kode Three.js bergaya _Voxel / Crossy Road / Monument Valley_. Jika kamu kirim _screenshot_ referensi desain, gaya 3D-nya akan disesuaikan mengikuti referensi tersebut.
2. **Opsi 2 — Aset 3D Gratis Siap Pakai (`.glb` / `.gltf`):**
   - **Bisa diunduh & dipasang otomatis oleh Agent:** Link download langsung / open-source **tanpa login & tanpa CAPTCHA** (seperti repo GitHub atau paket direct-download **Kenney.nl Furniture & Mini Characters**) — kamu cukup kirim link atau nama paketnya.
   - **Perlu diunduh manual oleh Boss:** Situs yang mewajibkan **Login Akun** atau memiliki **CAPTCHA** (seperti **Mixamo** / **Sketchfab**) — cukup unduh file `.glb`-nya lalu taruh di `apps/web/public/models/`, sisanya Agent yang merakit & menganimasikan di React Three Fiber.
3. **Opsi 3 — Custom Blender (`.glb`):** Jika ingin desain gedung/avatar kustom buatan sendiri, cukup ekspor format `.glb` lalu masukkan ke `apps/web/public/models/` untuk dirakit ke dalam _scene_ React Three Fiber.

---
