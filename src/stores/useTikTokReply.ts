import { create } from "zustand";
// Ephemeral and explicitly scoped; never restore a public-reply target after login.
type Target = {
  organizationId: string;
  userId: string;
  conversationId: string;
  externalId: string;
};
export const useTikTokReply = create<{
  target: Target | null;
  setTarget: (target: Target | null) => void;
}>((set) => ({ target: null, setTarget: (target) => set({ target }) }));
