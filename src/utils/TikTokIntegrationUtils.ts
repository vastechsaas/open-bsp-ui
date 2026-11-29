export const TIKTOK_CONTEXT_KEY = "tiktok-oauth-context";
export type TikTokContext = {
  state: string;
  organizationId: string;
  userId: string;
  createdAt: number;
};
export function consumeTikTokContext(
  storage: Pick<Storage, "getItem" | "removeItem">,
  state: string,
  organizationId: string | null | undefined,
  userId: string | undefined,
  now = Date.now(),
): TikTokContext {
  const raw = storage.getItem(TIKTOK_CONTEXT_KEY);
  storage.removeItem(TIKTOK_CONTEXT_KEY);
  if (!raw) throw new Error("Missing TikTok connection context");
  const context = JSON.parse(raw) as TikTokContext;
  if (
    context.state !== state ||
    !organizationId ||
    context.organizationId !== organizationId ||
    !userId ||
    context.userId !== userId ||
    !Number.isFinite(context.createdAt) ||
    now - context.createdAt > 10 * 60 * 1000 ||
    context.createdAt > now
  )
    throw new Error("TikTok connection context expired or changed");
  return context;
}
