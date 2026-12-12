import { createAnthropic } from '@ai-sdk/anthropic';
import { createGoogleGenerativeAI } from '@ai-sdk/google';
import { createOpenAICompatible } from '@ai-sdk/openai-compatible';
import type { AiProvider, AiProviderSdkType } from '@office/contracts';
import type { LanguageModel } from 'ai';

export type ProviderFactoryFn = (modelId: string) => LanguageModel;

export interface DynamicProviderConfig {
  id: string;
  sdkType: AiProviderSdkType;
  baseUrl?: string | null;
  envKeyName: string;
  isEnabled?: boolean;
}

export interface ProviderRegistryOptions {
  googleApiKey?: string;
  customProviders?: Partial<Record<AiProvider, ProviderFactoryFn>>;
}

/**
 * Registry modular untuk memetakan (provider, model) -> Vercel AI SDK LanguageModel.
 * Mendukung Google Gemini, Anthropic Claude, serta seluruh provider OpenAI-Compatible
 * (DeepSeek, OpenAI/ChatGPT, OpenRouter, Groq, Ollama) secara dinamis dari Settings,
 * dengan API Key tetap tersimpan aman di environment variable Worker Lokal (.env).
 */
export class ProviderRegistry {
  private readonly factories = new Map<AiProvider, ProviderFactoryFn>();
  private readonly envKeyHints = new Map<AiProvider, string>();

  constructor(options: ProviderRegistryOptions = {}) {
    const googleKey =
      options.googleApiKey ?? process.env.GOOGLE_GENERATIVE_AI_API_KEY ?? '';
    const google = createGoogleGenerativeAI({ apiKey: googleKey });

    this.factories.set('google', (modelId: string) => google(modelId));
    this.envKeyHints.set('google', 'GOOGLE_GENERATIVE_AI_API_KEY');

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

  /**
   * Mendaftarkan/menyegarkan provider dinamis dari tabel `office_ai_providers`.
   * Nilai API key dibaca langsung dari `process.env[config.envKeyName]` di PC Worker.
   */
  registerDynamicProvider(config: DynamicProviderConfig): void {
    if (config.isEnabled === false) return;
    const envKeyName = config.envKeyName.trim();
    const apiKey = process.env[envKeyName]?.trim() ?? '';
    this.envKeyHints.set(config.id, envKeyName);

    if (config.sdkType === 'google') {
      const google = createGoogleGenerativeAI({
        apiKey: apiKey || process.env.GOOGLE_GENERATIVE_AI_API_KEY || '',
        baseURL: config.baseUrl || undefined,
      });
      this.factories.set(config.id, (modelId: string) => google(modelId));
      return;
    }

    if (config.sdkType === 'anthropic') {
      const anthropic = createAnthropic({
        apiKey,
        baseURL: config.baseUrl || undefined,
      });
      this.factories.set(config.id, (modelId: string) => anthropic(modelId));
      return;
    }

    // Default: OpenAI-Compatible (OpenAI, DeepSeek, OpenRouter, Groq, Ollama, dll.)
    const compat = createOpenAICompatible({
      name: config.id,
      apiKey,
      baseURL: config.baseUrl?.trim() || 'https://api.openai.com/v1',
    });
    this.factories.set(config.id, (modelId: string) =>
      compat.chatModel(modelId),
    );
  }

  syncDynamicProviders(configs: readonly DynamicProviderConfig[]): void {
    for (const cfg of configs) {
      this.registerDynamicProvider(cfg);
    }
  }

  resolveModel(provider: AiProvider, modelId: string): LanguageModel {
    const factory = this.factories.get(provider);
    if (!factory) {
      const expectedEnv = this.envKeyHints.get(provider);
      throw new Error(
        `Provider AI '${provider}' belum aktif di Worker.${expectedEnv ? ` Pastikan ${expectedEnv} sudah diisi di apps/worker/.env.` : ''}`,
      );
    }

    const envKeyName = this.envKeyHints.get(provider);
    if (envKeyName && !process.env[envKeyName]?.trim()) {
      throw new Error(
        `API Key '${envKeyName}' belum diisi di apps/worker/.env untuk provider '${provider}'.`,
      );
    }

    return factory(modelId);
  }
}
