// Presentation only: never translate an extracted document into a published answer.
export function statusTone(state: string) {
  if (state === "published" || state === "succeeded") return "success";
  if (state === "draft" || state === "review") return "review";
  if (["extracting", "processing", "uploading", "queued"].includes(state))
    return "processing";
  if (state === "failed") return "error";
  return "neutral";
}
