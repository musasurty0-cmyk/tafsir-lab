import { handle } from "@/lib/services/arabic-course/route";
import * as Learner from "@/lib/services/arabic-course/learner";
export const GET = handle((userId) => Learner.words(userId));
export const POST = handle((userId, body) => Learner.wordAction(userId, body));
