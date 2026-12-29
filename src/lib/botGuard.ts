/**
 * A light bot check shared by the project form and the newsletter box.
 *
 * - TRAP_FIELD is a hidden input that people never see, so it stays empty.
 *   Bots that fill every field fill it too.
 * - TIME_FIELD carries how many milliseconds passed between the form
 *   appearing and being sent. People take longer than MIN_FILL_MS; scripts
 *   that post straight to the API send nothing here at all.
 *
 * Entries that fail are answered with a normal "ok" so bots don't learn
 * what tripped them, but nothing is saved or emailed.
 */
export const TRAP_FIELD = "_hp";
export const TIME_FIELD = "_t";
export const MIN_FILL_MS = 3000;

export function looksLikeBot(body: unknown): boolean {
  if (!body || typeof body !== "object") return true;
  const fields = body as Record<string, unknown>;

  const trap = fields[TRAP_FIELD];
  if (typeof trap === "string" && trap.trim() !== "") return true;

  const elapsed = Number(fields[TIME_FIELD]);
  if (!Number.isFinite(elapsed) || elapsed < MIN_FILL_MS) return true;

  return false;
}
