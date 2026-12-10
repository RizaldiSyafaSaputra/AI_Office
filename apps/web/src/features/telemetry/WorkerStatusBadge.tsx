'use client';

export function WorkerStatusBadge({
  supabaseConfigured,
  isWorkerOnline,
}: {
  supabaseConfigured: boolean;
  isWorkerOnline: boolean;
}) {
  if (!supabaseConfigured) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-medium text-amber-300">
        <span className="h-2 w-2 rounded-full bg-amber-400" />
        Menunggu Setup Supabase (.env.local)
      </span>
    );
  }

  return isWorkerOnline ? (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-3 py-1 text-xs font-medium text-emerald-300">
      <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
      Laptop Worker: Online
    </span>
  ) : (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-700 bg-slate-800/80 px-3 py-1 text-xs font-medium text-slate-400">
      <span className="h-2 w-2 rounded-full bg-slate-500" />
      Laptop Worker: Offline (Queue Ready)
    </span>
  );
}
