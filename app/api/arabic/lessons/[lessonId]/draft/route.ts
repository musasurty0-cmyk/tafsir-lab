import { handle } from "@/lib/services/arabic-course/route";
import * as Lesson from "@/lib/services/arabic-course/lesson";
export const POST = handle((userId, body, p) => Lesson.saveDraft(userId, p.lessonId, body));
