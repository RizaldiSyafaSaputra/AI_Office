import { NextResponse } from 'next/server';

interface RawModelItem {
  id?: string;
  owned_by?: string;
  object?: string;
}

export interface DiscoveredProviderModel {
  id: string;
  ownedBy: string;
  isCombo: boolean;
}

function normalizeModelsEndpoint(baseUrl: string): string {
  const trimmed = baseUrl.trim().replace(/\/+$/, '');
  if (!trimmed) {
    throw new Error('Base URL tidak boleh kosong.');
  }
  const parsed = new URL(trimmed);
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Base URL harus diawali http:// atau https://');
  }
  if (trimmed.endsWith('/models')) return trimmed;
  return `${trimmed}/models`;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      baseUrl?: string;
      apiKey?: string;
    };

    const targetUrl = normalizeModelsEndpoint(
      body.baseUrl ?? 'http://localhost:20128/v1',
    );

    const headers: Record<string, string> = {
      Accept: 'application/json',
    };
    const key = body.apiKey?.trim();
    if (key) {
      headers.Authorization = `Bearer ${key}`;
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 6000);

    let res: Response;
    try {
      res = await fetch(targetUrl, {
        method: 'GET',
        headers,
        signal: controller.signal,
        cache: 'no-store',
      });
    } finally {
      clearTimeout(timeoutId);
    }

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      return NextResponse.json(
        {
          error: `Endpoint merespons HTTP ${res.status}. ${errText.slice(0, 140)}`,
        },
        { status: res.status },
      );
    }

    const json = (await res.json()) as {
      data?: RawModelItem[];
      models?: RawModelItem[];
    };

    const rawList = Array.isArray(json.data)
      ? json.data
      : Array.isArray(json.models)
        ? json.models
        : [];

    const discovered: DiscoveredProviderModel[] = rawList
      .filter((item): item is RawModelItem & { id: string } =>
        Boolean(item?.id && typeof item.id === 'string'),
      )
      .map((item) => {
        const id = item.id.trim();
        const ownedBy = (item.owned_by ?? '9router').trim();
        // Di 9Router, combo biasanya tidak punya prefix provider '/' atau owned_by === 'combo'
        const isCombo =
          ownedBy.toLowerCase().includes('combo') ||
          (!id.includes('/') && !id.startsWith('gpt-') && !id.startsWith('claude-') && !id.startsWith('gemini-'));
        return { id, ownedBy, isCombo };
      })
      .sort((a, b) => {
        if (a.isCombo !== b.isCombo) return a.isCombo ? -1 : 1;
        return a.id.localeCompare(b.id);
      });

    return NextResponse.json({
      endpoint: targetUrl,
      count: discovered.length,
      models: discovered,
    });
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    const rawMsg = err instanceof Error ? err.message : String(err);
    const friendly = isAbort
      ? 'Koneksi timeout (>6 detik). Pastikan 9Router Proxy sedang berjalan.'
      : rawMsg.includes('fetch failed') || rawMsg.includes('ECONNREFUSED')
        ? 'Tidak dapat terhubung ke 9Router lokal. Pastikan aplikasi 9Router Proxy sudah dijalankan.'
        : rawMsg;

    return NextResponse.json({ error: friendly }, { status: 502 });
  }
}
