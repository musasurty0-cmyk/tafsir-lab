import type { NoteFile } from "../index";

const notes: NoteFile = {
  points: {
    "H432/2.1.4a": String.raw`
| Acids | Alkalis |
|---|---|
| hydrochloric acid, $\ce{HCl}$ | sodium hydroxide, $\ce{NaOH}$ |
| sulfuric acid, $\ce{H2SO4}$ | potassium hydroxide, $\ce{KOH}$ |
| nitric acid, $\ce{HNO3}$ | ammonia, $\ce{NH3}$ |
| ethanoic acid, $\ce{CH3COOH}$ | |

- An **acid** releases $\ce{H+}$ ions in aqueous solution: $\ce{HCl(aq) -> H+(aq) + Cl-(aq)}$. Acids are **proton donors**.
- A **base** accepts $\ce{H+}$ (a proton acceptor). An **alkali** is a base that dissolves in water and releases $\ce{OH-}$ ions: $\ce{NaOH(aq) -> Na+(aq) + OH-(aq)}$.
- Ammonia makes $\ce{OH-}$ by reacting with water: $\ce{NH3(aq) + H2O(l) <=> NH4+(aq) + OH-(aq)}$.
`,
    "H432/2.1.4b": String.raw`
- A **strong acid** **completely dissociates** in water: $\ce{HCl -> H+ + Cl-}$.
- A **weak acid** only **partially dissociates**: $\ce{CH3COOH <=> CH3COO- + H+}$. Most of the molecules stay whole.

:::mistake Strong is not concentrated
"Strong" is about how much an acid **dissociates**. "Concentrated" is about how much acid is in a volume of water. A dilute solution of a strong acid is still a strong acid.
:::

:::choose
Ethanoic acid is a weak acid. This means that it:
[ ] is always dilute
[x] only partially dissociates into ions in water
[ ] does not release any H⁺ ions
[ ] reacts more slowly because it is less concentrated
---
Weak describes the extent of dissociation: only a small fraction of the molecules release $\ce{H+}$.
:::
`,
    "H432/2.1.4c": String.raw`
At its simplest, neutralisation is $\ce{H+(aq) + OH-(aq) -> H2O(l)}$.

| Acid + | gives | Example |
|---|---|---|
| alkali | salt + water | $\ce{H2SO4 + 2NaOH -> Na2SO4 + 2H2O}$ |
| metal oxide | salt + water | $\ce{2HNO3 + MgO -> Mg(NO3)2 + H2O}$ |
| carbonate | salt + water + carbon dioxide | $\ce{2HCl + CaCO3 -> CaCl2 + H2O + CO2}$ |
| ammonia | ammonium salt | $\ce{NH3 + HCl -> NH4Cl}$ |

:::remember The salt's name
The metal (or ammonium) from the base, and the ending from the acid: hydrochloric → **chloride**, sulfuric → **sulfate**, nitric → **nitrate**, ethanoic → **ethanoate**.
:::

:::check {"kind":"formula","value":"K2SO4"}
What salt forms when sulfuric acid reacts with potassium hydroxide? Give its formula.
---
$\ce{K+}$ and $\ce{SO4^2-}$: potassium sulfate, $\ce{K2SO4}$.
:::
`,
    "H432/2.1.4d": String.raw`
### Making a standard solution
A **standard solution** has an accurately known concentration.
1. Weigh the solid accurately in a weighing bottle; reweigh the empty bottle afterwards (**weighing by difference**).
2. Dissolve it in a beaker in a little distilled water.
3. Transfer to a **volumetric flask**, rinsing the beaker and glass rod into the flask too.
4. Make up to the mark with distilled water, **bottom of the meniscus** on the line at eye level.
5. Stopper and **invert** several times to mix.

### Carrying out a titration
1. Rinse the pipette with the solution it will measure, and the burette with its solution.
2. Pipette 25.0 cm³ into a conical flask; add a few drops of **indicator**; stand it on a white tile.
3. Do a rough titration, then accurate ones, adding the last cm³ **dropwise** and swirling.
4. Repeat until you have **concordant** titres (within 0.10 cm³), and average those.

| Indicator | In acid | In alkali |
|---|---|---|
| phenolphthalein | colourless | pink |
| methyl orange | red | yellow (orange at the end point) |

:::widget lab-titration {}
A full titration: fill, read, add dropwise near the end point, and repeat for concordant results.
:::
`,
    "H432/2.1.4e": String.raw`
:::steps Worked example: from a standard solution to an unknown acid
1.325 g of anhydrous $\ce{Na2CO3}$ ($M = 106.0$) is made up to 250.0 cm³. 25.0 cm³ of it needs a mean titre of 22.50 cm³ of HCl. $\ce{Na2CO3 + 2HCl -> 2NaCl + H2O + CO2}$
+++
In the flask: $1.325 \div 106.0 = 0.01250$ mol in 250.0 cm³.
+++
In 25.0 cm³ (one tenth): $0.001250$ mol of $\ce{Na2CO3}$.
+++
Ratio 1 : 2: $n(\ce{HCl}) = 0.002500$ mol.
+++
$c(\ce{HCl}) = 0.002500 \div 0.02250 = 0.111$ mol dm⁻³.
:::

:::tip For an unstructured question
Write the equation, then work in a line: moles of what you know → ratio → moles of what you want → the answer. Check whether you need to scale up (a 25.0 cm³ portion of a 250 cm³ flask).
:::

:::check {"kind":"number","value":0.0976,"sf":3}
24.40 cm³ of 0.100 mol dm⁻³ NaOH neutralises 25.0 cm³ of an HCl solution. Calculate the concentration of the HCl, in mol dm⁻³.
---
$n(\ce{NaOH}) = 0.100 \times 0.02440 = 0.002440$ mol; ratio 1 : 1; $c = 0.002440 \div 0.0250 = 0.0976$ mol dm⁻³.
:::
`,
    "H432/2.1.5a": String.raw`
| Rule | Oxidation number |
|---|---|
| an uncombined element ($\ce{Fe}$, $\ce{O2}$) | 0 |
| a simple ion ($\ce{Na+}$, $\ce{Cl-}$) | its charge |
| in a compound, the total | 0 |
| in an ion, the total | the ion's charge |
| oxygen | −2 (but −1 in peroxides, $\ce{H2O2}$) |
| hydrogen | +1 (but −1 in metal hydrides, $\ce{NaH}$) |
| fluorine | always −1 |
| Group 1 / Group 2 metals | +1 / +2 |

:::steps Worked example: Mn in $\ce{MnO4-}$
+++
4 oxygens: $4 \times (-2) = -8$.
+++
The total must be the ion's charge, $-1$: $\text{Mn} + (-8) = -1$.
+++
Mn is **+7**.
:::

:::check {"kind":"number","value":6,"sf":1}
What is the oxidation number of sulfur in $\ce{H2SO4}$? (Give the number.)
---
$2(+1) + S + 4(-2) = 0$, so $S = +6$.
:::
`,
    "H432/2.1.5b": String.raw`
Use the oxidation numbers to balance the charges, just like ionic charges:

| Name | Oxidation numbers | Formula |
|---|---|---|
| iron(III) oxide | Fe +3, O −2 | $\ce{Fe2O3}$ |
| copper(I) oxide | Cu +1, O −2 | $\ce{Cu2O}$ |
| lead(II) nitrate | Pb +2, $\ce{NO3-}$ −1 | $\ce{Pb(NO3)2}$ |
`,
    "H432/2.1.5c": String.raw`
When an element can have more than one oxidation number, a **Roman numeral** in the name gives it:
- iron(II) chloride, $\ce{FeCl2}$, and iron(III) chloride, $\ce{FeCl3}$;
- in oxyanions too: **sulfate(VI)** is $\ce{SO4^2-}$ (S is +6), **sulfate(IV)** is $\ce{SO3^2-}$; **nitrate(V)** is $\ce{NO3-}$, **nitrate(III)** is $\ce{NO2-}$; **chlorate(I)** is $\ce{ClO-}$.

:::check {"kind":"formula","value":"KMnO4"}
Potassium manganate(VII) contains $\ce{K+}$ and a manganate(VII) ion with four oxygens. Write its formula.
---
Mn +7 and four O at −2 gives $-1$: $\ce{MnO4-}$. With $\ce{K+}$: $\ce{KMnO4}$.
:::
`,
    "H432/2.1.5d": String.raw`
| | Electrons | Oxidation number |
|---|---|---|
| **Oxidation** | **loss** of electrons | **increases** |
| **Reduction** | **gain** of electrons | **decreases** |

:::remember OIL RIG
**O**xidation **I**s **L**oss, **R**eduction **I**s **G**ain (of electrons).
:::

A **redox** reaction has both. The **oxidising agent** takes electrons and is itself **reduced**; the **reducing agent** gives electrons and is **oxidised**.

:::widget redox {}
Pick a reaction: each element's oxidation number before and after, and what was oxidised and reduced.
:::
`,
    "H432/2.1.5e": String.raw`
Reactive metals react with acids to give a **salt and hydrogen**:
$$\ce{Mg(s) + 2HCl(aq) -> MgCl2(aq) + H2(g)}$$
$$\ce{Zn(s) + H2SO4(aq) -> ZnSO4(aq) + H2(g)}$$

- The metal is **oxidised**: Mg goes from 0 to +2.
- The hydrogen is **reduced**: from +1 to 0.
- The chloride or sulfate ions don't change: they're spectators.

Ionic equation: $\ce{Mg(s) + 2H+(aq) -> Mg^2+(aq) + H2(g)}$
`,
    "H432/2.1.5f": String.raw`
For an unfamiliar reaction:
1. Write the oxidation number of **every** element on both sides.
2. Find the ones that **change**: up is oxidised, down is reduced.
3. The change in oxidation number is the number of electrons transferred per atom.

:::choose
In $\ce{2Fe^3+ + 2I- -> 2Fe^2+ + I2}$, which species is the oxidising agent?
[x] $\ce{Fe^3+}$
[ ] $\ce{I-}$
[ ] $\ce{Fe^2+}$
[ ] $\ce{I2}$
---
Iron goes from +3 to +2 (reduced), so $\ce{Fe^3+}$ takes electrons: it's the oxidising agent. Iodide goes from −1 to 0 (oxidised).
:::
`,
  },
};

export default notes;
