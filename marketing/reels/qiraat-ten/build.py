"""Writes index.html from src/template.html and qiraat-1-4.json.

qiraat-1-4.json is what the live app's /api/qiraat/1/4 returned (Hafs's words
from api.quran.com as text_qpc_hafs; the readings from Quranpedia). Refresh it:
  curl -s https://www.tafsir-lab.com/api/qiraat/1/4 > qiraat-1-4.json
Run: python -X utf8 build.py
"""
import html, json, pathlib

HERE = pathlib.Path(__file__).parent
d = json.loads((HERE / "qiraat-1-4.json").read_text(encoding="utf-8"))
cards = d["cards"]
N = len(cards)
STEP, LEFT = 844, 140


def esc(s):
    return html.escape(s, quote=False)


def line(segs):
    return " ".join(f"<mark>{esc(s['text'])}</mark>" if s.get("diff") else esc(s["text"]) for s in segs)


def notes(segs):
    return "".join(f'<div><span class="nw">{esc(s["text"])}</span> {esc(s["note"])}</div>' for s in segs if s.get("note"))


hafs = next(c for c in cards if any(n["en"] == "Ḥafṣ" for n in c["narrators"]))
base = " ".join(esc(s["text"]) for s in hafs["segs"])

out = []
for i, c in enumerate(cards):
    narr = " and ".join(n["en"] for n in c["narrators"])
    nt = notes(c["segs"])
    out.append(
        f'<div class="card" data-i="{i}" data-differs="{"true" if c["differs"] else "false"}" style="left:{LEFT + i * STEP}px">'
        f'<div class="c-head"><div><div class="c-reader">{esc(c["reader"]["en"])}</div><div class="c-narr">{esc(narr)}</div></div>'
        f'<div class="c-ar" lang="ar">{esc(c["reader"]["ar"])}</div></div>'
        f'<div class="c-ayah" lang="ar">{line(c["segs"])}</div>'
        + (f'<div class="c-notes" lang="ar">{nt}</div>' if nt else "")
        + f'<div class="c-foot"><span class="c-verdict">{"Differs from Ḥafṣ" if c["differs"] else "As Ḥafṣ reads it"}</span>'
        + ('<span class="c-listen">Listen</span>' if c["differs"] and c.get("audio") else "")
        + "</div></div>"
    )

dots = "".join(f'<span class="dot{" df" if c["differs"] else ""}"></span>' for c in cards)
dot_w, gap = 14, 14
x0 = (1080 - (N * dot_w + (N - 1) * gap)) / 2
dotx = [round(x0 + i * (dot_w + gap) + dot_w / 2 - 20, 1) for i in range(N)]

counts = [c["reader"]["n"] for c in cards]
slots = "".join(
    f'<span class="s" data-k="{n}">Reader <span class="n">{n}</span> of 10</span>' for n in sorted(set(counts))
) + '<span class="s" data-k="all">All ten readers. Twenty narrators.</span>'

differing = len({c["reader"]["n"] for c in cards if c["differs"]})
sub = f"{differing} of the ten read it differently from Ḥafṣ. Choose a reading to add it."

nafi = cards[0]
assert nafi["reader"]["en"] == "Nāfiʿ"

s = (HERE / "src" / "template.html").read_text(encoding="utf-8")
for k, v in {
    "__HAFS__": base,
    "__CARDS__": "".join(out),
    "__DOTS__": dots,
    "__COUNT__": slots,
    "__SUB__": esc(sub),
    "__NAFI__": line(nafi["segs"]),
    "__NAFI_NOTE__": notes(nafi["segs"]).replace("<div>", "<span>").replace("</div>", "</span>"),
    "__CARRY__": out[0].replace('style="left:140px"', 'style="left:0"').replace('data-i="0"', 'data-i="carry"'),
    "__N__": str(N),
    "__COUNTS__": json.dumps(counts),
    "__DOTX__": json.dumps(dotx),
    "__DOT0__": str(dotx[0]),
}.items():
    assert k in s, k
    s = s.replace(k, v)
assert "__" not in s.replace("window.__timelines", "").replace("__timelines", ""), "unfilled placeholder"
(HERE / "index.html").write_text(s, encoding="utf-8")
print("index.html", N, "cards;", differing, "differ")
