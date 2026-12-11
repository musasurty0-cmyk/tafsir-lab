import { handle } from "@/lib/services/arabic-course/route";
import * as Review from "@/lib/services/arabic-course/review";
export const POST = handle((userId, body) => Review.start(userId, body));
