import { getSession } from "@/lib/session";
import * as Review from "@/lib/services/arabic-course/review";
import * as Learner from "@/lib/services/arabic-course/learner";
import ReviewSession, { type SessionData } from "@/components/arabic-course/ReviewSession";
import ReviewStart from "@/components/arabic-course/ReviewStart";

export default async function ReviewPage({ searchParams }: { searchParams: Promise<{ start?: string }> }) {
  const { start } = await searchParams;
  const { userId } = await getSession();
  const sess = await Review.openSession(userId);
  const ws = await Learner.words(userId);
  if (sess && sess.items.some((x) => !x.graded)) {
    return <ReviewSession data={sess as unknown as SessionData} bookmarked={ws.filter((w) => w.bookmarked).map((w) => w.itemId)} />;
  }
  const [s, due, c] = await Promise.all([Learner.settings(userId), Learner.dueCount(userId), Learner.course(userId)]);
  const topics = new Map<number, number>();
  for (const w of ws) if (w.topic) topics.set(w.topic, (topics.get(w.topic) ?? 0) + 1);
  return <ReviewStart due={due} total={ws.length} bookmarked={ws.filter((w) => w.bookmarked).length} direction={s.prefs.reviewDirection} size={s.prefs.sessionSize}
    autoStart={start === "1"} nextLesson={c.state.next} topics={[...topics].sort((a, b) => a[0] - b[0]).map(([n, count]) => ({ n, count }))} />;
}
