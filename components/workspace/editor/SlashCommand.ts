/**
 * SlashCommand — TipTap extension that fires a command palette when the
 * user types "/" at the start of a new block.
 *
 * Each command item is { title, description, icon, execute(editor, query) }.
 * The `execute` function is called when the user confirms an item; it
 * receives the full query string so it can extract params (e.g. a verse key).
 *
 * Uses @tiptap/suggestion for the ProseMirror plugin mechanics.
 * The React rendering (CommandList) is wired in PageEditor.tsx.
 */

import { Extension } from "@tiptap/core";
import Suggestion, { type SuggestionOptions } from "@tiptap/suggestion";
import type { Editor } from "@tiptap/core";
import { parseRange } from "@/lib/quran-search";

// ── Command descriptor ────────────────────────────────────────────────────

export interface SlashCommandItem {
  id:          string;
  title:       string;
  description: string;
  icon:        string;
  /** Aliases that also match (e.g. ["h1", "header"]) */
  aliases?:    string[];
  /** Tafsir commands: when NO verse key is typed, PageEditor opens a small
   *  verse picker defaulting to the surah being studied, instead of inserting
   *  1:1. When a key IS typed (e.g. "/tabari 23:2") it inserts directly. */
  isTafsir?:          boolean;
  /** Source slug for the block; undefined → resolve last-used drawer source. */
  tafsirSlug?:        string;
  tafsirSourceName?:  string;
  /**
   * Called when the user selects this command.
   * @param editor  the TipTap editor instance
   * @param range   the range currently occupied by the "/" trigger + query text
   * @param query   the raw query string after "/" (e.g. "ayah 2:255")
   */
  execute(editor: Editor, range: { from: number; to: number }, query: string): void;
}

// ── Tafsir shortcuts ──────────────────────────────────────────────────────
// "/saadi 2:255" → al-Saʿdī's commentary on 2:255, "/jalalayn 18:10" → the
// Jalālayn on 18:10, etc. Each inserts a tafsirBlock pre-set to that source;
// the block's own dropdown can still switch afterwards.

const TAFSIR_SHORTCUTS: {
  id: string; title: string; slug: string; sourceName: string; aliases?: string[];
}[] = [
  { id: "kathir",    title: "Ibn Kathīr",           slug: "ibn-kathir-en",                sourceName: "Ibn Kathīr (English)",      aliases: ["ibnkathir", "ibn"] },
  { id: "saadi",     title: "al-Saʿdī",             slug: "ar-tafsir-as-saadi",           sourceName: "Tafsir As-Saadi",           aliases: ["sadi", "sa'di"] },
  { id: "tabari",    title: "al-Ṭabarī",            slug: "ar-tafsir-al-tabari",          sourceName: "Tafsir al-Tabari" },
  { id: "qurtubi",   title: "al-Qurṭubī",           slug: "ar-tafseer-al-qurtubi",        sourceName: "Tafseer Al Qurtubi" },
  { id: "razi",      title: "al-Rāzī",              slug: "tafsir-al-razi",               sourceName: "Tafsir Al-Razi" },
  { id: "jalalayn",  title: "al-Jalālayn",          slug: "en-al-jalalayn",               sourceName: "Al-Jalalayn",               aliases: ["jalayn", "jalal"] },
  { id: "baghawi",   title: "al-Baghawī",           slug: "ar-tafsir-al-baghawi",         sourceName: "Tafseer Al-Baghawi" },
  { id: "muyassar",  title: "al-Muyassar",          slug: "ar-tafsir-muyassar",           sourceName: "Tafsir Muyassar" },
  { id: "mukhtasar", title: "al-Mukhtaṣar",         slug: "en-tafsir-al-mukhtasar",       sourceName: "English Al-Mukhtasar" },
  { id: "maarif",    title: "Maʿārif al-Qurʾān",    slug: "maarif-en",                    sourceName: "Maʿārif al-Qurʾān (English)" },
  { id: "tahrir",    title: "Ibn ʿĀshūr",           slug: "ar-tafseer-tahrir-al-tanwir",  sourceName: "Tafsir al-Tahrir wa al-Tanwir", aliases: ["ashur", "ibnashur"] },
  { id: "shawkani",  title: "al-Shawkānī",          slug: "fath-al-qadir-al-shawkani",    sourceName: "Fath Al-Qadir Al-Shawkani", aliases: ["fath"] },
  { id: "uthaymeen", title: "Ibn ʿUthaymīn",        slug: "tafsir-ibn-uthaymeen",         sourceName: "Tafsir Ibn Uthaymeen",      aliases: ["uthaymin", "othaimeen"] },
  { id: "kashshaf",  title: "al-Zamakhsharī",       slug: "al-kashshaf-al-zamakhshari",   sourceName: "Al-Kashshaf Al-Zamakhshari", aliases: ["zamakhshari"] },
  { id: "baydawi",   title: "al-Bayḍāwī",           slug: "tafsir-al-baydawi",            sourceName: "Tafsir Al-Baydawi",         aliases: ["baidawi"] },
];

