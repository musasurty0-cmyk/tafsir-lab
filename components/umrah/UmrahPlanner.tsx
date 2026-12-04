"use client";

/**
 * /umrah: plan an ʿumrah from London and compare ways of doing it.
 *
 * You keep several plans, each a whole trip in the order you travel: fly in,
 * stay in the first city, the Haramain train, stay in the second, fly home.
 * A plan can go Madinah first or Makkah first, fly into Madinah or Jeddah and
 * home from either. "Duplicate" copies a plan so one thing can be changed
 * (a hotel, a date, the route) and the two compared in the table at the end.
 *
 * Nothing is fetched or booked. Each step builds the search for its dates
 * (Skyscanner for flights, Booking.com for hotels, the Haramain site for the
 * train). You write in the prices you find; within a step the cheapest day is
 * used unless you pick another. Dates follow from each other: the nights in
 * the first city decide the train day, the nights in the second the day home.
 *
 * Plans are kept in this browser (localStorage). "Copy link" puts the plan on
 * screen in the link's #fragment, which never reaches the server; opening such
 * a link adds that plan beside your own.
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";

type Cur = "GBP" | "SAR";
type City = "med" | "mak";
type Airport = "med" | "jed";
type Flight = { id: string; date: string; price: string; note: string };
type Hotel = { id: string; name: string; price: string; cur: Cur };
type Stay = { nights: number; opts: Hotel[]; pick: string | null };
type Plan = {
  id: string;
  name: string;
  first: City;                                   // which city you stay in first
  travellers: number;
  rooms: number;
  sar: number;                                   // riyals to the pound
  out: { to: Airport; month: string; opts: Flight[]; pick: string | null; nextDay: boolean };
  med: Stay;
  train: { time: string; cls: "economy" | "business"; price: string; cur: Cur };
  mak: Stay;
  back: { from: Airport; month: string; opts: Flight[]; pick: string | null };
};
type Store = { v: 2; active: string; plans: Plan[] };

const KEY = "tl-umrah:v2";
const OLD_KEY = "tl-umrah:v1";

const uid = () => Math.random().toString(36).slice(2, 9);
const flight = (date = ""): Flight => ({ id: uid(), date, price: "", note: "" });
const hotel = (): Hotel => ({ id: uid(), name: "", price: "", cur: "SAR" });
const CITY = { med: "Madinah", mak: "Makkah" } as const;
const AIRPORT = { med: "Madinah", jed: "Jeddah" } as const;

function nextMonth(): string {
  const d = new Date();
  d.setDate(1); d.setMonth(d.getMonth() + 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function fresh(name = "Plan A"): Plan {
  const m = nextMonth();
  return {
    id: uid(), name, first: "med", travellers: 1, rooms: 1, sar: 4.75,
    out: { to: "med", month: m, opts: [flight(), flight()], pick: null, nextDay: false },
    med: { nights: 4, opts: [hotel()], pick: null },
    train: { time: "", cls: "economy", price: "", cur: "SAR" },
    mak: { nights: 5, opts: [hotel()], pick: null },
    back: { from: "jed", month: m, opts: [flight()], pick: null },
  };
}
/** Fills in anything an older or shared plan lacks. */
function normalise(p: Partial<Plan>, name = "Plan A"): Plan {
  const f = fresh(name);
  return {
    ...f, ...p,
    id: p.id || f.id, name: p.name || name, first: p.first === "mak" ? "mak" : "med",
    out: { ...f.out, ...p.out, to: p.out?.to === "jed" ? "jed" : "med" },
    back: { ...f.back, ...p.back, from: p.back?.from === "med" ? "med" : "jed" },
    med: { ...f.med, ...p.med }, mak: { ...f.mak, ...p.mak }, train: { ...f.train, ...p.train },
  } as Plan;
}
/** A copy with fresh ids, so its options can be picked apart from the original. */
function duplicate(p: Plan, name: string): Plan {
  const re = <T extends { id: string }>(xs: T[], pick: string | null) => {
    const map = new Map<string, string>();
    const out = xs.map((x) => { const id = uid(); map.set(x.id, id); return { ...x, id }; });
    return { opts: out, pick: pick ? map.get(pick) ?? null : null };
  };
  const o = re(p.out.opts, p.out.pick), b = re(p.back.opts, p.back.pick), md = re(p.med.opts, p.med.pick), mk = re(p.mak.opts, p.mak.pick);
  return {
    ...structuredClone(p), id: uid(), name,
    out: { ...p.out, opts: o.opts, pick: o.pick }, back: { ...p.back, opts: b.opts, pick: b.pick },
    med: { ...p.med, opts: md.opts, pick: md.pick }, mak: { ...p.mak, opts: mk.opts, pick: mk.pick },
  };
}
const nextName = (plans: Plan[]) => {
  for (let i = 0; i < 26; i++) { const n = `Plan ${String.fromCharCode(65 + i)}`; if (!plans.some((p) => p.name === n)) return n; }
  return `Plan ${plans.length + 1}`;
};

