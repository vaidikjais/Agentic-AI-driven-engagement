// src/lib/contextBuilder.mjs
import { summarizer } from "./summarizer.mjs";

export async function buildContextBlock({
  recentMsgs = [],
  memories = [],
  summarizerInstance = summarizer,
  maxRaw = 8,
}) {
  // recentMsgs: array ordered by created_at asc
  const total = recentMsgs.length;
  const rawWindow = recentMsgs
    .slice(-maxRaw)
    .map((m) => `${m.role === "user" ? "user" : "assistant"}: ${m.text_masked}`)
    .join("\n");
  let olderSummary = "";
  if (total > maxRaw) {
    const older = recentMsgs
      .slice(0, -maxRaw)
      .map((m) => m.text_masked)
      .join("\n");
    try {
      olderSummary = await summarizerInstance.summarizeConversation({
        text: older,
      });
    } catch (e) {
      olderSummary = `Summary unavailable. ${older
        .split("\n")
        .slice(-3)
        .join(" / ")}`;
    }
  }
  const memoryText = (memories || [])
    .map((m) => {
      const p = m.payload || m;
      return `Memory: ${p.title || p.doc_id || "unknown"} — ${
        p.summary || p.content || ""
      }`;
    })
    .join("\n");

  const pieces = [];
  if (olderSummary)
    pieces.push(`Earlier conversation summary: ${olderSummary}`);
  if (memoryText) pieces.push(`Relevant memories:\n${memoryText}`);
  pieces.push(`Recent messages:\n${rawWindow}`);

  return pieces.join("\n\n");
}
