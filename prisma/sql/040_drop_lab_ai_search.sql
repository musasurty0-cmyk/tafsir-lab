-- Lab AI searches Qaf now (lib/qaf.ts), so its own vectors (90 MB) and the
-- trigram index over the tafsir text (63 MB) had no reader left. Run on the
-- live database on 27 Dec 2026, with the owner's go-ahead.
--
-- The tafsir text itself ("TafsirEntry") stays: the tafsir drawer reads it.
-- This undoes the tables and index of 005 and 006; a fresh database can skip both.
DROP TABLE IF EXISTS "TafsirChunk";
DROP INDEX IF EXISTS tafsir_entry_trgm_idx;
