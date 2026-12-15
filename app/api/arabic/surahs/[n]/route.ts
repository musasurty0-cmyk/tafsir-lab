import { handle } from "@/lib/services/arabic-course/route";
import * as Surah from "@/lib/services/arabic-course/surah";
/** Finish a sūrah lesson: every word of the sūrah into the vocabulary. */
export const POST = handle((userId, _b, p) => Surah.complete(userId, Number(p.n)));
