import { handle } from "@/lib/services/arabic-course/route";
import * as Review from "@/lib/services/arabic-course/review";
export const POST = handle((userId, body) => Review.finish(userId, String((body as { sessionId?: string } | null)?.sessionId ?? "")));
