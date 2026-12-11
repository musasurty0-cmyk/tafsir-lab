import { handle } from "@/lib/services/arabic-course/route";
import * as Learner from "@/lib/services/arabic-course/learner";
export const GET = handle((userId) => Learner.settings(userId));
export const PUT = handle((userId, body) => Learner.saveSettings(userId, body));
