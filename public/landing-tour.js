/* Tafsir Lab · the features tour.

   Every feature, one at a time, in the order a study session meets them. The
   clips and pictures are the real app, recorded in a demo workspace; nothing
   here describes a feature the app does not have. Opened by any element with
   data-tour (its value names the chapter to start on), and by a link to
   #tour or #tour-<chapter>. Arrows, the keyboard and a swipe move through it;
   Escape closes it. */
(() => {
  const CHAPTERS = [
    {
      id: "mushaf", kicker: "The Mushaf",
      title: "The Madinah Mushaf, in your own hand.",
      lede: "Every page of the Madinah Mushaf, set in the King Fahd Complex’s own page fonts. Press Study and write on it like paper.",
      points: [
        "All 604 pages, line for line as printed, turned page by page through each sūrah.",
        "A pen that answers to pressure, a highlighter, arrows, an eraser, and a lasso to pick up ink and move it.",
        "Apple Pencil, any stylus or a mouse. A finger moves the page.",
        "Text boxes anywhere, for the thought that needs more than a scribble.",
        "Saved as you write, and there on every device you sign in to.",
      ],
      img: "mushaf", w: 1520, h: 660, vid: "draw", vw: 1280, vh: 694,
      alt: "Al-Fātiḥah in Study mode: the pen underlines āyah 2, circles iyyāka, highlights āyah 5, draws an arrow and types a note.",
    },
    {
      id: "ayah", kicker: "Āyah and word notes",
      title: "Every āyah and every word has its own space.",
      lede: "Tap an āyah’s number or any word and a note space opens for just that one, with its own ink and its own text.",
      points: [
        "In page keeps the Mushaf around it. Āyah alone lifts it out with its translation, for writing at length.",
        "What you write stays tied to that āyah or word, and the page shows where your notes are.",
        "Link one āyah to another, and the number of connections sits beside it.",
      ],
      img: "ayah", w: 1600, h: 855,
      alt: "The note space for āyah 1:2, with In page and Āyah alone, and a typed note beside the āyah.",
    },
    {
      id: "sections", kicker: "Sections",
      title: "Group āyāt into sections.",
      lede: "Drag across the āyāt that belong together, name the section and give it a colour. It becomes a place for notes of its own.",
      points: [
        "Its own notes and ink, alongside each āyah’s.",
        "Tinted on the page while you study, and out of the way while you read.",
        "Tap inside one and choose what you meant: the word, the āyah, or the section.",
        "Every section in a sūrah, found by name or verse, with Ctrl X.",
      ],
      img: "selection", w: 1600, h: 800, vid: "naba-section", vw: 900, vh: 640,
      alt: "On Sūrat al-Nabaʾ, a tap inside the section an-Nabaʾ 4 to 5 asks which to open: this word, āyah 4, or the section.",
    },
    {
      id: "notes", kicker: "Notes",
      title: "Notes that know the Qurʾān.",
      lede: "Each page of a sūrah has its own document: headings, lists, tasks, toggles, tables and quotes. Type / for everything.",
      points: [
        "/ayah brings in any verse or range in Uthmani script, with its translation.",
        "/tafsir quotes the commentary on a verse from any source in the library, or by name: /tabari, /qurtubi, /saadi.",
        "/link connects two passages of the Qurʾān, so a theme can be followed across sūrahs.",
        "Arabic lines run right to left and English left to right, in the same note.",
        "Paste from OneNote and it is tidied. Download any page as Markdown.",
      ],
      img: "slash", w: 1600, h: 833, vid: "notes", vw: 1200, vh: 666,
      alt: "Typing /ayah 1:5 in a note brings in the āyah in Uthmani script with its translation.",
    },
    {
      id: "tafsir", kicker: "Tafsīr",
      title: "116 tafāsīr, beside the verse.",
      lede: "Open the drawer on any āyah: al-Ṭabarī, al-Qurṭubī, Ibn Kathīr, al-Saʿdī and many more, in 33 languages.",
      points: [
        "The commentary, word by word meanings, and the sūrah’s background, in one place.",
        "Embed the passage you select, or the whole tafsīr, into your notes with its source.",
        "Change language or source without losing your place.",
      ],
      img: "tafsir", w: 1600, h: 1000, vid: "tafsir", vw: 1280, vh: 800,
      alt: "The tafsīr drawer open beside a note, showing Ibn Kathīr on al-Fātiḥah with tabs for commentary, word by word and sūrah info.",
    },
    {
      id: "qiraat", kicker: "Qirāʾāt",
      title: "The ten readings, side by side.",
      lede: "Type /qiraat on an āyah and its readings appear as cards, one for each reader, with the words that differ from Ḥafṣ marked.",
      points: [
        "Where a reader’s two narrators differ, each has a card.",
        "Add any reading to your notes with a tap.",
        "Readings from Quranpedia.",
      ],
      img: "qiraat", w: 1600, h: 938, vid: "qiraat", vw: 1200, vh: 704,
      alt: "Typing /qiraat 1:4 opens the ten readings as cards, with Nāfiʿ’s reading malik marked where it differs from Ḥafṣ.",
    },
    {
      id: "split", kicker: "Split view",
      title: "Notes and Mushaf, side by side.",
      lede: "Write on the left while the page stays open on the right.",
      points: [
        "Tap an āyah in one and the other finds it.",
        "Notes, Mushaf, Split and Board are one tap apart, from the bar at the top.",
      ],
      img: "split", w: 1600, h: 1000, vid: "split", vw: 1280, vh: 800,
      alt: "Split opens the Mushaf page beside a note on the names of al-Fātiḥah.",
    },
    {
      id: "boards", kicker: "Boards",
      title: "A whiteboard for every page.",
      lede: "An open canvas for a week’s lesson or a map of a theme. Bring in āyāt and tafsīr, write around them, draw the connections.",
      points: [
        "Text boxes take /ayah and /tafsir, the same as your notes.",
        "Import a PDF or an image to write over. It stays on your device.",
        "Lab AI can lay an answer out on the board as a mind map.",
      ],
      img: "board", w: 1600, h: 783, vid: "board", vw: 1200, vh: 588,
      alt: "On a board: a title, āyah 1:6 brought in with /ayah, a typed note, and an arrow drawn to it.",
    },
    {
      id: "ai", kicker: "Lab AI",
      title: "Ask, and see the sources.",
      lede: "Lab AI answers from the classical tafsīr in the library, and what it says carries a numbered source you can open.",
      points: [
        "It will not tell you what a named scholar held unless that scholar’s text is in front of it.",
        "It cannot use the web, and you can narrow it to the sources you choose.",
        "Ask from inside any page, or from its own screen.",
      ],
      img: "ai", w: 1600, h: 741,
      alt: "Lab AI answering a question about iyyāka naʿbudu after searching twelve sources, with numbered citations.",
    },
    {
      id: "listen", kicker: "Recitation",
      title: "Listen while you study.",
      lede: "Play the whole sūrah or a single āyah, from the reciter you choose, without leaving the page.",
      points: [
        "The whole sūrah or one āyah.",
        "A choice of reciters.",
      ],
      img: "recite", w: 1480, h: 840, vid: "recite", vw: 1100, vh: 624,
      alt: "The recitation player opening on al-Fātiḥah and playing the whole sūrah, with a choice of reciter.",
    },
    {
      id: "library", kicker: "Library, in preview",
      title: "Whole books of tafsīr, read aloud.",
      lede: "Read a tafsīr sūrah by sūrah. al-Muyassar and al-Mukhtaṣar are read aloud, and the commentary lights up word by word with the voice.",
      points: [
        "al-Muyassar, 67 hours. al-Mukhtaṣar, 58 hours, used with Markaz Tafsīr’s permission.",
        "English under the reading: Saheeh International for the āyāt, and a machine translation of the commentary, labelled as one.",
        "al-Saʿdī and al-Jalālayn to read, and more sūrahs read aloud as their timings are finished.",
      ],
      img: "library", w: 1600, h: 1636,
      alt: "al-Muyassar on Sūrat al-Qadr, playing, with the āyah and its English shown under the reading.",
    },
    {
      id: "together", kicker: "Study together",
      title: "Study with your circle.",
      lede: "A workspace can be yours alone, or shared with a halaqa or a class.",
      points: [
        "Invite people with a code.",
        "See each other’s cursors and ink as they happen.",
        "Owners, admins and members, each with what they may do.",
        "One Mushaf for each sūrah, whichever of its pages it is opened from.",
      ],
      panel: "together",
    },
    {
      id: "progress", kicker: "Progress",
      title: "See your study add up.",
      lede: "Counted from what you actually wrote: reflections, sūrahs and pages covered, a calendar of the days you studied, and your streak.",
      points: [
        "A daily goal, and a streak that survives a late night.",
        "Mark āyāt as studied, for yourself or for your group.",
        "Friends and a leaderboard, if you want them.",
      ],
      img: "analytics", w: 1600, h: 1000,
      alt: "The analytics screen: reflections captured, sūrahs and pages covered, a calendar, and the daily goal and streak.",
    },
    {
      id: "arabic", kicker: "Arabic",
      title: "Arabic, as you learn it.",
      lede: "An Arabic study workspace holds your course’s vocabulary and practises it with you. On the Mushaf, the words you know are coloured.",
      points: [
        "Lessons and cards from your course, practised as flashcards.",
        "Tap a word for its analysis.",
      ],
      panel: "arabic",
    },
    {
      id: "books", kicker: "Books and ḥadīth",
      title: "Books and ḥadīth, with the same tools.",
      lede: "Study a matn as its PDF with notes and ink around it, from your own shelf or ours, or an-Nawawī’s Forty, each ḥadīth a page of its own.",
      points: [],
      panel: "books",
    },
    {
      id: "everywhere", kicker: "Everywhere",
      title: "On your iPad, phone and computer.",
      lede: "The same workspace wherever you sign in.",
      points: [
        "Made for Apple Pencil on iPad.",
        "Phone layouts that fit the page.",
        "Light and dark.",
        "Ink that has not reached the server yet is kept on the device and sent as soon as it can be.",
      ],
      panel: "everywhere",
    },
    {
      id: "free", kicker: "Free",
      title: "Free, for everyone, for good.",
      lede: "There is no paid tier and nothing held back. Every feature on this tour is open to everyone.",
      points: [],
      panel: "free",
    },
  ];

  const PANELS = {
    together: `<div class="tp-together" aria-hidden="true">
        <div class="tp-live"><i></i>Live</div>
        <div class="tp-people"><span>A</span><span>M</span><span>S</span><span>Y</span></div>
        <p>Everyone on the page, as it happens.</p>
      </div>`,
    arabic: `<div class="tp-arabic" aria-hidden="true">
        <p lang="ar" dir="rtl"><span class="w-known">ٱلۡحَمۡدُ</span> <span class="w-known">لِلَّهِ</span> <span class="w-almost">رَبِّ</span> <span class="w-learning">ٱلۡعَٰلَمِينَ</span></p>
        <p class="tile-legend"><span><i style="background:var(--known)"></i>Learnt</span><span><i style="background:var(--almost)"></i>Almost</span><span><i style="background:var(--learning)"></i>Learning</span></p>
      </div>`,
    books: `<div class="tp-books" aria-hidden="true">
        <div class="tp-book"><b>Matn</b><span>Your PDF, with notes and ink around it</span></div>
        <div class="tp-book"><b>al-Arbaʿūn al-Nawawiyyah</b><span>An-Nawawī’s Forty, a page for each ḥadīth</span></div>
      </div>`,
    everywhere: `<div class="tp-devices" aria-hidden="true"><span class="tp-ipad"></span><span class="tp-phone"></span><span class="tp-laptop"></span></div>`,
    free: `<div class="tp-free"><p class="tp-free-n">£0</p><p>for everything, always</p><a href="#" class="btn btn-lg js-beta-gate">Open Tafsir Lab</a></div>`,
  };

  const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const ease = "cubic-bezier(0.32, 0.72, 0, 1)";

  let root, stage, bar, count, chips, prevBtn, nextBtn, idx = 0, opener = null, open = false;

  function build() {
    root = document.createElement("div");
    root.className = "tour";
    root.id = "tour";
    root.hidden = true;
    root.setAttribute("role", "dialog");
    root.setAttribute("aria-modal", "true");
    root.setAttribute("aria-label", "Every feature of Tafsir Lab");
    root.innerHTML = `
      <div class="tour-top">
        <span class="brand"><span class="mark" aria-hidden="true">T</span><span class="brand-word">Every feature</span></span>
        <span class="tour-count" aria-live="polite"></span>
        <button class="tour-close" type="button" aria-label="Close the tour">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>
        </button>
      </div>
      <div class="tour-bar" aria-hidden="true"><i></i></div>
      <div class="tour-stage"></div>
      <div class="tour-foot">
        <button class="tour-prev" type="button">Previous</button>
        <div class="tour-chips" role="tablist" aria-label="Features">${CHAPTERS.map((c, i) =>
          `<button type="button" role="tab" data-i="${i}">${esc(c.kicker)}</button>`).join("")}</div>
        <button class="btn tour-next" type="button"></button>
      </div>`;
    document.body.appendChild(root);
    stage = root.querySelector(".tour-stage");
    bar = root.querySelector(".tour-bar i");
    count = root.querySelector(".tour-count");
    chips = [...root.querySelectorAll(".tour-chips button")];
    prevBtn = root.querySelector(".tour-prev");
    nextBtn = root.querySelector(".tour-next");

    root.querySelector(".tour-close").addEventListener("click", close);
    prevBtn.addEventListener("click", () => go(idx - 1));
    nextBtn.addEventListener("click", () => (idx === CHAPTERS.length - 1 ? close() : go(idx + 1)));
    chips.forEach((b) => b.addEventListener("click", () => go(+b.dataset.i)));

    // A swipe moves through the tour on a touch screen.
    let sx = null, sy = null;
    stage.addEventListener("pointerdown", (e) => { if (e.pointerType !== "mouse") { sx = e.clientX; sy = e.clientY; } });
    stage.addEventListener("pointerup", (e) => {
      if (sx == null) return;
      const dx = e.clientX - sx, dy = e.clientY - sy; sx = sy = null;
      if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.4) go(idx + (dx < 0 ? 1 : -1));
    });
  }

  function slideHTML(c) {
    /* A feature that can be shown working is a short silent loop of the app,
       with its last frame as the poster; the rest are still screens. */
    const visual = c.vid
      ? `<figure class="tour-shot"><video src="/features/clips/${c.vid}.mp4" poster="/features/clips/${c.vid}.webp" width="${c.vw}" height="${c.vh}" muted loop playsinline autoplay preload="auto" aria-label="${esc(c.alt)}"></video></figure>`
      : c.img
      ? `<figure class="tour-shot"><img src="/features/${c.img}.webp" width="${c.w}" height="${c.h}" alt="${esc(c.alt)}" decoding="async"></figure>`
      : `<div class="tour-panel tour-panel-${c.panel}">${PANELS[c.panel] || ""}</div>`;
    return `
      <article class="tour-slide${c.img ? "" : " tour-slide-panel"}">
        <div class="tour-copy">
          <p class="tour-kicker">${esc(c.kicker)}</p>
          <h2 class="tour-title">${esc(c.title)}</h2>
          <p class="tour-lede">${esc(c.lede)}</p>
          ${c.points.length ? `<ul class="tour-points">${c.points.map((p) => `<li>${esc(p)}</li>`).join("")}</ul>` : ""}
        </div>
        ${visual}
      </article>`;
  }

  function render(dir) {
    const c = CHAPTERS[idx];
    const old = stage.firstElementChild;
    const wrap = document.createElement("div");
    wrap.innerHTML = slideHTML(c);
    const next = wrap.firstElementChild;
    stage.appendChild(next);

    if (old) {
      old.classList.add("is-leaving");
      old.animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: `translateX(${dir * -36}px)` }],
        { duration: 260, easing: ease, fill: "forwards" }).onfinish = () => old.remove();
      const copy = next.querySelector(".tour-copy"), vis = next.querySelector(".tour-shot, .tour-panel");
      copy.animate([{ opacity: 0, transform: `translateX(${dir * 44}px)` }, { opacity: 1, transform: "none" }],
        { duration: 520, easing: ease, delay: 60, fill: "backwards" });
      vis?.animate([{ opacity: 0, transform: `translateX(${dir * 70}px) scale(0.97)` }, { opacity: 1, transform: "none" }],
        { duration: 620, easing: ease, delay: 120, fill: "backwards" });
    }
    stage.scrollTop = 0;

    count.textContent = `${idx + 1} of ${CHAPTERS.length}`;
    bar.style.transform = `scaleX(${(idx + 1) / CHAPTERS.length})`;
    chips.forEach((b, i) => b.setAttribute("aria-selected", i === idx ? "true" : "false"));
    chips[idx].scrollIntoView({ block: "nearest", inline: "center", behavior: old ? "smooth" : "auto" });
    prevBtn.disabled = idx === 0;
    nextBtn.textContent = idx === CHAPTERS.length - 1 ? "Done" : `Next: ${CHAPTERS[idx + 1].kicker}`;
    history.replaceState(null, "", `#tour-${c.id}`);

    // The next picture is fetched while this one is read.
    const n = CHAPTERS[idx + 1];
    if (n?.vid) { const im = new Image(); im.src = `/features/clips/${n.vid}.webp`; }
    else if (n?.img) { const im = new Image(); im.src = `/features/${n.img}.webp`; }
  }

  function go(i) {
    if (i < 0 || i >= CHAPTERS.length || i === idx) return;
    const dir = i > idx ? 1 : -1;
    idx = i;
    render(dir);
  }

  function show(id, from) {
    if (!root) build();
    opener = from || null;
    const i = CHAPTERS.findIndex((c) => c.id === id);
    idx = i >= 0 ? i : 0;
    stage.innerHTML = "";
    root.hidden = false;
    open = true;
    document.documentElement.classList.add("tour-open");
    render(1);
    root.animate([{ opacity: 0, transform: "translateY(18px) scale(0.985)" }, { opacity: 1, transform: "none" }],
      { duration: 420, easing: ease });
    setTimeout(() => nextBtn.focus({ preventScroll: true }), 60);
  }

  function close() {
    if (!open) return;
    open = false;
    const a = root.animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateY(12px) scale(0.99)" }],
      { duration: 220, easing: ease, fill: "forwards" });
    a.onfinish = () => { root.hidden = true; a.cancel(); };
    document.documentElement.classList.remove("tour-open");
    history.replaceState(null, "", location.pathname + location.search);
    opener?.focus?.({ preventScroll: true });
  }

  document.addEventListener("click", (e) => {
    const t = e.target.closest("[data-tour]");
    if (t) { e.preventDefault(); show(t.dataset.tour, t); }
  });
  document.addEventListener("keydown", (e) => {
    if (!open) return;
    if (e.key === "Escape") { e.preventDefault(); close(); }
    else if (e.key === "ArrowRight") { e.preventDefault(); go(idx + 1); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); go(idx - 1); }
  });

  /* The tiles' clips play only while they are on screen, and load only when
     they first come near it. */
  const vids = document.querySelectorAll("video[data-inview]");
  if (vids.length && "IntersectionObserver" in window) {
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        const v = e.target;
        if (e.isIntersecting) { v.play().catch(() => {}); }
        else if (!v.paused) v.pause();
      }
    }, { threshold: 0.35 });
    vids.forEach((v) => io.observe(v));
  }

  const m = location.hash.match(/^#tour(?:-([a-z]+))?$/);
  if (m) show(m[1] || "mushaf");
})();
