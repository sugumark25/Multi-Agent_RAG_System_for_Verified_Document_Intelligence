export const friendly = (s) => String(s || "unknown").replaceAll("_", " ").replace(/\b\w/g, (c) => c.toUpperCase());
export const number = (v) => Number(v || 0).toLocaleString();
export const percent = (v) => Number.isFinite(Number(v)) ? Math.round(Math.max(0, Math.min(1, Number(v))) * 100) : 0;
export const latency = (v) => Number(v) >= 1000 ? (Number(v) / 1000).toFixed(2) + " s" : Math.round(Number(v) || 0) + " ms";
export function dateLabel(value, time = false) {
  if (!value) return "—";
  const normalized = typeof value === "string" && /^\d{4}-\d\d-\d\dT/.test(value) && !/Z$|[+-]\d\d:\d\d$/.test(value) ? value + "Z" : value;
  const d = new Date(normalized);
  return Number.isNaN(d.getTime()) ? "—" : d.toLocaleString(undefined, { month: "short", day: "numeric", year: "numeric", ...(time ? { hour: "numeric", minute: "2-digit" } : {}) });
}
export const initials = (name) => String(name || "User").trim().split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase()).join("");
export const isReady = (d) => d.status === "ready" && d.verification_status !== "integrity_failed";
export async function saveDocument(api, documentId, filename) {
  const blob = await api.documents.download(documentId);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename || "document.pdf";
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export const tone = (status) => {
  if (["verified", "ready", "integrity_verified", "pass", "available", "completed", "sent", "running"].includes(status)) return "green";
  if (["failed", "fail", "integrity_failed", "unavailable"].includes(status)) return "red";
  if (["unverified", "processing", "pending", "in_progress", "configured_not_tested", "not_configured"].includes(status)) return "amber";
  return "neutral";
};
export function buildQuery({ question, mode, selectedIds, chatId }) {
  const trimmed = question.trim();
  if (!trimmed || trimmed.length > 8000) throw new Error("Enter a question of 1–8,000 characters.");
  if (!["general", "document"].includes(mode)) throw new Error("Choose a chat mode.");
  const document_ids = mode === "document" ? [...new Set(selectedIds || [])] : [];
  if (mode === "document" && (document_ids.length === 0 || document_ids.length > 100)) throw new Error("Select 1–100 ready documents.");
  return { question: trimmed, mode, document_ids, ...(chatId ? { chat_id: chatId } : {}) };
}