/* ── Dates: ISO days only, all arithmetic in UTC so no clock can shift a day ── */
const addDays = (iso: string, n: number) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return "";
  const d = new Date(iso + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const fmtDay = (iso: string) => iso
  ? new Date(iso + "T00:00:00Z").toLocaleDateString("en-GB", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" })
  : "";
const fmtMonth = (ym: string) => /^\d{4}-\d{2}$/.test(ym)
  ? new Date(ym + "-01T00:00:00Z").toLocaleDateString("en-GB", { timeZone: "UTC", month: "long", year: "numeric" })
  : "";

/* ── Money ── */
const num = (s: string) => { const n = parseFloat(String(s).replace(/[^0-9.]/g, "")); return Number.isFinite(n) ? n : NaN; };
const gbp = (n: number) => "£" + Math.round(n).toLocaleString("en-GB");
const sarFmt = (n: number) => Math.round(n).toLocaleString("en-GB") + " SAR";

/* ── Searches ── */
const SKY = "https://www.skyscanner.net/transport/flights";
const yymmdd = (iso: string) => iso.slice(2, 4) + iso.slice(5, 7) + iso.slice(8, 10);
const skyDay = (from: string, to: string, iso: string, n: number) =>
  `${SKY}/${from}/${to}/${yymmdd(iso)}/?adultsv2=${n}&cabinclass=economy&rtn=0`;
const skyMonth = (from: string, to: string, ym: string, n: number) =>
  `${SKY}/${from}/${to}/?adultsv2=${n}&cabinclass=economy&rtn=0&oym=${ym.slice(2, 4)}${ym.slice(5, 7)}&selectedoday=01`;
const skyBoth = (dep: string, into: string, home: string, back: string, n: number) =>
  `https://www.skyscanner.net/transport/d/lond/${dep}/${into}/${home}/${back}/lond/?adultsv2=${n}&cabinclass=economy`;
const booking = (city: string, a: string, b: string, n: number, rooms: number) =>
  `https://www.booking.com/searchresults.en-gb.html?ss=${encodeURIComponent(city)}&checkin=${a}&checkout=${b}&group_adults=${n}&no_rooms=${rooms}&group_children=0`;
const HHR = "https://sar.hhr.sa/";

const HOTELS: Record<City, string[]> = {
  med: ["Anwar Al Madinah Mövenpick", "Pullman Zamzam Madinah", "Dar Al Taqwa", "Shaza Al Madina", "The Oberoi Madina", "Madinah Hilton", "Crowne Plaza Madinah", "Elaf Taiba", "Frontel Al Harithia", "Al Aqeeq Madinah"],
  mak: ["Swissôtel Makkah", "Pullman Zamzam Makkah", "Fairmont Makkah Clock Royal Tower", "Raffles Makkah Palace", "Mövenpick Hajar Tower Makkah", "Conrad Makkah", "Hilton Suites Makkah", "Hyatt Regency Makkah", "Le Méridien Makkah", "Anjum Makkah"],
};

/** The option a step counts: the one picked, else the cheapest with a price. */
function chosenFlight(opts: Flight[], pick: string | null) {
  const priced = opts.filter((o) => o.date && !Number.isNaN(num(o.price)));
  const cheapest = priced.reduce<Flight | null>((a, o) => (!a || num(o.price) < num(a.price) ? o : a), null);
  const picked = opts.find((o) => o.id === pick && o.date);
  return { chosen: picked ?? cheapest ?? opts.find((o) => o.date) ?? null, cheapest };
}
function chosenHotel(s: Stay) {
  return s.opts.find((o) => o.id === s.pick) ?? cheapestHotel(s) ?? null;
}
function cheapestHotel(s: Stay) {
  return s.opts.filter((o) => !Number.isNaN(num(o.price))).reduce<Hotel | null>((a, o) => (!a || perNightGbp(o, 4.75) < perNightGbp(a, 4.75) ? o : a), null);
}
const perNightGbp = (h: Hotel, sar: number) => { const v = num(h.price); return Number.isNaN(v) ? NaN : h.cur === "GBP" ? v : v / (sar || 4.75); };

/** Everything a plan adds up to, for its own page and for the comparison. */
function trip(plan: Plan) {
  const n = plan.travellers;
  const second: City = plan.first === "med" ? "mak" : "med";
  const out = chosenFlight(plan.out.opts, plan.out.pick);
  const dep = out.chosen?.date ?? "";
  const arrive = dep ? addDays(dep, plan.out.nextDay ? 1 : 0) : "";
  const trainDay = arrive ? addDays(arrive, plan[plan.first].nights) : "";
  const homeDay = trainDay ? addDays(trainDay, plan[second].nights) : "";
  const back = chosenFlight(plan.back.opts, plan.back.pick);
  const toGbp = (v: number, cur: Cur) => (cur === "GBP" ? v : v / (plan.sar || 4.75));
  const medH = chosenHotel(plan.med), makH = chosenHotel(plan.mak);
  const stayCost = (s: Stay, h: Hotel | null) => (h ? (toGbp(num(h.price), h.cur) || 0) * s.nights * plan.rooms : 0);
  const parts = {
    out: (num(out.chosen?.price ?? "") || 0) * n,
    back: (num(back.chosen?.price ?? "") || 0) * n,
    med: stayCost(plan.med, medH),
    train: (toGbp(num(plan.train.price), plan.train.cur) || 0) * n,
    mak: stayCost(plan.mak, makH),
  };
  const total = parts.out + parts.back + parts.med + parts.train + parts.mak;
  const stayFrom: Record<City, string> = { [plan.first]: arrive, [second]: trainDay } as Record<City, string>;
  return { n, second, out, dep, arrive, trainDay, homeDay, back, medH, makH, parts, total, stayFrom };
}

/* ── Share links: one plan as base64url JSON in the fragment ── */
function encodePlan(p: Plan) {
  const bytes = new TextEncoder().encode(JSON.stringify({ v: 2, plan: p }));
  let s = ""; bytes.forEach((b) => { s += String.fromCharCode(b); });
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function decodePlan(s: string): Plan | null {
  try {
    const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/"));
    const j = JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0))));
    if (j?.v === 2 && j.plan) return normalise(j.plan, "Shared plan");
    if (j?.v === 1) return normalise(j, "Shared plan");
    return null;
  } catch { return null; }
}

