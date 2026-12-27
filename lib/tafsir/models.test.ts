/** Groq allows each model its own hundred requests a day, so they cover for each other. */
import { afterEach, beforeEach, expect, it, vi } from "vitest";

let asked: string[];
let refuse: Record<string, number>;
let L: typeof import("@/lib/tafsir/llm");

beforeEach(async () => {
  vi.resetModules();
  vi.stubEnv("GROQ_API_KEY", "k"); vi.stubEnv("GROQ_MODEL", "");
  asked = []; refuse = {};
  vi.stubGlobal("fetch", async (_: string, init: RequestInit) => {
    const { model } = JSON.parse(String(init.body)) as { model: string };
    asked.push(model);
    if (refuse[model]) return new Response("{}", { status: 429, headers: { "retry-after": String(refuse[model]) } });
    return new Response(`data: ${JSON.stringify({ choices: [{ delta: { content: model } }] })}\n\ndata: [DONE]\n\n`);
  });
  L = await import("@/lib/tafsir/llm");
});
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

const say = async () => { let out = ""; for await (const p of L.answer("q", [])) out += p; return out; };

it("uses the best model first, even when the setting is empty", async () => {
  expect(await say()).toBe("qwen/qwen3.8-27b");
});
it("moves on when a model is used up, and does not ask it again", async () => {
  refuse["qwen/qwen3.8-27b"] = 900;
  expect(await say()).toBe("openai/gpt-oss-120b");
  await say();
  expect(asked.filter((m) => m.startsWith("qwen"))).toHaveLength(1);
});
it("says how long when every model is used up, without keeping the reader waiting", async () => {
  for (const m of L.modelsFor("answer")) refuse[m] = 900;
  const err = await say().catch((e: unknown) => e);
  expect(err).toBeInstanceOf(L.LimitError);
  expect((err as { retryAfter: number }).retryAfter).toBeGreaterThan(800);
});
it("gives small jobs to the small model", () => {
  expect(L.modelsFor("plan")[0]).toBe("openai/gpt-oss-20b");
});
it("does not spend a request on a thank you", async () => {
  expect((await L.planSearch("thanks!")).chat).toBe(true);
  expect(asked).toEqual([]);
});
it("waits out a busy minute, and says so", async () => {
  vi.useFakeTimers();
  for (const m of L.modelsFor("answer")) refuse[m] = 30;
  const waits: number[] = [];
  const said = (async () => { let out = ""; for await (const p of L.answer("q", [], [], (s) => waits.push(s))) out += p; return out; })();
  await vi.advanceTimersByTimeAsync(100);
  refuse = {};
  await vi.advanceTimersByTimeAsync(31_000);
  expect(await said).toBe("qwen/qwen3.8-27b");
  expect(waits).toHaveLength(1);
  vi.useRealTimers();
});

it("asks for a shorter reply only when that is what was refused", async () => {
  const { shorterReply } = await import("@/lib/tafsir/llm");
  const big = "Request too large for model `x` on output tokens per minute (OTPM): Limit 1000, Requested 1361.";
  expect(shorterReply(big, 1700)).toBe(1199);
  expect(shorterReply("Rate limit reached on requests per day (RPD): Limit 100, Used 100, Requested 1.", 1200)).toBeNull();
});
