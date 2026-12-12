import { handle } from "@/lib/services/arabic-course/route";
import * as Dict from "@/lib/services/arabic-course/dictionary";
export const GET = handle(() => Dict.searchIndex());