function load(): Store {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const s = JSON.parse(raw) as Store;
      if (s?.v === 2 && Array.isArray(s.plans) && s.plans.length) {
        const plans = s.plans.map((p, i) => normalise(p, `Plan ${String.fromCharCode(65 + i)}`));
        return { v: 2, plans, active: plans.some((p) => p.id === s.active) ? s.active : plans[0].id };
      }
    }
    const old = localStorage.getItem(OLD_KEY);                 // the first version kept one plan
    if (old) { const p = normalise(JSON.parse(old)); return { v: 2, active: p.id, plans: [p] }; }
  } catch { /* private mode or a damaged entry: start fresh */ }
  const p = fresh();
  return { v: 2, active: p.id, plans: [p] };
}
function save(s: Store) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private mode: still works this visit */ }
}

export default function UmrahPlanner() {
  const [store, setStore] = useState<Store | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Plans live in this browser; a shared link adds the plan it carries.
  useEffect(() => {
    const m = location.hash.match(/p=([A-Za-z0-9_-]+)/);
    const fromLink = m ? decodePlan(m[1]) : null;
    let s = load();
    if (fromLink) {
      /* Saved at once, so however many times this runs it is added only once. */
      if (!s.plans.some((p) => p.id === fromLink.id)) s = { ...s, plans: [...s.plans, fromLink] };
      s = { ...s, active: fromLink.id };
      save(s);
      history.replaceState(null, "", location.pathname);
    }
    /* eslint-disable react-hooks/set-state-in-effect */
    setStore(s);
    if (fromLink) setToast(`Added “${fromLink.name}” from the link, beside your own plans.`);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  useEffect(() => { if (store) save(store); }, [store]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  const plan = store ? store.plans.find((p) => p.id === store.active) ?? store.plans[0] : null;
  const up = useCallback((f: (p: Plan) => Plan) => setStore((s) => {
    if (!s) return s;
    return { ...s, plans: s.plans.map((p) => (p.id === s.active ? f(p) : p)) };
  }), []);
  const trips = useMemo(() => (store ? store.plans.map((p) => ({ plan: p, t: trip(p) })) : []), [store]);

  if (!store || !plan) return <main className="um" aria-busy="true" />;
  const d = trip(plan);
  const n = plan.travellers;
  const first = plan.first, second = d.second;

  const setActive = (id: string) => setStore((s) => (s ? { ...s, active: id } : s));
  const addPlan = (copy: boolean) => setStore((s) => {
    if (!s) return s;
    const name = nextName(s.plans);
    const p = copy ? duplicate(plan, name) : fresh(name);
    return { ...s, plans: [...s.plans, p], active: p.id };
  });
  const removePlan = () => {
    if (!window.confirm(`Delete “${plan.name}”?`)) return;
    setStore((s) => {
      if (!s) return s;
      const rest = s.plans.filter((p) => p.id !== s.active);
      const plans = rest.length ? rest : [fresh()];
      return { ...s, plans, active: plans[Math.max(0, s.plans.findIndex((p) => p.id === s.active) - 1)]?.id ?? plans[0].id };
    });
  };
  const copyLink = async () => {
    const url = `${location.origin}/umrah#p=${encodePlan(plan)}`;
    try { await navigator.clipboard.writeText(url); setToast(`Link copied. Whoever opens it gets “${plan.name}”.`); }
    catch { window.prompt("Copy this link", url); }
  };

  const backMismatch = d.back.chosen?.date && d.homeDay && d.back.chosen.date !== d.homeDay;
  const cheapestTotal = trips.filter((x) => x.t.total > 0).reduce((a, x) => Math.min(a, x.t.total), Infinity);

  const stayStep = (city: City, k: number) => (
    <StayStep
      key={city} n={k} city={CITY[city]} stay={plan[city]} from={d.stayFrom[city]} people={n} rooms={plan.rooms}
      suggestions={HOTELS[city]} chosen={city === "med" ? d.medH : d.makH} cost={d.parts[city]} sarRate={plan.sar}
      onChange={(st) => up((p) => ({ ...p, [city]: st }))}
    />
  );

  return (
    <main className="um">
      <header className="um-top">
        <Link href="/" prefetch={false} className="um-brand"><span className="um-mark" aria-hidden>T</span>Tafsir Lab</Link>
      </header>

      <section className="um-hero">
        <p className="um-hero-ar" lang="ar" dir="rtl">لَبَّيْكَ اللَّهُمَّ عُمْرَةً</p>
        <h1 className="um-title">Plan your ʿumrah.</h1>
        <p className="um-sub">London to Madinah and Makkah, and home. Find the cheapest days on Skyscanner, write in the prices you see, and compare whole trips side by side.</p>
      </section>

      <div className="um-bar">
        <div className="um-bar-in">
          <div className="um-plans" role="tablist" aria-label="Your plans">
            {trips.map(({ plan: p, t }) => (
              <button key={p.id} type="button" role="tab" aria-selected={p.id === plan.id} onClick={() => setActive(p.id)}>
                <span>{p.name}</span>
                <b>{t.total ? gbp(t.total) : "£0"}</b>
              </button>
            ))}
          </div>
          <div className="um-bar-tools">
            <button type="button" className="um-tool" onClick={() => addPlan(true)}>Duplicate</button>
            <button type="button" className="um-tool" onClick={() => addPlan(false)}>New plan</button>
          </div>
        </div>
      </div>

      <section className="um-who">
        <label className="um-name">
          <span className="um-sr">Plan name</span>
          <input value={plan.name} maxLength={40} onChange={(e) => up((p) => ({ ...p, name: e.target.value }))} />
        </label>
        <div className="um-who-row">
          <Stepper label="Travellers" value={plan.travellers} min={1} max={9} onChange={(v) => up((p) => ({ ...p, travellers: v }))} />
          <Stepper label="Rooms" value={plan.rooms} min={1} max={9} onChange={(v) => up((p) => ({ ...p, rooms: v }))} />
          <label className="um-rate">
            <span>£1 =</span>
            <RateInput value={plan.sar} onChange={(v) => up((p) => ({ ...p, sar: v }))} />
            <span>SAR</span>
          </label>
        </div>
        <div className="um-who-row">
          <Seg label="Which city first" value={plan.first} options={[["med", "Madinah first"], ["mak", "Makkah first"]]}
            onChange={(v) => up((p) => ({ ...p, first: v, out: { ...p.out, to: v === "med" ? "med" : "jed" }, back: { ...p.back, from: v === "med" ? "jed" : "med" } }))} />
          <span className="um-who-tools">
            <button type="button" onClick={copyLink}>Copy link</button>
            <button type="button" onClick={removePlan}>Delete plan</button>
          </span>
        </div>
      </section>

      <ol className="um-steps">
        {/* 1. Fly in */}
        <li className="um-step">
          <StepHead n={1} title={`Fly to ${AIRPORT[plan.out.to]}`} when={d.dep ? `${fmtDay(d.dep)}${plan.out.nextDay ? `, landing ${fmtDay(d.arrive)}` : ""}` : "Choose a day"} cost={d.parts.out} />
          <Seg label="Fly into" value={plan.out.to} options={[["med", "Into Madinah"], ["jed", "Into Jeddah"]]}
            onChange={(v) => up((p) => ({ ...p, out: { ...p.out, to: v } }))} />
          <div className="um-find">
            <input type="month" value={plan.out.month} onChange={(e) => up((p) => ({ ...p, out: { ...p.out, month: e.target.value } }))} aria-label="Month to search" />
            <a href={skyMonth("lond", plan.out.to, plan.out.month, n)} target="_blank" rel="noopener noreferrer">Cheapest days in {fmtMonth(plan.out.month)} on Skyscanner ›</a>
          </div>
          <p className="um-hint">Every London airport to {AIRPORT[plan.out.to]}, one way. Write the best few days below, per person.</p>
          <FlightRows
            name={`out-${plan.id}`} opts={plan.out.opts} pick={d.out.chosen?.id ?? null} cheapest={d.out.cheapest?.id ?? null}
            link={(o) => skyDay("lond", plan.out.to, o.date, n)}
            onPick={(id) => up((p) => ({ ...p, out: { ...p.out, pick: id } }))}
            onChange={(opts) => up((p) => ({ ...p, out: { ...p.out, opts } }))}
            fresh={() => flight()}
          />
          <label className="um-check">
            <input type="checkbox" checked={plan.out.nextDay} onChange={(e) => up((p) => ({ ...p, out: { ...p.out, nextDay: e.target.checked } }))} />
            Lands the next day
          </label>
        </li>

        {stayStep(first, 2)}

        {/* 3. Train */}
        <li className="um-step">
          <StepHead n={3} title={`Train to ${CITY[second]}`} when={d.trainDay ? `${fmtDay(d.trainDay)}${plan.train.time ? `, ${plan.train.time}` : ""}` : `After your nights in ${CITY[first]}`} cost={d.parts.train} />
          <p className="um-hint">The Haramain high-speed train, {CITY[first]} station to {CITY[second]} station. Times and fares are on the railway&rsquo;s own site.</p>
          <div className="um-train">
            <Seg label="Class" value={plan.train.cls} options={[["economy", "Economy"], ["business", "Business"]]}
              onChange={(v) => up((p) => ({ ...p, train: { ...p.train, cls: v } }))} />
            <label className="um-field um-field-time"><span>Leaves</span>
              <input type="time" value={plan.train.time} onChange={(e) => up((p) => ({ ...p, train: { ...p.train, time: e.target.value } }))} />
            </label>
            <Money value={plan.train.price} cur={plan.train.cur} label="Fare per person"
              onValue={(v) => up((p) => ({ ...p, train: { ...p.train, price: v } }))}
              onCur={(c) => up((p) => ({ ...p, train: { ...p.train, cur: c } }))} />
          </div>
          <a className="um-link" href={HHR} target="_blank" rel="noopener noreferrer">Times and tickets on sar.hhr.sa ›</a>
        </li>

        {stayStep(second, 4)}

        {/* 5. Home */}
        <li className="um-step">
          <StepHead n={5} title="Fly home" when={d.back.chosen?.date ? `${fmtDay(d.back.chosen.date)}, from ${AIRPORT[plan.back.from]}` : d.homeDay ? `${fmtDay(d.homeDay)}, when your ${CITY[second]} stay ends` : "Choose a day"} cost={d.parts.back} />
          <Seg label="Fly home from" value={plan.back.from} options={[["jed", "From Jeddah"], ["med", "From Madinah"]]}
            onChange={(v) => up((p) => ({ ...p, back: { ...p.back, from: v } }))} />
          <div className="um-find">
            <input type="month" value={plan.back.month} onChange={(e) => up((p) => ({ ...p, back: { ...p.back, month: e.target.value } }))} aria-label="Month to search" />
            <a href={skyMonth(plan.back.from, "lond", plan.back.month, n)} target="_blank" rel="noopener noreferrer">Cheapest days in {fmtMonth(plan.back.month)} on Skyscanner ›</a>
          </div>
          <FlightRows
            name={`back-${plan.id}`} opts={plan.back.opts} pick={d.back.chosen?.id ?? null} cheapest={d.back.cheapest?.id ?? null}
            link={(o) => skyDay(plan.back.from, "lond", o.date, n)}
            onPick={(id) => up((p) => ({ ...p, back: { ...p.back, pick: id } }))}
            onChange={(opts) => up((p) => ({ ...p, back: { ...p.back, opts } }))}
            fresh={() => flight(d.homeDay)}
          />
          {backMismatch && (
            <p className="um-warn">Your {CITY[second]} stay ends {fmtDay(d.homeDay)}, but this flight leaves {fmtDay(d.back.chosen!.date)}. Change the nights or pick another day.</p>
          )}
          {d.dep && d.back.chosen?.date && (
            <a className="um-link" href={skyBoth(d.dep, plan.out.to, plan.back.from, d.back.chosen.date, n)} target="_blank" rel="noopener noreferrer">
              Price both flights together on Skyscanner ›
            </a>
          )}
        </li>
      </ol>

      <section className="um-sum" aria-label={plan.name}>
        <h2>{plan.name}, the whole trip.</h2>
        <dl>
          <Row k={`Flight to ${AIRPORT[plan.out.to]}`} v={d.parts.out} sub={d.out.chosen?.note || (d.dep ? fmtDay(d.dep) : undefined)} />
          <Row k={`${CITY[first]}, ${nights(plan[first].nights)}`} v={d.parts[first]} sub={(first === "med" ? d.medH : d.makH)?.name || undefined} />
          <Row k={`Train to ${CITY[second]}`} v={d.parts.train} sub={plan.train.cls === "business" ? "Business" : "Economy"} />
          <Row k={`${CITY[second]}, ${nights(plan[second].nights)}`} v={d.parts[second]} sub={(second === "med" ? d.medH : d.makH)?.name || undefined} />
          <Row k={`Flight home from ${AIRPORT[plan.back.from]}`} v={d.parts.back} sub={d.back.chosen?.note || (d.back.chosen?.date ? fmtDay(d.back.chosen.date) : undefined)} />
        </dl>
        <div className="um-sum-total">
          <span>Total{n > 1 ? `, ${n} travellers` : ""}</span>
          <b>{gbp(d.total)}</b>
        </div>
        {n > 1 && <p className="um-sum-each">{gbp(d.total / n)} each, or {sarFmt(d.total * plan.sar)} in all.</p>}
        {d.dep && d.back.chosen?.date && <p className="um-sum-each">{fmtDay(d.dep)} to {fmtDay(d.back.chosen.date)}.</p>}
      </section>

      {trips.length > 1 ? (
        <section className="um-cmp" aria-label="Compare your plans">
          <h2>Compare your plans.</h2>
          <div className="um-cmp-scroll">
            <table>
              <thead>
                <tr>
                  <th scope="col"><span className="um-sr">Detail</span></th>
                  {trips.map(({ plan: p }) => (
                    <th key={p.id} scope="col">
                      <button type="button" aria-pressed={p.id === plan.id} onClick={() => { setActive(p.id); window.scrollTo({ top: 0, behavior: "smooth" }); }}>{p.name}</button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr className="um-cmp-total">
                  <th scope="row">Total</th>
                  {trips.map(({ plan: p, t }) => (
                    <td key={p.id} data-best={t.total > 0 && t.total === cheapestTotal || undefined}>
                      <b>{t.total ? gbp(t.total) : "Not yet"}</b>
                      {t.total > 0 && t.total === cheapestTotal && <span className="um-tag">Cheapest</span>}
                      {t.total > 0 && t.n > 1 && <small>{gbp(t.total / t.n)} each</small>}
                    </td>
                  ))}
                </tr>
                <CmpRow label="Route" trips={trips} cell={({ plan: p }) => `${AIRPORT[p.out.to]} in, ${CITY[p.first]} first, home from ${AIRPORT[p.back.from]}`} />
                <CmpRow label="Dates" trips={trips} cell={({ t }) => (t.dep && t.back.chosen?.date ? `${fmtDay(t.dep)} to ${fmtDay(t.back.chosen.date)}` : "")} />
                <CmpRow label="Flights" trips={trips} cell={({ t }) => (t.parts.out + t.parts.back ? gbp(t.parts.out + t.parts.back) : "")}
                  sub={({ t }) => [t.out.chosen?.note, t.back.chosen?.note].filter(Boolean).join(" · ")} />
                <CmpRow label="Madinah" trips={trips} cell={({ t }) => (t.parts.med ? gbp(t.parts.med) : "")}
                  sub={({ plan: p, t }) => [t.medH?.name, nights(p.med.nights)].filter(Boolean).join(", ")} />
                <CmpRow label="Makkah" trips={trips} cell={({ t }) => (t.parts.mak ? gbp(t.parts.mak) : "")}
                  sub={({ plan: p, t }) => [t.makH?.name, nights(p.mak.nights)].filter(Boolean).join(", ")} />
                <CmpRow label="Train" trips={trips} cell={({ t }) => (t.parts.train ? gbp(t.parts.train) : "")}
                  sub={({ plan: p }) => (p.train.cls === "business" ? "Business" : "Economy")} />
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        <section className="um-cmp um-cmp-empty">
          <h2>Compare another way.</h2>
          <p>Duplicate this plan, then change a hotel, the dates or the route. Both appear here side by side.</p>
          <button type="button" className="um-primary" onClick={() => addPlan(true)}>Duplicate {plan.name}</button>
        </section>
      )}

      <p className="um-fine">Planning only. Prices are the ones you typed; nothing is booked or saved anywhere but this browser.</p>

      {toast && <div className="um-toast" role="status">{toast}</div>}
    </main>
  );
}

const nights = (k: number) => `${k} ${k === 1 ? "night" : "nights"}`;

/* ── Pieces ── */

type TripRow = { plan: Plan; t: ReturnType<typeof trip> };
function CmpRow({ label, trips, cell, sub }: { label: string; trips: TripRow[]; cell: (x: TripRow) => string; sub?: (x: TripRow) => string }) {
  return (
    <tr>
      <th scope="row">{label}</th>
      {trips.map((x) => {
        const c = cell(x), s = sub?.(x);
        return <td key={x.plan.id}>{c || (s ? "" : <span className="um-dim">Not yet</span>)}{s && <small>{s}</small>}</td>;
      })}
    </tr>
  );
}

function Seg<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div className="um-seg" role="radiogroup" aria-label={label}>
      {options.map(([v, text]) => (
        <button key={v} type="button" role="radio" aria-checked={value === v} onClick={() => onChange(v)}>{text}</button>
      ))}
    </div>
  );
}

function StepHead({ n, title, when, cost }: { n: number; title: string; when: string; cost: number }) {
  return (
    <div className="um-head">
      <span className="um-num" aria-hidden>{n}</span>
      <div className="um-head-t">
        <h2>{title}</h2>
        <p>{when}</p>
      </div>
      {cost > 0 && <span className="um-cost">{gbp(cost)}</span>}
    </div>
  );
}

function Stepper({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (v: number) => void }) {
  return (
    <div className="um-stepper" role="group" aria-label={label}>
      <span>{label}</span>
      <button type="button" aria-label={`Fewer ${label.toLowerCase()}`} disabled={value <= min} onClick={() => onChange(value - 1)}>−</button>
      <b aria-live="polite">{value}</b>
      <button type="button" aria-label={`More ${label.toLowerCase()}`} disabled={value >= max} onClick={() => onChange(value + 1)}>+</button>
    </div>
  );
}

/** Keeps what is typed ("4." on the way to "4.8") and passes on only real rates. */
function RateInput({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  const [text, setText] = useState(String(value));
  const [seen, setSeen] = useState(value);
  if (value !== seen) { setSeen(value); if (num(text) !== value) setText(String(value)); }
  return (
    <input inputMode="decimal" value={text} aria-label="Saudi riyals to the pound"
      onChange={(e) => { setText(e.target.value); const v = num(e.target.value); if (v > 0) { setSeen(v); onChange(v); } }} />
  );
}

function Money({ value, cur, label, onValue, onCur }: { value: string; cur: Cur; label: string; onValue: (v: string) => void; onCur?: (c: Cur) => void }) {
  return (
    <label className="um-field um-money">
      <span>{label}</span>
      <div className="um-money-in">
        {onCur ? (
          <button type="button" className="um-cur" onClick={(e) => { e.preventDefault(); onCur(cur === "GBP" ? "SAR" : "GBP"); }} aria-label={`Currency: ${cur}. Switch`}>
            {cur === "GBP" ? "£" : "SAR"}
          </button>
        ) : <i>£</i>}
        <input inputMode="decimal" placeholder="0" value={value} onChange={(e) => onValue(e.target.value)} />
      </div>
    </label>
  );
}

function FlightRows({ name, opts, pick, cheapest, link, onPick, onChange, fresh }: {
  name: string; opts: Flight[]; pick: string | null; cheapest: string | null;
  link: (o: Flight) => string; onPick: (id: string) => void; onChange: (o: Flight[]) => void; fresh: () => Flight;
}) {
  const set = (id: string, patch: Partial<Flight>) => onChange(opts.map((o) => (o.id === id ? { ...o, ...patch } : o)));
  return (
    <div className="um-rows">
      {opts.map((o) => (
        <div key={o.id} className="um-row" data-picked={o.id === pick || undefined}>
          <label className="um-pick" title="Use this one">
            <input type="radio" name={`${name}-pick`} checked={o.id === pick} onChange={() => onPick(o.id)} disabled={!o.date} aria-label="Use this flight" />
          </label>
          <label className="um-field um-field-date"><span>Day</span>
            <input type="date" value={o.date} onChange={(e) => set(o.id, { date: e.target.value })} />
          </label>
          <Money value={o.price} cur="GBP" label="Per person" onValue={(v) => set(o.id, { price: v })} />
          <label className="um-field um-field-note"><span>Airline, times</span>
            <input value={o.note} placeholder="Saudia, via Jeddah" maxLength={80} onChange={(e) => set(o.id, { note: e.target.value })} />
          </label>
          <div className="um-row-end">
            {o.id === cheapest && <span className="um-tag">Cheapest</span>}
            {o.date && <a href={link(o)} target="_blank" rel="noopener noreferrer">Skyscanner ›</a>}
            {opts.length > 1 && (
              <button type="button" className="um-x" aria-label="Remove this day" onClick={() => onChange(opts.filter((x) => x.id !== o.id))}>×</button>
            )}
          </div>
        </div>
      ))}
      <button type="button" className="um-add" onClick={() => onChange([...opts, fresh()])}>Add another day</button>
    </div>
  );
}

function StayStep({ n, city, stay, from, people, rooms, suggestions, chosen, cost, sarRate, onChange }: {
  n: number; city: string; stay: Stay; from: string; people: number; rooms: number;
  suggestions: string[]; chosen: Hotel | null; cost: number; sarRate: number; onChange: (s: Stay) => void;
}) {
  const nightsN = stay.nights;
  const to = from ? addDays(from, nightsN) : "";
  const set = (id: string, patch: Partial<Hotel>) => onChange({ ...stay, opts: stay.opts.map((o) => (o.id === id ? { ...o, ...patch } : o)) });
  const listId = `um-hotels-${city}`;
  const cheap = stay.opts.length > 1 ? cheapestHotel(stay) : null;
  return (
    <li className="um-step">
      <StepHead n={n} title={`Stay in ${city}`} when={from ? `${fmtDay(from)} to ${fmtDay(to)}` : `Nights in ${city}`} cost={cost} />
      <div className="um-find">
        <Stepper label="Nights" value={nightsN} min={1} max={30} onChange={(v) => onChange({ ...stay, nights: v })} />
        {from && <a href={booking(city, from, to, people, rooms)} target="_blank" rel="noopener noreferrer">Hotels for these nights on Booking.com ›</a>}
      </div>
      <datalist id={listId}>{suggestions.map((h) => <option key={h} value={h} />)}</datalist>
      <div className="um-rows">
        {stay.opts.map((o) => {
          const each = perNightGbp(o, sarRate);
          const gb = Number.isNaN(each) ? 0 : each * nightsN * rooms;
          return (
            <div key={o.id} className="um-row um-row-hotel" data-picked={o.id === chosen?.id || undefined}>
              <label className="um-pick" title="Stay here">
                <input type="radio" name={`stay-${city}`} checked={o.id === chosen?.id} onChange={() => onChange({ ...stay, pick: o.id })} aria-label="Stay here" />
              </label>
              <label className="um-field um-field-hotel"><span>Hotel</span>
                <input list={listId} value={o.name} placeholder={suggestions[0]} maxLength={80} onChange={(e) => set(o.id, { name: e.target.value })} />
              </label>
              <Money value={o.price} cur={o.cur} label="A night, per room" onValue={(v) => set(o.id, { price: v })} onCur={(c) => set(o.id, { cur: c })} />
              <div className="um-row-end">
                {cheap?.id === o.id && <span className="um-tag">Cheapest</span>}
                {gb > 0 && <span className="um-sub-cost">{gbp(gb)} for {nights(nightsN)}</span>}
                {stay.opts.length > 1 && (
                  <button type="button" className="um-x" aria-label="Remove this hotel" onClick={() => onChange({ ...stay, opts: stay.opts.filter((x) => x.id !== o.id) })}>×</button>
                )}
              </div>
            </div>
          );
        })}
        <button type="button" className="um-add" onClick={() => onChange({ ...stay, opts: [...stay.opts, hotel()] })}>Add another hotel</button>
      </div>
    </li>
  );
}

function Row({ k, v, sub }: { k: string; v: number; sub?: string }) {
  return (
    <div className="um-sum-row">
      <dt>{k}{sub && <small>{sub}</small>}</dt>
      <dd>{v > 0 ? gbp(v) : "Not yet"}</dd>
    </div>
  );
}
