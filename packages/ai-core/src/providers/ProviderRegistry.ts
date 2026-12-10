import { createGoogleGenerativeAI } from '@ai-sdk/google';
import type { AiProvider } from '@office/contracts';
import type { LanguageModelV1 } from 'ai';

export type ProviderFactoryFn = (modelId: string) => LanguageModelV1;

export interface ProviderRegistryOptions {
  googleApiKey?: string;
  customProviders?: Partial<Record<AiProvider, ProviderFactoryFn>>;
}

/**
 * Registry modular untuk memetakan (provider, model) -> Vercel AI SDK LanguageModel.
 * Default mendukung keluarga Google Gemini; untuk menambah OpenAI / Anthropic / Custom
 * cukup mendaftarkan factory adapter tanpa mengubah kode agent satu baris pun.
 */
export class ProviderRegistry {
  private readonly factories = new Map<AiProvider, ProviderFactoryFn>();

  constructor(options: ProviderRegistryOptions = {}) {
    const google = createGoogleGenerativeAI({
      apiKey:
        options.googleApiKey ?? process.env.GOOGLE_GENERATIVE_AI_API_KEY ?? '',
    });

    this.factories.set('google', (modelId: string) => google(modelId));

    if (options.customProviders) {
      for (const [provider, factory] of Object.entries(
        options.customProviders,
      ) as Array<[AiProvider, ProviderFactoryFn | undefined]>) {
        if (factory) {
          this.factories.set(provider, factory);
        }
      }
    }
  }

  registerProvider(provider: AiProvider, factory: ProviderFactoryFn): void {
    this.factories.set(provider, factory);
  }

  resolveModel(provider: AiProvider, modelId: string): LanguageModelV1 {
    const factory = this.factories.get(provider);
    if (!factory) {
      throw new Error(
        `Provider AI '${provider}' belum didaftarkan di ProviderRegistry. Tambahkan adapter di konfigurasi.`,
      );
    }
    return factory(modelId);
  }
}
