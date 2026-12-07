/**
 * Ḥiṣn al-Muslim's occasions, in the book's order: waking, the toilet,
 * wuḍūʾ, the home, the masjid, ṣalāh, morning and evening, sleep, distress…
 * One duʿāʾ per occasion first. Read from hisnmuslim.com when opened.
 */

import Link from "next/link";

export interface Occasion { id: number; titleAr: string; titleEn: string; aimed: number; morningEvening: boolean }

export default function LitHisnIndex({ workspaceId, occasions, error }: { workspaceId: string; occasions: Occasion[]; error?: string }) {
  const base = `/workspaces/${workspaceId}/literacy/study`;
  const aimed = occasions.filter((o) => o.aimed > 0).length;
  return (
    <div className="lit-hisn">
      <h1 className="lit-h1">Ḥiṣn al-Muslim. <span className="lit-surah-ar" lang="ar" dir="rtl">حصن المسلم</span></h1>
      <p className="lit-lede">
        {occasions.length} occasions{aimed ? ` · ${aimed} with a duʿāʾ in your review` : ""}. Learn one duʿāʾ for an occasion first, and its meaning, before the next.
      </p>
      {error && <p className="lit-error" role="alert">{error}</p>}
      <ul className="lit-list lit-chapters">
        {occasions.map((o) => (
          <li key={o.id}>
            <Link href={o.morningEvening ? `${base}/adhkar` : `${base}/hisn/${o.id}`} className="lit-chapter lit-occasion" data-done={o.aimed ? "true" : undefined}>
              <span className="lit-chapter-t" lang="ar" dir="rtl">{o.titleAr}</span>
              <span className="lit-occasion-en">{o.id}. {o.titleEn}{o.aimed ? ` · ${o.aimed} in review` : ""}</span>
            </Link>
          </li>
        ))}
      </ul>
      <p className="lit-src lit-provenance">
        Ḥiṣn al-Muslim, by Saʿīd ibn ʿAlī al-Qaḥṭānī. Arabic and English read from hisnmuslim.com each time, not stored here. The morning and evening adhkār open the app’s own copy, with the Qurʾān in the King Fahd text.
      </p>
    </div>
  );
}
