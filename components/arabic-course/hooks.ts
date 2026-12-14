"use client";
import { useCallback, useEffect, useRef, useState } from "react";

/** POST JSON to the Arabic API; throws with the server's message on failure. */
export async function api<T = unknown>(path: string, body?: unknown, method = "POST"): Promise<T> {
  const res = await fetch(`/api/arabic/${path}`, {
    method,
    headers: body === undefined ? undefined : { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
  return data as T;
}

/**
 * Device speech for course and book Arabic only (never the Qur'an, which
 * needs a real recitation). Returns null when the browser has no Arabic voice,
 * so the play buttons show as unavailable instead of pretending.
 */
export function useArabicVoice(rate = 1) {
  const [voice, setVoice] = useState<SpeechSynthesisVoice | null>(null);
  const [speaking, setSpeaking] = useState<string | null>(null);
  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const pick = () => setVoice(speechSynthesis.getVoices().find((v) => v.lang.toLowerCase().startsWith("ar")) ?? null);
    pick();
    speechSynthesis.addEventListener("voiceschanged", pick);
    return () => { speechSynthesis.removeEventListener("voiceschanged", pick); speechSynthesis.cancel(); };
  }, []);
  const speak = useCallback((text: string, id = text) => {
    if (!voice) return;
    speechSynthesis.cancel();
    if (speaking === id) { setSpeaking(null); return; }
    const u = new SpeechSynthesisUtterance(text);
    u.voice = voice; u.lang = voice.lang; u.rate = rate * 0.9;
    u.onend = u.onerror = () => setSpeaking((s) => (s === id ? null : s));
    setSpeaking(id);
    speechSynthesis.speak(u);
  }, [voice, rate, speaking]);
  return { available: !!voice, speak, speaking, label: voice ? `Device voice (${voice.name}), synthesised` : "No Arabic voice on this device" };
}

/**
 * Active study time (decision D7): counts seconds only while the page is
 * visible and there was input in the last two minutes, and reports one total
 * per clock minute. The server keeps the larger of two reports for the same
 * minute, so a second tab or a retry never adds time.
 */
export function useActiveTime(area: "lesson" | "review" | "reading" | "quran" | "other") {
  const lastInput = useRef(Date.now());
  const bucket = useRef<{ slot: number; seconds: number }>({ slot: Math.floor(Date.now() / 60000), seconds: 0 });
  const total = useRef(0);
  useEffect(() => {
    const touch = () => { lastInput.current = Date.now(); };
    const evs = ["pointerdown", "keydown", "scroll", "wheel", "touchstart"];
    evs.forEach((e) => window.addEventListener(e, touch, { passive: true }));
    const flush = (b: { slot: number; seconds: number }) => {
      if (b.seconds <= 0) return;
      fetch("/api/arabic/active", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ slot: b.slot, seconds: b.seconds, area }), keepalive: true }).catch(() => {});
    };
    const tick = setInterval(() => {
      const now = Date.now();
      const slot = Math.floor(now / 60000);
      if (slot !== bucket.current.slot) { flush(bucket.current); bucket.current = { slot, seconds: 0 }; }
      if (document.visibilityState === "visible" && now - lastInput.current < 120_000) {
        bucket.current.seconds = Math.min(60, bucket.current.seconds + 1);
        total.current++;
        if (bucket.current.seconds % 20 === 0) flush(bucket.current);
      }
    }, 1000);
    const hide = () => { if (document.visibilityState === "hidden") flush(bucket.current); };
    document.addEventListener("visibilitychange", hide);
    return () => {
      clearInterval(tick);
      flush(bucket.current);
      evs.forEach((e) => window.removeEventListener(e, touch));
      document.removeEventListener("visibilitychange", hide);
    };
  }, [area]);
  return total;
}

/** A debounced saver that also flushes when the page hides. */
export function useDebouncedSave<T>(save: (v: T) => Promise<unknown>, delay = 800) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pending = useRef<T | null>(null);
  const [state, setState] = useState<"idle" | "saving" | "error">("idle");
  const run = useCallback(async () => {
    if (pending.current === null) return;
    const v = pending.current; pending.current = null;
    setState("saving");
    try { await save(v); setState("idle"); } catch { pending.current = pending.current ?? v; setState("error"); }
  }, [save]);
  const push = useCallback((v: T) => {
    pending.current = v;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(run, delay);
  }, [run, delay]);
  useEffect(() => {
    const hide = () => { if (document.visibilityState === "hidden") run(); };
    document.addEventListener("visibilitychange", hide);
    return () => { document.removeEventListener("visibilitychange", hide); run(); };
  }, [run]);
  return { push, flush: run, state };
}

/**
 * Turn a card over in 3D, as the reference's flashcards do (about 0.3 s, edge-on at the middle):
 * a quarter turn away, the content swaps, a quarter turn back. With reduced motion it just swaps.
 */
export function flipCard(el: HTMLElement | null, swap: () => void) {
  if (!el || typeof el.animate !== "function" || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) { swap(); return; }
  el.getAnimations().forEach((a) => a.cancel());
  const out = el.animate([{ transform: "perspective(900px) rotateY(0deg)" }, { transform: "perspective(900px) rotateY(90deg)" }], { duration: 140, easing: "cubic-bezier(.4,0,1,1)" });
  // the swap must happen even if the first half never reports finishing (a hidden tab, an interrupted animation)
  let done = false;
  const half = () => {
    if (done) return;
    done = true;
    swap();
    el.animate([{ transform: "perspective(900px) rotateY(-90deg)" }, { transform: "perspective(900px) rotateY(0deg)" }], { duration: 170, easing: "cubic-bezier(0,0,.2,1)" });
  };
  out.onfinish = half;
  setTimeout(half, 180);
}
