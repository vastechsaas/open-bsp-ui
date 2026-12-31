export type SourceSelection = {
  revision: number;
  mode: "all" | "selected";
  entry_ids: string[];
  document_ids: string[];
};

export function parseSourceSelection(value: unknown): SourceSelection {
  if (!value || typeof value !== "object") throw Error("Invalid selection");
  const row = value as Record<string, unknown>;
  const ids = (input: unknown, limit: number): string[] => {
    if (
      !Array.isArray(input) ||
      input.length > limit ||
      !input.every((v) => typeof v === "string")
    )
      throw Error("Invalid sources");
    return [...new Set(input)];
  };
  if (
    !Number.isInteger(row.revision) ||
    Number(row.revision) < 0 ||
    !["all", "selected"].includes(String(row.mode))
  )
    throw Error("Invalid selection");
  return {
    revision: Number(row.revision),
    mode: row.mode as SourceSelection["mode"],
    entry_ids: ids(row.entry_ids, 500),
    document_ids: ids(row.document_ids, 100),
  };
}

export function toggleSource(ids: string[], id: string, limit: number) {
  if (ids.includes(id)) return ids.filter((v) => v !== id);
  if (ids.length >= limit) throw Error("Selection limit reached");
  return [...ids, id];
}
