"use client";

/**
 * /umrah: plan an ʿumrah from London, step by step, in the order you travel:
 * fly to Madinah, stay, the Haramain train to Makkah, stay, fly home.
 *
 * Nothing is fetched or booked. Each step builds the search for its dates
 * (Skyscanner for flights, Booking.com for hotels, the Haramain site for the
 * train). You write in the prices you find, pick one option per step, and the
 * trip adds itself up. Dates follow from each other: the Madinah nights decide
 * the train day, the Makkah nights decide the day home.
 *
 * The plan is kept in this browser (localStorage). "Copy link" puts the whole
 * plan in the link's #fragment, which never reaches the server, so a plan can
 * go to a travelling companion without an account.
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";

type Cur = "GBP" | "SAR";
type Flight = { id: string; date: string; price: string; note: string };
type Hotel = { id: string; name: string; price: string; cur: Cur };
type Stay = { nights: number; opts: Hotel[]; pick: string | null };
type Plan = {
  v: 1;
  travellers: number;
  rooms: number;
  sar: number;                                   // riyals to the pound
  out: { month: string; opts: Flight[]; pick: string | null; nextDay: boolean };
  med: Stay;
  train: { time: string; cls: "economy" | "business"; price: string; cur: Cur };
  mak: Stay;
  back: { from: "jed" | "med"; month: string; opts: Flight[]; pick: string | null };
};

const KEY = "tl-umrah:v1";
const BEFORE_SHARE = "tl-umrah:before-shared-link";
const SHARED_FLAG = "tl-umrah:opened-shared";

const uid = () => Math.random().toString(36).slice(2, 9);
const flight = (date = ""): Flight => ({ id: uid(), date, price: "", note: "" });
const hotel = (): Hotel => ({ id: uid(), name: "", price: "", cur: "SAR" });

function nextMonth(): string {
  const d = new Date();
  d.setDate(1); d.setMonth(d.getMonth() + 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function fresh(): Plan {
  const m = nextMonth();
  return {
    v: 1, travellers: 1, rooms: 1, sar: 4.75,
    out: { month: m, opts: [flight(), flight()], pick: null, nextDay: false },
    med: { nights: 4, opts: [hotel()], pick: null },
    train: { time: "", cls: "economy", price: "", cur: "SAR" },
    mak: { nights: 5, opts: [hotel()], pick: null },
    back: { from: "jed", month: m, opts: [flight()], pick: null },
  };
}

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
const skyBoth = (dep: string, back: string, home: string, n: number) =>
  `https://www.skyscanner.net/transport/d/lond/${dep}/med/${home}/${back}/lond/?adultsv2=${n}&cabinclass=economy`;
const booking = (city: string, a: string, b: string, n: number, rooms: number) =>
  `https://www.booking.com/searchresults.en-gb.html?ss=${encodeURIComponent(city)}&checkin=${a}&checkout=${b}&group_adults=${n}&no_rooms=${rooms}&group_children=0`;
const HHR = "https://sar.hhr.sa/";

const HOTELS = {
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
  return s.opts.find((o) => o.id === s.pick) ?? s.opts.find((o) => !Number.isNaN(num(o.price))) ?? null;
}

/* ── Share links: the plan as base64url JSON in the fragment ── */
function encodePlan(p: Plan) {
  const bytes = new TextEncoder().encode(JSON.stringify(p));
  let s = ""; bytes.forEach((b) => { s += String.fromCharCode(b); });
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function decodePlan(s: string): Plan | null {
  try {
    const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/"));
    const p = JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0))));
    return p && p.v === 1 ? { ...fresh(), ...p } : null;
  } catch { return null; }
}