/** Shared insert used by /tafsir and every scholar shortcut. */
function insertTafsirBlock(
  editor: Editor,
  range: { from: number; to: number },
  query: string,
  sourceSlug: string,
  sourceName: string,
): void {
  const parts    = query.trim().split(/\s+/);
  const rawKey   = parts.slice(1).join("").trim(); // "saadi 2:255" → "2:255"
  const verseKey = /^\d{1,3}:\d{1,3}$/.test(rawKey) ? rawKey : "1:1";

  editor
    .chain()
    .focus()
    .deleteRange(range)
    .insertContent([
      {
        type: "tafsirBlock",
        attrs: { verseKey, contentHtml: "", sourceName, sourceSlug },
      },
      { type: "paragraph" },
    ])
    .scrollIntoView()
    .run();
}

/** The ayahBlock node for one āyah, or for a selection when `to` passes `from`.
 *  The one place the block's attributes are spelled out, so the typed command
 *  and the search panel cannot insert two different shapes of the same thing. */
export function ayahBlockNode(surahNumber: number, ayahNumber: number, to?: number | null) {
  const endAyah = to != null && to > ayahNumber ? to : null;
  return {
    type: "ayahBlock",
    attrs: {
      verseKey: `${surahNumber}:${ayahNumber}`,
      surahNumber,
      ayahNumber,
      endAyah,
      arabicText:      "",   // fetched lazily by AyahBlockView
      translationText: "",
      showTranslation: true,
    },
  };
}

// ── Available commands ────────────────────────────────────────────────────

