import type { NoteFile } from "../index";

const notes: NoteFile = {
  points: {
    "H432/4.1.1a": String.raw`
### The stem: the longest carbon chain
| Carbons | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 |
|---|---|---|---|---|---|---|---|---|---|---|
| Stem | meth- | eth- | prop- | but- | pent- | hex- | hept- | oct- | non- | dec- |

### The suffix or prefix: the functional group
| Group | Suffix / prefix | Example |
|---|---|---|
| alkane | -ane | propane |
| alkene | -ene | propene |
| alcohol | -ol | propan-1-ol |
| haloalkane | chloro-, bromo-, iodo- | 1-chloropropane |
| aldehyde | -al | propanal |
| ketone | -one | propanone |
| carboxylic acid | -oic acid | propanoic acid |

### The rules
1. Find the **longest chain**: that's the stem.
2. Number it to give the functional group, then the side chains, the **lowest numbers**.
3. Name **side chains** (methyl, ethyl…) with their position; use **di-**, **tri-** for repeats.
4. Put prefixes in **alphabetical order** (ignoring di-, tri-).
5. Commas between numbers, hyphens between numbers and letters: **2,2-dimethylbutane**, **3-ethyl-2-methylpentane**.

:::mistake The longest chain isn't always drawn in a straight line
Trace every route through the carbons. A chain that "bends" round a corner still counts.
:::
`,
    "H432/4.1.1b": String.raw`
For butane, four ways to write the same molecule:

| Kind | What it shows | Butane |
|---|---|---|
| **General formula** | the algebra for the whole series | $\ce{C_nH_{2n+2}}$ (alkanes) |
| **Structural formula** | the arrangement, with minimal detail | $\ce{CH3CH2CH2CH3}$ or $\ce{CH3(CH2)2CH3}$ |
| **Displayed formula** | every atom and every bond | all 13 bonds drawn |
| **Skeletal formula** | carbon chain as zig-zag lines, no C or H on carbons | a zig-zag of three lines |

:::tip Reading skeletal formulae
Every corner and every end is a carbon. Each carbon has enough hydrogens to make four bonds. Functional groups (and the H on them, like $\ce{-OH}$) are always drawn in.
:::
`,
    "H432/4.1.1c": String.raw`
| Term | Meaning |
|---|---|
| **Homologous series** | compounds with the same functional group, each member differing by $\ce{CH2}$ |
| **Functional group** | the group of atoms responsible for a compound's characteristic reactions |
| **Alkyl group** | an alkane minus one H, $\ce{C_nH_{2n+1}}$, e.g. methyl $\ce{-CH3}$ |
| **Aliphatic** | carbon atoms in straight chains, branched chains, or non-aromatic rings |
| **Alicyclic** | aliphatic, with the carbons in a non-aromatic ring |
| **Aromatic** | contains a benzene ring |
| **Saturated** | only single C–C bonds |
| **Unsaturated** | contains C=C (or C≡C) multiple bonds |

Members of a homologous series have **similar chemical reactions** and a **gradual trend in physical properties** (like boiling point).
`,
    "H432/4.1.1d": String.raw`
Use the general formula with the number of carbons:

| Series | General formula | With 5 carbons |
|---|---|---|
| alkanes | $\ce{C_nH_{2n+2}}$ | $\ce{C5H12}$ |
| alkenes | $\ce{C_nH_{2n}}$ | $\ce{C5H10}$ |
| alcohols | $\ce{C_nH_{2n+1}OH}$ | $\ce{C5H11OH}$ |
| cycloalkanes | $\ce{C_nH_{2n}}$ | $\ce{C5H10}$ |

:::check {"kind":"formula","value":"C8H18"}
What is the molecular formula of the alkane with 8 carbon atoms?
---
$\ce{C_nH_{2n+2}}$ with $n = 8$: $\ce{C8H18}$ (octane).
:::
`,
    "H432/4.1.1e": String.raw`
:::key Structural isomers
Compounds with the **same molecular formula** but **different structural formulae**.
:::

Three kinds:
- **Chain**: a different carbon skeleton (straight or branched). $\ce{C4H10}$: butane and 2-methylpropane.
- **Position**: the functional group in a different place. Propan-1-ol and propan-2-ol.
- **Functional group**: a different functional group. Propanal and propanone ($\ce{C3H6O}$).

:::steps Worked example: the isomers of $\ce{C5H12}$
+++
A straight chain of 5: **pentane**.
+++
A chain of 4 with a methyl on carbon 2: **2-methylbutane**.
+++
A chain of 3 with two methyls on carbon 2: **2,2-dimethylpropane**.
+++
That's all three. (A methyl on carbon 3 of butane is the same as on carbon 2, counted from the other end.)
:::
`,
    "H432/4.1.1f": String.raw`
When a covalent bond breaks, the pair of electrons goes one of two ways:

| | Homolytic fission | Heterolytic fission |
|---|---|---|
| The electrons | **one to each** atom | **both to one** atom |
| Makes | two **radicals** | a **positive ion** and a **negative ion** |
| Example | $\ce{Cl-Cl -> Cl^. + Cl^.}$ | $\ce{H-Br -> H+ + Br-}$ |

:::remember "Homo" = the same
Homolytic: both atoms get the same (one electron each). Heterolytic: they get different amounts (two and none).
:::
`,
    "H432/4.1.1g": String.raw`
:::key Radical
A species with an **unpaired electron**.
:::

Shown with a **dot**: $\ce{Cl^.}$, $\ce{CH3^.}$. Radicals are very reactive, because the unpaired electron readily pairs up by forming a bond.
`,
    "H432/4.1.1h": String.raw`
A **curly arrow** shows the **movement of a pair of electrons**.

- It **starts** at the electrons: a **bond** (the middle of the line) or a **lone pair**.
- It **ends** where the pair goes: to an **atom** (heterolytic fission, the atom takes the pair), or **between two atoms** (a new covalent bond forms).

:::mistake Arrows go from electrons, never from atoms or charges
An arrow starting from a $+$ sign, or from an atom's symbol rather than its lone pair, scores nothing.
:::
`,
    "H432/4.1.1i": String.raw`
A **reaction mechanism** shows step by step how a reaction happens: the curly arrows, the **partial charges** ($\delta+$, $\delta-$) on polar bonds, any **lone pairs**, and the **intermediates** (like carbocations), with their charges.

:::widget mechanism {"reaction": "hbr"}
A complete mechanism: dipole, curly arrows, carbocation, lone pair, product.
:::

:::exam The mechanism checklist
- dipoles on every polar bond involved,
- each arrow from a bond or lone pair,
- lone pairs and charges on ions and intermediates,
- the correct product.
:::
`,
    "H432/4.1.2a": String.raw`
Alkanes are **saturated** hydrocarbons, $\ce{C_nH_{2n+2}}$: they contain only single C–C and C–H bonds.

Each of these is a **σ-bond**: the orbitals overlap **directly between** the two bonding atoms. The atoms can **rotate freely** about a σ-bond, since twisting doesn't change the overlap.

:::tip Compare with alkenes
Alkanes: σ-bonds only, free rotation. Alkenes: a σ and a π-bond in C=C, so no rotation there (4.1.3).
:::
`,
    "H432/4.1.2b": String.raw`
Each carbon in an alkane has **four bonded pairs** of electrons around it. They repel equally and get as far apart as possible: **tetrahedral**, bond angle **109.5°**.

:::widget lab-shapes {}
Choose $\ce{CH4}$ and turn it: every H–C–H angle is 109.5°.
:::
`,
    "H432/4.1.2c": String.raw`
Alkanes are held together by **London forces** (induced dipole–dipole).

:::widget alkane-bp {}
Boiling points of the straight-chain alkanes, and of the three isomers of $\ce{C5H12}$.
:::

**Longer chains, higher boiling points.** More electrons and a larger surface area of contact between molecules, so stronger London forces, so more energy is needed to overcome them.

**More branching, lower boiling points.** Branched molecules can't get as close together, so there are **fewer points of contact** and the London forces are weaker.

:::exam Full marks on boiling points
"Pentane has more surface contact between molecules than 2,2-dimethylpropane, so **stronger London forces**, which need **more energy to overcome**." Name the force, compare the strength, and link to energy.
:::
`,
    "H432/4.1.2d": String.raw`
Alkanes don't react with most reagents (acids, bases, oxidising agents), because:

- C–C and C–H bonds have **high bond enthalpies**: they're hard to break.
- They have **very low polarity** (carbon and hydrogen have similar electronegativities), so there are no $\delta+$ or $\delta-$ sites to attract **nucleophiles** or **electrophiles**.

They do burn, and react with halogens in UV light, both through radicals or high temperatures.
`,
    "H432/4.1.2e": String.raw`
### Complete combustion
With plenty of oxygen: carbon dioxide and water. Alkanes release a lot of energy, so they're used as **fuels**.
$$\ce{C8H18 + 12.5O2 -> 8CO2 + 9H2O}$$

### Incomplete combustion
With a **limited** supply of oxygen: **carbon monoxide** (or carbon, as soot) and water.
$$\ce{CH4 + 1.5O2 -> CO + 2H2O}$$

:::key Why carbon monoxide is dangerous
CO is **toxic**: it binds to **haemoglobin** in red blood cells, stopping it carrying oxygen. It's colourless and odourless, so it can't be detected without an alarm. Boilers need good ventilation and regular servicing.
:::

:::tip Balancing combustion
C first, then H, then O last. Halves are fine (12.5 $\ce{O2}$), or double everything.
:::
`,
    "H432/4.1.2f": String.raw`
In **ultraviolet light**, alkanes react with chlorine or bromine: a hydrogen is replaced by a halogen. This is **radical substitution**.
$$\ce{CH4 + Cl2 ->[UV] CH3Cl + HCl}$$

:::steps The mechanism
+++
**Initiation**: UV light breaks the Cl–Cl bond by **homolytic fission**, making two radicals.
$\ce{Cl2 -> 2Cl^.}$
+++
**Propagation** (a chain reaction: a radical is used and another made):
$\ce{Cl^. + CH4 -> CH3^. + HCl}$
$\ce{CH3^. + Cl2 -> CH3Cl + Cl^.}$
The new $\ce{Cl^.}$ goes on to react with another methane.
+++
**Termination**: two radicals meet and form a stable molecule, ending the chain.
$\ce{Cl^. + Cl^. -> Cl2}$
$\ce{CH3^. + Cl^. -> CH3Cl}$
$\ce{CH3^. + CH3^. -> C2H6}$
:::

:::tip Checking a propagation step
Each step has **one radical on each side**, and the two steps added together give the overall equation.
:::
`,
    "H432/4.1.2g": String.raw`
Radical substitution is a poor way to make one pure product:

- **Further substitution**: the $\ce{Cl^.}$ radicals can attack $\ce{CH3Cl}$ as well, giving $\ce{CH2Cl2}$, $\ce{CHCl3}$ and $\ce{CCl4}$.
- **Different positions**: in a longer chain, any hydrogen can be replaced, so you get a **mixture of isomers** (e.g. 1-chloropropane and 2-chloropropane).

So the products have to be separated, and the yield of the one you want is low.

:::exam Two limitations
Give both: further substitution, and substitution at different positions on the chain. Each gives a **mixture of products**.
:::
`,
  },
};

export default notes;
