import path from 'node:path';

const BLOCKED_BASENAME_PATTERNS = [
  /^\.env(\..+)?$/i,
  /^id_rsa/i,
  /\.pem$/i,
  /\.key$/i,
];

/**
 * Mengunci seluruh operasi baca/edit AI hanya di dalam direktori project aktif,
 * serta menolak akses ke file kredensial sensitif (.env, private keys).
 */
export class PathSandbox {
  private readonly normalizedRoot: string;

  constructor(projectRootPath: string) {
    this.normalizedRoot = path.resolve(projectRootPath);
  }

  get rootPath(): string {
    return this.normalizedRoot;
  }

  resolveSafePath(relativeOrAbsolutePath: string): string {
    const candidate = path.resolve(
      this.normalizedRoot,
      relativeOrAbsolutePath,
    );

    const relative = path.relative(this.normalizedRoot, candidate);
    const escapesRoot =
      relative.startsWith('..') || path.isAbsolute(relative);

    if (escapesRoot) {
      throw new Error(
        `Akses ditolak oleh PathSandbox: '${relativeOrAbsolutePath}' berada di luar folder project aktif.`,
      );
    }

    const baseName = path.basename(candidate);
    if (
      baseName !== '.env.example' &&
      BLOCKED_BASENAME_PATTERNS.some((rx) => rx.test(baseName))
    ) {
      throw new Error(
        `Akses ditolak oleh PathSandbox: File sensitif '${baseName}' dilindungi dari pembacaan/edit otomatis AI.`,
      );
    }

    return candidate;
  }
}
