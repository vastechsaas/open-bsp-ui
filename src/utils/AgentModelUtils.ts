export type AgentModelCost = {
  provider: string;
  product: string;
  effective_at: string;
  pricing: unknown;
};

/** Resolve the latest effective price, not future prices or stale historical rows. */
export function creditModelsFromCosts(
  rows: AgentModelCost[],
  now = Date.now(),
) {
  const latest = new Map<string, AgentModelCost>();
  for (const row of rows) {
    if (Date.parse(row.effective_at) > now) continue;
    const key = JSON.stringify([row.provider, row.product]);
    const previous = latest.get(key);
    if (
      !previous ||
      Date.parse(row.effective_at) > Date.parse(previous.effective_at)
    )
      latest.set(key, row);
  }
  const price = (row: AgentModelCost) => {
    const pricing = row.pricing as { input?: number } | null;
    return typeof pricing?.input === "number" ? pricing.input : 0;
  };
  const models: Record<string, string[]> = {};
  for (const row of [...latest.values()]
    .filter((r) => r.pricing !== null)
    .sort(
      (a, b) => price(a) - price(b) || a.product.localeCompare(b.product),
    )) {
    (models[row.provider] ??= []).push(row.product);
  }
  return models;
}