export function buildCommands(): SlashCommandItem[] {
  const tafsirShortcuts: SlashCommandItem[] = TAFSIR_SHORTCUTS.map((t) => ({
    id:               t.id,
    title:            `Tafsīr ${t.title}`,
    description:      `Pick a verse, or type /${t.id} 2:255`,
    icon:             "📚",
    aliases:          t.aliases,
    isTafsir:         true,
    tafsirSlug:       t.slug,
    tafsirSourceName: t.sourceName,
    execute(editor, range, query) {
      insertTafsirBlock(editor, range, query, t.slug, t.sourceName);
    },
  }));

  return [
    {
      /* Lists every command in THIS registry, so it cannot fall out of date:
         adding or removing a command above changes the help sheet with it.
         Rendered by SlashHelp, which listens for the event — the command runs
         inside ProseMirror and has no way to mount React UI itself. */
      id:          "help",
      title:       "All commands",
      description: "Everything you can add to a note",
      icon:        "❓",
      /* No "list" alias: it collided with Bullet list's, and help sits first
         in the registry so it won the tie — "/list" surfaced the help sheet
         above the actual list block. */
      aliases:     ["commands", "?"],
      execute(editor, range) {
        editor.chain().focus().deleteRange(range).run();
        if (typeof window !== "undefined") {
          window.dispatchEvent(new CustomEvent("tl:slash-help"));
        }
      },
    },
    {
      /* /link creates a permanent CONNECTION between two Quranic objects.
         Unlike /ayah it embeds nothing on its own — the editor card it leaves
         behind is a reference to a record that lives outside the document, so
         the same Connection is visible from both objects it joins. */
      id:          "link",
      title:       "Link Qur'anic passage",
      description: "Connect two passages of the Qur'an",
      icon:        "🔗",
      aliases:     ["connection", "munasabat", "munasaba", "relate"],
      execute() {
        /* Deliberately inert. The command needs the editor's source context
           and an async target search, so PageEditor intercepts it before
           execution — the same way /ayah without a reference is intercepted.
           Reaching here would mean that interception was bypassed. */
      },
    },
    {
      id:          "ayah",
      title:       "Ayah block",
      description: "A verse or a range: /a 2:255, /a 2:1-5",
      icon:        "📖",
      /* "a" is the short form, and exact, so it can never lose to a command
         that merely starts with an a. */
      aliases:     ["a", "verse", "quran", "ayat", "selection", "passage"],
      execute(editor, range, query) {
        // "a 2:1-5" → everything after the command word
        const arg = query.trim().split(/\s+/).slice(1).join(" ");
        let block;
        const run = parseRange(arg);
        if (run) {
          block = ayahBlockNode(run.surah, run.from, run.to);
        } else {
          const [surahStr, ayahStr] = (arg.replace(/\s+/g, "") || "1:1").split(":");
          block = ayahBlockNode(parseInt(surahStr, 10) || 1, parseInt(ayahStr, 10) || 1);
        }

        // Insert the ayah block AND a trailing paragraph in one transaction.
        // The trailing paragraph gives the editor a text-selection target after
        // the atom block so the cursor is never trapped.
        editor
          .chain()
          .focus()
          .deleteRange(range)
          .insertContent([
            block,
            // Empty paragraph — cursor lands here after insertion.
            { type: "paragraph" },
          ])
          .scrollIntoView()
          .run();
      },
    },
    {
      id:          "tafsir",
      title:       "Tafsir block",
      description: "Commentary on a verse, from any source",
      icon:        "📚",
      aliases:     ["commentary", "tafseer"],
      isTafsir:    true,   // tafsirSlug undefined → resolves last-used source
      execute(editor, range, query) {
        // Default to the source last chosen in the tafsir drawer; the block's
        // own dropdown can switch to any provisioned source afterwards.
        let sourceSlug = "ibn-kathir-en";
        try {
          const stored = localStorage.getItem("tl-tafsir-source");
          if (stored) sourceSlug = stored;
        } catch { /* SSR / private mode */ }
        insertTafsirBlock(editor, range, query, sourceSlug, "Tafsīr");
      },
    },
    {
      /* The āyah as each of the ten readers reads it, as cards to choose from.
         Intercepted by PageEditor and FreeTextBox (useQiraatPicker), the way
         /link is: the cards are a React overlay the command cannot mount. */
      id:          "qiraat",
      title:       "Qirāʾāt",
      description: "The ten readings of an āyah: /qiraat 2:9",
      icon:        "≋",
      aliases:     ["qirat", "qiraa", "qiraah", "readings", "ten", "riwayah", "rewayah", "warsh"],
      execute() { /* intercepted; see above */ },
    },
    {
      id:          "h1",
      title:       "Heading 1",
      description: "Large section heading",
      icon:        "H₁",
      aliases:     ["heading", "title"],
      execute(editor, range) {
        editor.chain().focus().deleteRange(range).setNode("heading", { level: 1 }).run();
      },
    },
    {
      id:          "h2",
      title:       "Heading 2",
      description: "Medium sub-heading",
      icon:        "H₂",
      aliases:     ["subheading"],
      execute(editor, range) {
        editor.chain().focus().deleteRange(range).setNode("heading", { level: 2 }).run();
      },
    },
    {
      id:          "h3",
      title:       "Heading 3",
      description: "Small heading",
      icon:        "H₃",
      aliases:     ["subheading"],
      execute(editor, range) {
        editor.chain().focus().deleteRange(range).setNode("heading", { level: 3 }).run();
      },
    },
    {
      id:          "quote",
      title:       "Quote",
      description: "Block quotation",
      icon:        "❝",
      aliases:     ["blockquote"],
      execute(editor, range) {
        editor.chain().focus().deleteRange(range).setBlockquote().run();
      },
    },
    {
      id:          "bullet",
      title:       "Bullet list",
      description: "Unordered list",
      icon:        "•",
      aliases:     ["list", "ul"],
      execute(editor, range) {
        editor.chain().focus().deleteRange(range).toggleBulletList().run();
      },
    },
    {
      id:          "numbered",
      title:       "Numbered list",
      description: "Ordered list",
      icon:        "1.",
      aliases:     ["ordered", "ol", "number"],
      execute(editor, range) {
        editor.chain().focus().deleteRange(range).toggleOrderedList().run();
      },
    },
    {
      id:          "task",
      title:       "Task list",
      description: "Checklist with tickable items",
      icon:        "☑",
      aliases:     ["todo", "checkbox", "checklist", "check"],
      execute(editor, range) {
        editor.chain().focus().deleteRange(range).toggleTaskList().run();
      },
    },
    {
      id:          "code",
      title:       "Code block",
      description: "Monospaced block",
      icon:        "</>",
      aliases:     ["codeblock", "pre", "snippet"],
      execute(editor, range) {
        editor.chain().focus().deleteRange(range).toggleCodeBlock().run();
      },
    },
    {
      id:          "toggle",
      title:       "Toggle list",
      description: "A section you can fold away",
      icon:        "▸",
      aliases:     ["collapse", "fold", "details", "dropdown"],
      execute(editor, range) {
        editor.chain().focus().deleteRange(range).setToggleList().run();
      },
    },
    {
      /* The Table extensions were fully installed and configured (resizable
         columns, every mark) but no command inserted one — the feature was
         unreachable except by pasting. Found when the fuzzy-filter test typed
         "tabel" and got nothing back. */
      id:          "table",
      title:       "Table",
      description: "Three by three, with a header row",
      icon:        "▦",
      aliases:     ["grid", "tabel"],
      execute(editor, range) {
        editor.chain().focus().deleteRange(range)
          .insertTable({ rows: 3, cols: 3, withHeaderRow: true })
          .scrollIntoView()
          .run();
      },
    },
    {
      id:          "divider",
      title:       "Divider",
      description: "Horizontal rule",
      icon:        "—",
      aliases:     ["hr", "rule", "separator"],
      execute(editor, range) {
        editor.chain().focus().deleteRange(range).setHorizontalRule().run();
      },
    },

    // Scholar shortcuts last — the block palette stays first when browsing
    ...tafsirShortcuts,
  ];
}

