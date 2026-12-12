interface ParsedDiffFile {
  filePath: string;
  additions: number;
  deletions: number;
  lines: Array<{
    kind: 'hunk' | 'add' | 'del' | 'context' | 'meta';
    text: string;
  }>;
}

function parseUnifiedDiff(patch: string): ParsedDiffFile[] {
  const files: ParsedDiffFile[] = [];
  let current: ParsedDiffFile | null = null;

  for (const rawLine of patch.split(/\r?\n/)) {
    if (rawLine.startsWith('diff --git ')) {
      const match = rawLine.match(/ b\/(.+)$/);
      current = {
        filePath: match?.[1] ?? rawLine.replace('diff --git ', ''),
        additions: 0,
        deletions: 0,
        lines: [],
      };
      files.push(current);
      continue;
    }

    if (!current) {
      current = {
        filePath: 'changes.diff',
        additions: 0,
        deletions: 0,
        lines: [],
      };
      files.push(current);
    }

    if (
      rawLine.startsWith('index ') ||
      rawLine.startsWith('--- ') ||
      rawLine.startsWith('+++ ') ||
      rawLine.startsWith('new file mode') ||
      rawLine.startsWith('deleted file mode')
    ) {
      current.lines.push({ kind: 'meta', text: rawLine });
    } else if (rawLine.startsWith('@@ ')) {
      current.lines.push({ kind: 'hunk', text: rawLine });
    } else if (rawLine.startsWith('+')) {
      current.additions += 1;
      current.lines.push({ kind: 'add', text: rawLine });
    } else if (rawLine.startsWith('-')) {
      current.deletions += 1;
      current.lines.push({ kind: 'del', text: rawLine });
    } else {
      current.lines.push({ kind: 'context', text: rawLine });
    }
  }

  return files;
}

/**
 * Komponen reusable untuk menampilkan perbandingan kode Before vs After (Unified Git Diff)
 * dengan pewarnaan baris hijau (+) dan merah (-) per file.
 */
export function CodeDiffViewer({ patch }: { patch: string | null | undefined }) {
  if (!patch || !patch.trim()) {
    return (
      <div className="rounded-xl border border-dashed border-slate-700 bg-slate-950/60 p-6 text-center text-xs text-slate-400">
        Tidak ada perubahan kode (diff) yang tercatat untuk tiket ini.
      </div>
    );
  }

  const files = parseUnifiedDiff(patch);
  const totalAdd = files.reduce((sum, f) => sum + f.additions, 0);
  const totalDel = files.reduce((sum, f) => sum + f.deletions, 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/80 px-3.5 py-2 text-xs">
        <span className="font-medium text-slate-300">
          📄 {files.length} file berubah
        </span>
        <div className="flex items-center gap-3 font-mono text-[11px]">
          <span className="text-emerald-400">+{totalAdd} baris</span>
          <span className="text-rose-400">-{totalDel} baris</span>
        </div>
      </div>

      {files.map((file, idx) => (
        <div
          key={`${file.filePath}-${idx}`}
          className="overflow-hidden rounded-xl border border-slate-800 bg-slate-950"
        >
          <div className="flex items-center justify-between border-b border-slate-800 bg-slate-900/90 px-3.5 py-2">
            <span className="truncate font-mono text-xs font-semibold text-sky-300">
              {file.filePath}
            </span>
            <div className="flex shrink-0 items-center gap-2 font-mono text-[11px]">
              <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-emerald-300">
                +{file.additions}
              </span>
              <span className="rounded bg-rose-500/15 px-1.5 py-0.5 text-rose-300">
                -{file.deletions}
              </span>
            </div>
          </div>

          <div className="overflow-x-auto py-1 font-mono text-[11px] leading-5">
            {file.lines.map((line, lineIdx) => {
              if (line.kind === 'meta') return null;

              const rowStyle =
                line.kind === 'add'
                  ? 'bg-emerald-950/55 text-emerald-200'
                  : line.kind === 'del'
                    ? 'bg-rose-950/55 text-rose-200'
                    : line.kind === 'hunk'
                      ? 'bg-indigo-950/45 text-indigo-300 font-semibold'
                      : 'text-slate-300';

              return (
                <div
                  key={lineIdx}
                  className={`whitespace-pre px-3.5 py-0.5 ${rowStyle}`}
                >
                  {line.text || ' '}
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
