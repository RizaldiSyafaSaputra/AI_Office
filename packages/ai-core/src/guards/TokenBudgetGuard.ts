import { DEFAULT_MAX_TOKENS_PER_TASK } from '@office/contracts';

export class TokenBudgetExceededError extends Error {
  constructor(
    public readonly usedTokens: number,
    public readonly maxTokens: number,
  ) {
    super(
      `Kuota token tugas terlampaui (${usedTokens.toLocaleString()} / ${maxTokens.toLocaleString()} token). Eksekusi dihentikan otomatis demi keamanan biaya.`,
    );
    this.name = 'TokenBudgetExceededError';
  }
}

export interface TokenUsageSnapshot {
  inputTokens: number;
  outputTokens: number;
  cachedTokens: number;
  totalBillableTokens: number;
  remainingTokens: number;
}

export class TokenBudgetGuard {
  private inputTokens = 0;
  private outputTokens = 0;
  private cachedTokens = 0;

  constructor(
    private readonly maxTokens: number = DEFAULT_MAX_TOKENS_PER_TASK,
  ) {}

  recordUsage(usage: {
    inputTokens?: number;
    outputTokens?: number;
    cachedTokens?: number;
  }): TokenUsageSnapshot {
    this.inputTokens += usage.inputTokens ?? 0;
    this.outputTokens += usage.outputTokens ?? 0;
    this.cachedTokens += usage.cachedTokens ?? 0;

    return this.getSnapshot();
  }

  assertWithinBudget(): void {
    const snap = this.getSnapshot();
    if (snap.totalBillableTokens > this.maxTokens) {
      throw new TokenBudgetExceededError(
        snap.totalBillableTokens,
        this.maxTokens,
      );
    }
  }

  getSnapshot(): TokenUsageSnapshot {
    const totalBillableTokens = this.inputTokens + this.outputTokens;
    return {
      inputTokens: this.inputTokens,
      outputTokens: this.outputTokens,
      cachedTokens: this.cachedTokens,
      totalBillableTokens,
      remainingTokens: Math.max(0, this.maxTokens - totalBillableTokens),
    };
  }
}