// ── Filter helper (used by PageEditor to pass items to CommandList) ────────

/**
 * Score one candidate string against the typed word. Higher is better; 0 is
 * no match. The tiers matter more than the numbers: an exact or prefix match
 * must always beat a word-boundary match, which must always beat a scattered
 * subsequence — so "/h1" puts Heading 1 first even though "help" also
 * contains an h and a 1.
 */
function scoreCandidate(candidate: string, word: string): number {
  const c = candidate.toLowerCase();
  if (c === word)          return 1000;
  if (c.startsWith(word))  return 800 - c.length;          // shorter wins ties
  // Word-boundary prefix: "kat" → "ibn kathīr", "list" → "task list".
  const bound = c.search(/[\s-]/) >= 0 ? c.split(/[\s-]+/) : null;
  if (bound?.some((part) => part.startsWith(word))) return 600 - c.length;
  if (c.includes(word))    return 400 - c.indexOf(word);
  // One adjacent transposition: "tafisr" → "tafsir". Checked BEFORE the
  // subsequence tier — a transposed prefix is a near-exact match, and it must
  // beat a six-letter query scattered across a seventeen-letter title, which
  // is how "tafisr" once ranked Ibn ʿĀshūr above Tafsīr itself.
  for (let t = 0; t + 1 < word.length; t++) {
    const swapped = word.slice(0, t) + word[t + 1] + word[t] + word.slice(t + 2);
    if (c.startsWith(swapped)) return 350 - c.length;
    if (c.includes(swapped))   return 300 - c.length;
  }
  // Subsequence, in order but scattered: "tfsr" → "tafsir". Every typed
  // character must appear, in order — this is what absorbs skipped letters.
  let i = 0;
  for (const ch of c) { if (ch === word[i]) i++; if (i === word.length) break; }
  if (i === word.length)   return 200 - c.length;
  return 0;
}

function scoreCommand(cmd: SlashCommandItem, word: string): number {
  let best = scoreCandidate(cmd.id, word);
  best = Math.max(best, scoreCandidate(cmd.title, word) - 1); // id edges title
  for (const a of cmd.aliases ?? []) best = Math.max(best, scoreCandidate(a, word));
  return best;
}

export function filterCommands(
  items: SlashCommandItem[],
  query: string
): SlashCommandItem[] {
  if (!query) return items;
  const q    = query.toLowerCase().trim();
  // Match against the first word of the query (before any space + param)
  const word = q.split(/\s+/)[0];
  if (!word) return items;
  /* A query that spells out more of a title than its first word ("heading 2",
     "task list") means that title. Scored on the first word alone, "heading"
     matched Heading 1's alias exactly and Enter made the wrong heading. A
     parameter ("ayah 2:255") spells no title, so it still falls through. */
  const spelled = (cmd: SlashCommandItem) =>
    q.includes(" ") && cmd.title.toLowerCase().startsWith(q) ? 1100 : 0;
  return items
    .map((cmd, i) => ({ cmd, i, score: Math.max(spelled(cmd), scoreCommand(cmd, word)) }))
    .filter((r) => r.score > 0)
    // Stable on registry order within a tier, so browsing order is preserved
    // when scores tie — blocks stay ahead of the scholar shortcuts.
    .sort((a, b) => b.score - a.score || a.i - b.i)
    .map((r) => r.cmd);
}

// ── TipTap extension ──────────────────────────────────────────────────────

export const SlashCommandExtension = Extension.create<{
  suggestion: Partial<SuggestionOptions>;
}>({
  name: "slashCommand",

  addOptions() {
    return {
      suggestion: {
        char:            "/",
        startOfLine:     false,
        allowSpaces:     true,
        decorationClass: "slash-command-decoration",
      },
    };
  },

  addProseMirrorPlugins() {
    return [
      Suggestion({
        editor: this.editor,
        ...this.options.suggestion,
      }),
    ];
  },
});