export default function UmrahPlanner() {
  const [plan, setPlan] = useState<Plan | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [shared, setShared] = useState(false);

  // The plan lives in this browser; a shared link opens the plan it carries.
  useEffect(() => {
    const m = location.hash.match(/p=([A-Za-z0-9_-]+)/);
    const fromLink = m ? decodePlan(m[1]) : null;
    const stored = (): Plan | null => {
      try { const raw = localStorage.getItem(KEY); return raw ? { ...fresh(), ...JSON.parse(raw) } : null; } catch { return null; }
    };
    /* A shared plan is saved at once, with the reader's own put aside, so the
       page reads the same plan however many times this runs. */
    if (fromLink) {
      const mine = stored();
      try {
        if (mine) { localStorage.setItem(BEFORE_SHARE, JSON.stringify(mine)); sessionStorage.setItem(SHARED_FLAG, "1"); }
        localStorage.setItem(KEY, JSON.stringify(fromLink));
      } catch { /* private mode: still shown this visit */ }
      history.replaceState(null, "", location.pathname);
    }
    let flagged = false;
    try { flagged = sessionStorage.getItem(SHARED_FLAG) === "1"; } catch { /* no session storage */ }
    /* eslint-disable react-hooks/set-state-in-effect */
    setShared(flagged);
    setPlan(fromLink ?? stored() ?? fresh());
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  useEffect(() => {
    if (!plan) return;
    try { localStorage.setItem(KEY, JSON.stringify(plan)); } catch { /* private mode: still works this visit */ }
  }, [plan]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  const up = useCallback((f: (p: Plan) => Plan) => setPlan((p) => (p ? f(p) : p)), []);

  const derived = useMemo(() => {
    if (!plan) return null;
    const n = plan.travellers;
    const out = chosenFlight(plan.out.opts, plan.out.pick);
    const dep = out.chosen?.date ?? "";
    const arrive = dep ? addDays(dep, plan.out.nextDay ? 1 : 0) : "";
    const trainDay = arrive ? addDays(arrive, plan.med.nights) : "";
    const homeDay = trainDay ? addDays(trainDay, plan.mak.nights) : "";
    const back = chosenFlight(plan.back.opts, plan.back.pick);
    const toGbp = (v: number, cur: Cur) => (cur === "GBP" ? v : v / (plan.sar || 4.75));

    const medH = chosenHotel(plan.med), makH = chosenHotel(plan.mak);
    const parts = {
      flights: ((num(out.chosen?.price ?? "") || 0) + (num(back.chosen?.price ?? "") || 0)) * n,
      madinah: medH ? (toGbp(num(medH.price), medH.cur) || 0) * plan.med.nights * plan.rooms : 0,
      train: (toGbp(num(plan.train.price), plan.train.cur) || 0) * n,
      makkah: makH ? (toGbp(num(makH.price), makH.cur) || 0) * plan.mak.nights * plan.rooms : 0,
    };
    const total = parts.flights + parts.madinah + parts.train + parts.makkah;
    return { n, out, dep, arrive, trainDay, homeDay, back, medH, makH, parts, total, toGbp };
  }, [plan]);

  if (!plan || !derived) return <main className="um" aria-busy="true" />;
  const d = derived;
  const n = plan.travellers;

  const copyLink = async () => {
    const url = `${location.origin}/umrah#p=${encodePlan(plan)}`;
    try { await navigator.clipboard.writeText(url); setToast("Link copied. Whoever opens it sees this plan."); }
    catch { window.prompt("Copy this link", url); }
  };
  const startAgain = () => {
    if (!window.confirm("Clear this plan and start again?")) return;
    setPlan(fresh()); setShared(false);
  };
  const undoShared = () => {
    try { const raw = localStorage.getItem(BEFORE_SHARE); if (raw) setPlan({ ...fresh(), ...JSON.parse(raw) }); } catch { /* gone */ }
    keepShared();
  };
  const keepShared = () => {
    try { sessionStorage.removeItem(SHARED_FLAG); } catch { /* nothing to clear */ }
    setShared(false);
  };

  const backHome = plan.back.from;
  const backMismatch = d.back.chosen?.date && d.homeDay && d.back.chosen.date !== d.homeDay;

  return (
    <main className="um">
      <header className="um-top">
        <Link href="/" prefetch={false} className="um-brand"><span className="um-mark" aria-hidden>T</span>Tafsir Lab</Link>
      </header>

      <section className="um-hero">
        <p className="um-hero-ar" lang="ar" dir="rtl">لَبَّيْكَ اللَّهُمَّ عُمْرَةً</p>
        <h1 className="um-title">Plan your ʿumrah.</h1>
        <p className="um-sub">London to Madinah, the train to Makkah, and home. Find the cheapest days on Skyscanner, write in the prices you see, and the trip adds itself up.</p>
      </section>

      <div className="um-bar">
        <div className="um-bar-in">
          <div className="um-total">
            <b>{d.total ? gbp(d.total) : "£0"}</b>
            <span>{n > 1 && d.total ? `${gbp(d.total / n)} each` : "so far"}</span>
          </div>
          <div className="um-bar-tools">
            <button type="button" className="um-tool" onClick={copyLink}>Copy link</button>
            <button type="button" className="um-tool" onClick={startAgain}>Start again</button>
          </div>
        </div>
      </div>

      {shared && (
        <div className="um-note">
          <span>You opened a shared plan. Your own is kept aside.</span>
          <span className="um-note-act">
            <button type="button" onClick={keepShared}>Keep this one</button>
            <button type="button" onClick={undoShared}>Go back to mine ›</button>
          </span>
        </div>
      )}

      <section className="um-who">
        <Stepper label="Travellers" value={plan.travellers} min={1} max={9} onChange={(v) => up((p) => ({ ...p, travellers: v }))} />
        <Stepper label="Rooms" value={plan.rooms} min={1} max={9} onChange={(v) => up((p) => ({ ...p, rooms: v }))} />
        <label className="um-rate">
          <span>£1 =</span>
          <RateInput value={plan.sar} onChange={(v) => up((p) => ({ ...p, sar: v }))} />
          <span>SAR</span>
        </label>
      </section>

      <ol className="um-steps">
        {/* 1. Fly to Madinah */}
        <li className="um-step">
          <StepHead n={1} title="Fly to Madinah" when={d.dep ? `${fmtDay(d.dep)}${plan.out.nextDay ? `, landing ${fmtDay(d.arrive)}` : ""}` : "Choose a day"} cost={(num(d.out.chosen?.price ?? "") || 0) * n} />
          <div className="um-find">
            <input type="month" value={plan.out.month} onChange={(e) => up((p) => ({ ...p, out: { ...p.out, month: e.target.value } }))} aria-label="Month to search" />
            <a href={skyMonth("lond", "med", plan.out.month, n)} target="_blank" rel="noopener noreferrer">Cheapest days in {fmtMonth(plan.out.month)} on Skyscanner ›</a>
          </div>
          <p className="um-hint">Every London airport to Madinah, one way. Write the best few days below, per person.</p>
          <FlightRows
            name="out" opts={plan.out.opts} pick={d.out.chosen?.id ?? null} cheapest={d.out.cheapest?.id ?? null}
            link={(o) => skyDay("lond", "med", o.date, n)}
            onPick={(id) => up((p) => ({ ...p, out: { ...p.out, pick: id } }))}
            onChange={(opts) => up((p) => ({ ...p, out: { ...p.out, opts } }))}
            fresh={() => flight()}
          />
          <label className="um-check">
            <input type="checkbox" checked={plan.out.nextDay} onChange={(e) => up((p) => ({ ...p, out: { ...p.out, nextDay: e.target.checked } }))} />
            Lands the next day
          </label>
        </li>

        {/* 2. Madinah */}
        <StayStep
          n={2} city="Madinah" stay={plan.med} from={d.arrive} nights={plan.med.nights} people={n} rooms={plan.rooms}
          suggestions={HOTELS.med} chosen={d.medH} cost={d.parts.madinah} sarRate={plan.sar}
          onChange={(med) => up((p) => ({ ...p, med }))}
        />

        {/* 3. Train */}
        <li className="um-step">
          <StepHead n={3} title="Train to Makkah" when={d.trainDay ? `${fmtDay(d.trainDay)}${plan.train.time ? `, ${plan.train.time}` : ""}` : "After your nights in Madinah"} cost={d.parts.train} />
          <p className="um-hint">The Haramain high-speed train, Madinah station to Makkah station. Times and fares are on the railway&rsquo;s own site.</p>
          <div className="um-train">
            <div className="um-seg" role="radiogroup" aria-label="Class">
              {(["economy", "business"] as const).map((c) => (
                <button key={c} type="button" role="radio" aria-checked={plan.train.cls === c}
                  onClick={() => up((p) => ({ ...p, train: { ...p.train, cls: c } }))}>{c === "economy" ? "Economy" : "Business"}</button>
              ))}
            </div>
            <label className="um-field um-field-time"><span>Leaves</span>
              <input type="time" value={plan.train.time} onChange={(e) => up((p) => ({ ...p, train: { ...p.train, time: e.target.value } }))} />
            </label>
            <Money value={plan.train.price} cur={plan.train.cur} label="Fare per person"
              onValue={(v) => up((p) => ({ ...p, train: { ...p.train, price: v } }))}
              onCur={(c) => up((p) => ({ ...p, train: { ...p.train, cur: c } }))} />
          </div>
          <a className="um-link" href={HHR} target="_blank" rel="noopener noreferrer">Times and tickets on sar.hhr.sa ›</a>
        </li>

        {/* 4. Makkah */}
        <StayStep
          n={4} city="Makkah" stay={plan.mak} from={d.trainDay} nights={plan.mak.nights} people={n} rooms={plan.rooms}
          suggestions={HOTELS.mak} chosen={d.makH} cost={d.parts.makkah} sarRate={plan.sar}
          onChange={(mak) => up((p) => ({ ...p, mak }))}
        />

        {/* 5. Home */}
        <li className="um-step">
          <StepHead n={5} title="Fly home" when={d.back.chosen?.date ? fmtDay(d.back.chosen.date) : d.homeDay ? `${fmtDay(d.homeDay)}, when your Makkah stay ends` : "Choose a day"} cost={(num(d.back.chosen?.price ?? "") || 0) * n} />
          <div className="um-seg um-seg-from" role="radiogroup" aria-label="Fly home from">
            {(["jed", "med"] as const).map((a) => (
              <button key={a} type="button" role="radio" aria-checked={backHome === a}
                onClick={() => up((p) => ({ ...p, back: { ...p.back, from: a } }))}>{a === "jed" ? "From Jeddah" : "From Madinah"}</button>
            ))}
          </div>
          <div className="um-find">
            <input type="month" value={plan.back.month} onChange={(e) => up((p) => ({ ...p, back: { ...p.back, month: e.target.value } }))} aria-label="Month to search" />
            <a href={skyMonth(backHome, "lond", plan.back.month, n)} target="_blank" rel="noopener noreferrer">Cheapest days in {fmtMonth(plan.back.month)} on Skyscanner ›</a>
          </div>
          <FlightRows
            name="back" opts={plan.back.opts} pick={d.back.chosen?.id ?? null} cheapest={d.back.cheapest?.id ?? null}
            link={(o) => skyDay(backHome, "lond", o.date, n)}
            onPick={(id) => up((p) => ({ ...p, back: { ...p.back, pick: id } }))}
            onChange={(opts) => up((p) => ({ ...p, back: { ...p.back, opts } }))}
            fresh={() => flight(d.homeDay)}
          />
          {backMismatch && (
            <p className="um-warn">Your Makkah stay ends {fmtDay(d.homeDay)}, but this flight leaves {fmtDay(d.back.chosen!.date)}. Change the nights in Makkah or pick another day.</p>
          )}
          {d.dep && d.back.chosen?.date && (
            <a className="um-link" href={skyBoth(d.dep, d.back.chosen.date, backHome, n)} target="_blank" rel="noopener noreferrer">
              Price both flights together on Skyscanner ›
            </a>
          )}
        </li>
      </ol>

      <section className="um-sum" aria-label="The whole trip">
        <h2>The whole trip.</h2>
        <dl>
          <Row k="Flights" v={d.parts.flights} sub={n > 1 ? `${n} travellers` : undefined} />
          <Row k={`Madinah, ${plan.med.nights} ${plan.med.nights === 1 ? "night" : "nights"}`} v={d.parts.madinah} sub={d.medH?.name || undefined} />
          <Row k="Train" v={d.parts.train} sub={plan.train.cls === "business" ? "Business" : "Economy"} />
          <Row k={`Makkah, ${plan.mak.nights} ${plan.mak.nights === 1 ? "night" : "nights"}`} v={d.parts.makkah} sub={d.makH?.name || undefined} />
        </dl>
        <div className="um-sum-total">
          <span>Total</span>
          <b>{gbp(d.total)}</b>
        </div>
        {n > 1 && <p className="um-sum-each">{gbp(d.total / n)} each, or {sarFmt(d.total * plan.sar)} in all.</p>}
        {d.dep && d.back.chosen?.date && (
          <p className="um-sum-each">{fmtDay(d.dep)} to {fmtDay(d.back.chosen.date)}.</p>
        )}
        <p className="um-fine">Planning only. Prices are the ones you typed; nothing is booked or saved anywhere but this browser.</p>
      </section>

      {toast && <div className="um-toast" role="status">{toast}</div>}
    </main>
  );
}

/* ── Pieces ── */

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

function StayStep({ n, city, stay, from, nights, people, rooms, suggestions, chosen, cost, sarRate, onChange }: {
  n: number; city: string; stay: Stay; from: string; nights: number; people: number; rooms: number;
  suggestions: string[]; chosen: Hotel | null; cost: number; sarRate: number; onChange: (s: Stay) => void;
}) {
  const to = from ? addDays(from, nights) : "";
  const set = (id: string, patch: Partial<Hotel>) => onChange({ ...stay, opts: stay.opts.map((o) => (o.id === id ? { ...o, ...patch } : o)) });
  const listId = `um-hotels-${n}`;
  return (
    <li className="um-step">
      <StepHead n={n} title={`Stay in ${city}`} when={from ? `${fmtDay(from)} to ${fmtDay(to)}` : `Nights in ${city}`} cost={cost} />
      <div className="um-find">
        <Stepper label="Nights" value={nights} min={1} max={30} onChange={(v) => onChange({ ...stay, nights: v })} />
        {from && <a href={booking(city, from, to, people, rooms)} target="_blank" rel="noopener noreferrer">Hotels for these nights on Booking.com ›</a>}
      </div>
      <datalist id={listId}>{suggestions.map((h) => <option key={h} value={h} />)}</datalist>
      <div className="um-rows">
        {stay.opts.map((o) => {
          const each = num(o.price);
          const gb = Number.isNaN(each) ? 0 : (o.cur === "GBP" ? each : each / (sarRate || 4.75)) * nights * rooms;
          return (
            <div key={o.id} className="um-row um-row-hotel" data-picked={o.id === chosen?.id || undefined}>
              <label className="um-pick" title="Stay here">
                <input type="radio" name={`stay-${n}`} checked={o.id === chosen?.id} onChange={() => onChange({ ...stay, pick: o.id })} aria-label="Stay here" />
              </label>
              <label className="um-field um-field-hotel"><span>Hotel</span>
                <input list={listId} value={o.name} placeholder={suggestions[0]} maxLength={80} onChange={(e) => set(o.id, { name: e.target.value })} />
              </label>
              <Money value={o.price} cur={o.cur} label="A night, per room" onValue={(v) => set(o.id, { price: v })} onCur={(c) => set(o.id, { cur: c })} />
              <div className="um-row-end">
                {gb > 0 && <span className="um-sub-cost">{gbp(gb)} for {nights} {nights === 1 ? "night" : "nights"}</span>}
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
