/**
 * Standard global Claude API list prices, USD per million tokens.
 * Source: Anthropic list-price card effective 9 November 2026 (base input and output only).
 * Cache writes, batch, and fast mode are not applied. An unknown model is not priced.
 */
const listPricePerMillion: Record<string, { input: number; output: number }> = {
  'claude-fable-5-2': { input: 8, output: 40 },
  'claude-opus-5-5': { input: 4, output: 20 },
  'claude-opus-5': { input: 5, output: 25 },
  'claude-opus-4-8': { input: 5, output: 25 },
  'claude-opus-4-7': { input: 5, output: 25 },
  'claude-opus-4-6': { input: 5, output: 25 },
  'claude-opus-4-5': { input: 5, output: 25 },
  'claude-sonnet-5-5': { input: 2, output: 10 },
  'claude-sonnet-5': { input: 2, output: 10 },
  'claude-sonnet-4-6': { input: 3, output: 15 },
  'claude-sonnet-4-5': { input: 3, output: 15 },
};

/** USD, or null when the model is missing or not in the list. */
export function estimateTokenCost(model: string | undefined, inputTokens: number, outputTokens: number): number | null {
  if (!model || !Number.isFinite(inputTokens) || !Number.isFinite(outputTokens)) return null;
  const price = Object.entries(listPricePerMillion).find(([name]) => model === name || model.startsWith(`${name}-`))?.[1];
  if (!price) return null;
  return (Math.max(0, inputTokens) * price.input + Math.max(0, outputTokens) * price.output) / 1_000_000;
}

export type SpendKind = 'reported' | 'estimated' | 'uncosted' | 'pre-model-crash';

export type RunSpend = { reportedUsd: number; estimatedUsd: number; countedUsd: number; kind: SpendKind };

/**
 * What one run contributes to the budget.
 * A crash before any model call (no cost and no tokens) counts 0.
 * A reported cost is used as-is. Otherwise tokens are priced from the list when the model is known.
 * Anything still unpriced uses `uncostedUsd`, which the CLI exposes as `--uncosted-run-cost` (default 0).
 */
export function countRunCost(input: {
  reasons: readonly string[];
  usage?: { costUsd?: number | undefined; inputTokens?: number | undefined; outputTokens?: number | undefined; model?: string | undefined } | undefined;
  uncostedUsd: number;
}): RunSpend {
  const usage = input.usage;
  const tokens = (usage?.inputTokens ?? 0) + (usage?.outputTokens ?? 0);
  const reported = typeof usage?.costUsd === 'number' && Number.isFinite(usage.costUsd) ? usage.costUsd : undefined;
  if (input.reasons.includes('agent_crash') && reported === undefined && tokens <= 0) {
    return { reportedUsd: 0, estimatedUsd: 0, countedUsd: 0, kind: 'pre-model-crash' };
  }
  if (reported !== undefined) return { reportedUsd: reported, estimatedUsd: 0, countedUsd: reported, kind: 'reported' };
  const estimated = tokens > 0 ? estimateTokenCost(usage?.model, usage?.inputTokens ?? 0, usage?.outputTokens ?? 0) : null;
  if (estimated !== null) return { reportedUsd: 0, estimatedUsd: estimated, countedUsd: estimated, kind: 'estimated' };
  return { reportedUsd: 0, estimatedUsd: 0, countedUsd: input.uncostedUsd, kind: 'uncosted' };
}
