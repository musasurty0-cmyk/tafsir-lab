/**
 * What Lab AI can and cannot do in a day, in one place, so the panel that
 * explains the limits and the server that keeps them cannot disagree.
 *
 * Answers: Groq's free plan allows each model 100 requests a day (measured from
 * its headers, 27 Dec 2026). The planning goes to a small model and the answers
 * to the best one, so its hundred is the number to promise. A second model
 * steps in when the job that writes word meanings has left it any.
 */
export const ASKS_PER_HOUR = 20;
export const ANSWERS_A_DAY = 100;
export const QAF_SEARCHES_A_WEEK = 2500;
/** Chats kept, and answers in each, on this device only. */
export const KEEP_CHATS = 20;
export const KEEP_TURNS = 20;

/** "a minute", "15 minutes", "2 hours" */
export function waitText(seconds: number): string {
  const m = Math.ceil(seconds / 60);
  if (m <= 1) return "a minute";
  if (m < 60) return `${m} minutes`;
  const h = Math.round(m / 60);
  return h <= 1 ? "an hour" : `${h} hours`;
}
