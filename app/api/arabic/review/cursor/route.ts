import { handle } from "@/lib/services/arabic-course/route";
import * as Review from "@/lib/services/arabic-course/review";
export const POST = handle((userId, body) => {
  const b = (body ?? {}) as { sessionId?: string; cursor?: number; direction?: string };
  return Review.setCursor(userId, String(b.sessionId ?? ""), Number(b.cursor ?? 0), b.direction);
});
