import { handle } from "@/lib/services/arabic-course/route";
import * as Dict from "@/lib/services/arabic-course/dictionary";
/** A root's verbs and nouns for the dictionary's entry view (?r=كتب). */
export const GET = handle((userId, _b, _p, req) => Dict.rootFamily(userId, new URL(req.url).searchParams.get("r") ?? ""));
