"use client";

/** How Lab AI works and what its limits are, opened from its header. */
import { ANSWERS_A_DAY, ASKS_PER_HOUR, KEEP_CHATS, QAF_SEARCHES_A_WEEK } from "@/lib/lab-limits";

export default function LabAbout({ onDone }: { onDone: () => void }) {
  return (
    <section className="lab-about" aria-label="How Lab AI works">
      <h2>How Lab AI works.</h2>
      <p>
        Ask about any subject, whatever page is open: Qur&rsquo;an, hadith,
        fiqh, belief, history, Arabic. It searches Qaf, a library of over 8,000
        books, and reads the closest passages by classical scholars, or by later
        ones for something modern. For a verse it also reads the tafsīr in
        Tafsir Lab. An AI model then writes the answer from them.
      </p>

      <h3>Your page</h3>
      <p>
        Tell it to change the notes you have open, or name another page:
        &ldquo;make every āyah a card, keep the headings, delete everything
        else&rdquo;. It can add āyah cards, remove, move, and make headings. It
        shows you the change first, and it never rewrites your words. From an
        answer you can add its āyāt, tafsīr and passages as cards. What the AI
        wrote itself is never put in your notes.
      </p>

      <h3>Limits</h3>
      <dl>
        <div><dt>Answers a day, shared by everyone</dt><dd>About {ANSWERS_A_DAY}</dd></div>
        <div><dt>Questions an hour, for you</dt><dd>{ASKS_PER_HOUR}</dd></div>
        <div><dt>Book searches a week, shared by everyone</dt><dd>{QAF_SEARCHES_A_WEEK.toLocaleString("en-GB")}</dd></div>
      </dl>
      <p>
        It can write about one long answer a minute, so a second question may
        have to wait. When the answers run out it shows you the passages instead
        and says when to come back.
      </p>

      <h3>Check it</h3>
      <p>
        It can misread a passage. Open a source to see the Arabic and the printed
        page. A passage is one scholar&rsquo;s view, not a fatwa.
      </p>

      <h3>Your notes</h3>
      <p>
        They are read only when you ask about them, and never sent to Qaf. To
        answer, they are sent to the AI model. Your last {KEEP_CHATS} chats are
        kept on this device only.
      </p>
      <button type="button" className="lab-act-apply" onClick={onDone}>Done</button>
    </section>
  );
}
