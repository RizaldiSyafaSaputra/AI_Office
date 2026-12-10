import type {
  AgentProfile,
  AgentVisualState,
  OfficeZoneTarget,
} from '@office/contracts';
import { generateText, type CoreTool } from 'ai';
import { TokenBudgetGuard } from '../guards/TokenBudgetGuard';
import { composeAgentSystemPrompt } from '../prompts/PromptComposer';
import { ProviderRegistry } from '../providers/ProviderRegistry';

export interface AgentExecutionHooks {
  onVisualStateChange?: (payload: {
    agentId: string;
    state: AgentVisualState;
    targetZone: OfficeZoneTarget;
    bubbleText?: string;
  }) => Promise<void> | void;
  onActivityLog?: (payload: {
    agentId: string;
    provider: string;
    model: string;
    actionType: string;
    message: string;
    inputTokens: number;
    outputTokens: number;
    cachedTokens: number;
  }) => Promise<void> | void;
}

export interface AgentRunContext {
  userPrompt: string;
  projectMemory?: string;
  repoMapSnippet?: string;
  tools?: Record<string, CoreTool>;
  budgetGuard?: TokenBudgetGuard;
  hooks?: AgentExecutionHooks;
}

/**
 * Kelas induk reusable untuk semua karyawan AI (Aria, Rian, Fira, Bima, maupun agent baru).
 * Menangani pemanggilan model modular, pencatatan token, dan sinyal animasi Phaser 3 secara otomatis.
 */
export abstract class BaseAgent {
  constructor(
    public readonly profile: AgentProfile,
    protected readonly providers: ProviderRegistry,
  ) {}

  protected abstract getRoleInstructions(): string;

  async run(ctx: AgentRunContext): Promise<{ text: string }> {
    ctx.budgetGuard?.assertWithinBudget();

    await ctx.hooks?.onVisualStateChange?.({
      agentId: this.profile.id,
      state: 'WORKING',
      targetZone: 'desk',
      bubbleText: `${this.profile.displayName} sedang memproses tugas...`,
    });

    const model = this.providers.resolveModel(
      this.profile.provider,
      this.profile.model,
    );

    const system = composeAgentSystemPrompt({
      agent: this.profile,
      roleInstructions: this.getRoleInstructions(),
      projectMemory: ctx.projectMemory,
      repoMapSnippet: ctx.repoMapSnippet,
    });

    const result = await generateText({
      model,
      system,
      prompt: ctx.userPrompt,
      temperature: this.profile.temperature,
      maxSteps: this.profile.maxSteps,
      tools: ctx.tools,
    });

    const inputTokens = result.usage?.promptTokens ?? 0;
    const outputTokens = result.usage?.completionTokens ?? 0;

    ctx.budgetGuard?.recordUsage({ inputTokens, outputTokens });

    await ctx.hooks?.onActivityLog?.({
      agentId: this.profile.id,
      provider: this.profile.provider,
      model: this.profile.model,
      actionType: 'GENERATE',
      message: result.text.slice(0, 500),
      inputTokens,
      outputTokens,
      cachedTokens: 0,
    });

    return { text: result.text };
  }
}
