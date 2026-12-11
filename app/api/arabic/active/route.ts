import { handle } from "@/lib/services/arabic-course/route";
import * as Learner from "@/lib/services/arabic-course/learner";
export const POST = handle((userId, body) => Learner.heartbeat(userId, body));
