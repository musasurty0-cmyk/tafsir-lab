import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { apiError } from "@/lib/api-errors";
import { db } from "@/lib/db";

/** Everything this learner has recorded in the Arabic course, as JSON. Only their own rows. */
export async function GET() {
  try {
    const { userId } = await getSession();
    const where = { userId };
    const [prefs, lessons, attempts, rules, words, cards, reviews, reading, bookmarks, activity] = await Promise.all([
      db.arPref.findUnique({ where }), db.arLessonProgress.findMany({ where }), db.arAttempt.findMany({ where }), db.arRuleProgress.findMany({ where }),
      db.arWord.findMany({ where }), db.arCard.findMany({ where }), db.arReview.findMany({ where }), db.arReading.findMany({ where }),
      db.arBookmark.findMany({ where }), db.arActivity.findMany({ where }),
    ]);
    const body = JSON.stringify({ format: "tafsirlab-arabic", version: 1, exportedAt: new Date().toISOString(), prefs, lessons, attempts, rules, words, cards, reviews, reading, bookmarks, activity }, null, 2);
    return new NextResponse(body, { headers: { "content-type": "application/json", "content-disposition": 'attachment; filename="tafsirlab-arabic.json"' } });
  } catch (e) { return apiError(e); }
}
