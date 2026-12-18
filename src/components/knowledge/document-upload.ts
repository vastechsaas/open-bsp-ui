// Kept distinct from Documents.tsx for case-insensitive filesystems.
export const documentTypes = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  txt: "text/plain",
  md: "text/markdown",
} as const;
export async function uploadMetadata(file: File) {
  const extension = file.name.split(".").pop()?.toLowerCase();
  if (
    !extension ||
    !(extension in documentTypes) ||
    file.size < 1 ||
    file.size > 10485760
  )
    throw Error("invalid_file");
  const sha256 = Array.from(
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", await file.arrayBuffer()),
    ),
    (x) => x.toString(16).padStart(2, "0"),
  ).join("");
  return {
    extension: extension as keyof typeof documentTypes,
    bytes: file.size,
    sha256,
  };
}
export const documentBusy = (state?: string) =>
  state === "queued" || state === "extracting" || state === "processing";
