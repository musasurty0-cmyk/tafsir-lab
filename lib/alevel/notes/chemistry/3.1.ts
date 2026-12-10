import type { NoteFile } from "../index";

const notes: NoteFile = {
  points: {
    "H432/3.1.1a": String.raw`
The periodic table arranges the elements:
- in order of increasing **atomic (proton) number**;
- in **periods** (rows), across which physical and chemical properties change in a pattern that **repeats** in the next period: **periodicity**;
- in **groups** (columns) of elements with the **same outer electron configuration**, and so similar chemical properties.
`,
    "H432/3.1.1b": String.raw`
Across Periods 2 and 3, the outer sub-shells fill in the same pattern: $s^1$, $s^2$, then $p^1$ to $p^6$.

| Block | Highest-energy electron in | Groups |
|---|---|---|
| s-block | an s sub-shell | 1 and 2 |
| p-block | a p sub-shell | 13 to 18 |
| d-block | a d sub-shell | the transition elements |

:::widget orbitals {}
Step across Period 3 (Z = 11 to 18): 3s fills, then 3p.
:::
`,
    "H432/3.1.1c": String.raw`
:::key First ionisation energy
The energy required to remove **one electron from each atom in one mole of gaseous atoms**, forming one mole of gaseous 1+ ions:
$$\ce{Na(g) -> Na+(g) + e-}$$
:::

Three factors decide it: **nuclear charge** (more protons, more attraction), **atomic radius** (further out, less attraction), and **shielding** by inner electrons (more shielding, less attraction).

:::widget ionisation {}
First ionisation energies of the first 20 elements, and the successive ionisation energies of one element. Look for the patterns and the jumps.
:::

### Across a period: generally increases
More protons, the electrons added to the **same shell** (similar shielding), so the atom gets smaller and the outer electron is held more tightly.

**Two dips** (in Period 2 and again in Period 3):
- **Be → B** (and Mg → Al): B's outer electron is in a **2p** sub-shell, higher in energy than 2s, so easier to remove.
- **N → O** (and P → S): O's 2p has its first **paired** electrons; the **repulsion** between the pair makes one easier to remove.

### Down a group: decreases
More shells: a **larger radius** and **more shielding**. These outweigh the extra protons, so the outer electron is held less tightly.

### Successive ionisation energies
Each electron removed is harder than the last (removed from an increasingly positive ion). A **big jump** shows the next electron is in a shell **closer to the nucleus**. The number of electrons removed before the first big jump is the **group number** (for groups 1 to 7).

:::exam Explaining a trend
Name all three factors, say which way each changes, and say which wins: "Down the group, the atomic radius and shielding increase, which outweighs the increase in nuclear charge, so the attraction for the outer electron decreases."
:::
`,
    "H432/3.1.1d": String.raw`
:::key Metallic bonding
The strong **electrostatic attraction** between **cations** (positive metal ions) and **delocalised electrons**.
:::

Metal atoms give up their outer electrons into a "sea" shared by the whole structure, leaving a **giant metallic lattice** of cations. All metals have this structure.
`,
    "H432/3.1.1e": String.raw`
In a **giant covalent lattice**, every atom is joined to its neighbours by strong covalent bonds, throughout the whole structure.

| | Bonds per carbon | Structure | Conducts? |
|---|---|---|---|
| **Diamond** | 4 | tetrahedral, 3D network | no: no free electrons |
| **Graphite** | 3 | flat hexagonal **layers**, weak London forces between them; one electron per carbon **delocalised** | **yes**, along the layers |
| **Graphene** | 3 | a single layer of graphite, one atom thick | **yes**, very well |

**Silicon** has the same structure as diamond (each Si bonded to four others).

:::tip Graphite is soft and slippery
The layers are held by weak London forces, so they slide over each other: that's why it's used in pencils and as a lubricant.
:::
`,
    "H432/3.1.1f": String.raw`
| | Giant metallic | Giant covalent |
|---|---|---|
| Melting point | high: strong attraction between cations and delocalised electrons | **very** high: many strong covalent bonds must break |
| Solubility | insoluble (though some react with water) | insoluble |
| Conductivity | conducts as a solid and a liquid: the **delocalised electrons** move | doesn't conduct, except graphite and graphene (delocalised electrons) |
`,
    "H432/3.1.1g": String.raw`
:::widget melting-points {}
Melting points across Period 3, coloured by structure.
:::

| Elements | Structure | Melting point |
|---|---|---|
| Na, Mg, Al | giant metallic | high, and **rising**: more delocalised electrons per atom and smaller, more highly charged ions give stronger metallic bonding |
| Si | giant covalent | **highest**: many strong covalent bonds to break |
| $\ce{P4}$, $\ce{S8}$, $\ce{Cl2}$, Ar | simple molecular | **low**: only weak London forces are overcome. $\ce{S8} > \ce{P4} > \ce{Cl2} > \ce{Ar}$, in order of the number of electrons in the molecule |

Period 2 has the same pattern (Li, Be metallic; B, C giant covalent; $\ce{N2}$, $\ce{O2}$, $\ce{F2}$, Ne simple molecular).
`,
    "H432/3.1.2a": String.raw`
Group 2 elements (Be, Mg, Ca, Sr, Ba) have two electrons in their outer **s** sub-shell ($s^2$). In reactions they **lose** these two electrons to form **2+ ions**: they are **oxidised**, so they act as **reducing agents**.
$$\ce{Ca -> Ca^2+ + 2e-}$$
`,
    "H432/3.1.2b": String.raw`
Reactivity **increases down** the group.

| With | Equation | Notes |
|---|---|---|
| **oxygen** | $\ce{2Mg + O2 -> 2MgO}$ | burns with a bright white flame |
| **water** | $\ce{Ca + 2H2O -> Ca(OH)2 + H2}$ | Mg reacts only very slowly with cold water (faster with steam: $\ce{Mg + H2O -> MgO + H2}$); Ca, Sr, Ba increasingly vigorously |
| **dilute acid** | $\ce{Mg + 2HCl -> MgCl2 + H2}$ | fizzing, faster down the group |

In each, the metal goes from 0 to +2: it is oxidised.

:::check {"kind":"number","value":2,"sf":1}
In $\ce{Sr + 2H2O -> Sr(OH)2 + H2}$, what is the change in oxidation number of strontium? (Give the size of the change.)
---
From 0 to +2: a change of 2. Strontium is oxidised.
:::
`,
    "H432/3.1.2c": String.raw`
Group 2 atoms react by losing two electrons, so the energy needed is the **first plus second ionisation energies**. These **decrease** down the group:
- the atomic radius increases,
- there's more shielding,
- which outweighs the greater nuclear charge.

So the outer electrons are lost **more easily**, and reactivity increases.
`,
    "H432/3.1.2d": String.raw`
Group 2 oxides react with water to form hydroxides:
$$\ce{CaO(s) + H2O(l) -> Ca(OH)2(aq)}$$

The hydroxides become **more soluble** down the group, so their solutions contain more $\ce{OH-}$ and are **more alkaline**:

| Hydroxide | Approximate pH |
|---|---|
| $\ce{Mg(OH)2}$ | about 9 (only slightly soluble) |
| $\ce{Ca(OH)2}$ | about 11 |
| $\ce{Sr(OH)2}$ | about 12 to 13 |
| $\ce{Ba(OH)2}$ | about 13 to 14 |
`,
    "H432/3.1.2e": String.raw`
Group 2 compounds are useful **bases**:

- **Calcium hydroxide** (slaked lime) neutralises **acid soils**: $\ce{Ca(OH)2 + 2H+ -> Ca^2+ + 2H2O}$.
- **Magnesium hydroxide** and **calcium carbonate** are **antacids**, neutralising excess stomach acid (HCl) in indigestion:
$$\ce{Mg(OH)2 + 2HCl -> MgCl2 + 2H2O}$$
$$\ce{CaCO3 + 2HCl -> CaCl2 + H2O + CO2}$$
`,
    "H432/3.1.3a": String.raw`
The halogens exist as **diatomic** molecules: $\ce{F2}$, $\ce{Cl2}$, $\ce{Br2}$, $\ce{I2}$.

| | State at room temperature | Colour |
|---|---|---|
| $\ce{Cl2}$ | gas | pale green |
| $\ce{Br2}$ | liquid | red-brown |
| $\ce{I2}$ | solid | grey-black (purple vapour) |

**Boiling points increase down the group**: more electrons per molecule → stronger **London forces** → more energy needed to overcome them.
`,
    "H432/3.1.3b": String.raw`
Halogens have the outer configuration $s^2p^5$: one electron short of a full shell. In many reactions each atom **gains one electron** to form a **1− ion**: halogens are **reduced**, so they are **oxidising agents**.
$$\ce{Cl2 + 2e- -> 2Cl-}$$
`,
    "H432/3.1.3c": String.raw`
A more reactive halogen **displaces** a less reactive halide from solution.

:::widget halides {"mode": "displacement"}
Add each halogen to each halide solution. Shake with cyclohexane to see the colour more clearly.
:::

| Added to: | $\ce{Cl-}$ | $\ce{Br-}$ | $\ce{I-}$ |
|---|---|---|---|
| $\ce{Cl2}$ | — | orange ($\ce{Br2}$ forms) | brown ($\ce{I2}$ forms) |
| $\ce{Br2}$ | no reaction | — | brown ($\ce{I2}$ forms) |
| $\ce{I2}$ | no reaction | no reaction | — |

$$\ce{Cl2(aq) + 2Br-(aq) -> 2Cl-(aq) + Br2(aq)}$$

In **cyclohexane**: chlorine is pale green, bromine **orange**, iodine **violet**.
`,
    "H432/3.1.3d": String.raw`
Reactivity **decreases** down the group, because it gets harder to **gain** an electron:
- the **atomic radius** increases,
- there is more **shielding**,
- so there is **less attraction** between the nucleus and the incoming electron.

:::mistake Not ionisation energy
Halogens react by **gaining** an electron, so explain using attraction for an incoming electron, not the energy to remove one.
:::
`,
    "H432/3.1.3e": String.raw`
:::key Disproportionation
A redox reaction in which the **same element** is both **oxidised and reduced**.
:::

### Chlorine and water (water treatment)
$$\ce{Cl2 + H2O -> HClO + HCl}$$
Chlorine goes from **0** to **+1** (in HClO, oxidised) and to **−1** (in HCl, reduced). Chloric(I) acid, HClO, kills bacteria.

### Chlorine and cold, dilute sodium hydroxide (bleach)
$$\ce{Cl2 + 2NaOH -> NaClO + NaCl + H2O}$$
Again 0 → +1 (in $\ce{NaClO}$, sodium chlorate(I), the bleach) and 0 → −1 (in NaCl).

:::tip Spotting it
Find the element whose oxidation number appears on the left once and on the right **twice**, going **up in one product and down in the other**.
:::
`,
    "H432/3.1.3f": String.raw`
| Benefits | Risks |
|---|---|
| kills bacteria in drinking water, preventing diseases such as cholera and typhoid | chlorine gas is **toxic** (it damages the respiratory system) |
| a little stays in the water, protecting it on the way to taps | chlorine can react with organic matter to form **chlorinated hydrocarbons**, some of which may cause cancer |

:::exam Weighing it up
Health authorities judge that the benefits (preventing deadly waterborne disease) far outweigh the small risks, which are kept low by controlling the amount of chlorine used.
:::
`,
    "H432/3.1.3g": String.raw`
### The test for halide ions
1. Add **dilute nitric acid** (to remove carbonate ions, which would also make a precipitate).
2. Add **silver nitrate solution**.
3. Then test the precipitate with **aqueous ammonia**.

:::widget halides {"mode": "silver"}
Add silver nitrate to each halide, then dilute and concentrated ammonia.
:::

| Halide | With $\ce{Ag+(aq)}$ | Dilute $\ce{NH3}$ | Concentrated $\ce{NH3}$ |
|---|---|---|---|
| $\ce{Cl-}$ | **white** precipitate, AgCl | dissolves | dissolves |
| $\ce{Br-}$ | **cream** precipitate, AgBr | doesn't dissolve | dissolves |
| $\ce{I-}$ | **yellow** precipitate, AgI | doesn't dissolve | doesn't dissolve |

Ionic equation: $\ce{Ag+(aq) + Cl-(aq) -> AgCl(s)}$
`,
    "H432/3.1.4a": String.raw`
### Anions
| Ion | Test | Positive result |
|---|---|---|
| carbonate, $\ce{CO3^2-}$ | add dilute acid; bubble the gas through limewater | **effervescence**; limewater goes **milky** ($\ce{CO2}$) |
| sulfate, $\ce{SO4^2-}$ | add $\ce{Ba^2+(aq)}$ (barium chloride or nitrate) | **white precipitate** of $\ce{BaSO4}$ |
| halides | $\ce{HNO3}$, then $\ce{AgNO3}$, then $\ce{NH3}$ | white / cream / yellow (see 3.1.3 g) |

### Cation
| Ion | Test | Positive result |
|---|---|---|
| ammonium, $\ce{NH4+}$ | warm with $\ce{NaOH(aq)}$; hold damp red litmus at the mouth | ammonia gas turns damp red litmus **blue** |

$\ce{NH4+(aq) + OH-(aq) -> NH3(g) + H2O(l)}$

:::remember The order of the tests: carbonate, sulfate, halide
Carbonate first (it would give false precipitates with both $\ce{Ba^2+}$ and $\ce{Ag+}$). Then sulfate (silver sulfate can precipitate too). Halides last. If one sample is used for all three, use **barium nitrate** (not chloride) for the sulfate test, so you don't add chloride ions.
:::

:::choose
A solution gives a white precipitate with barium nitrate, and no gas with dilute acid. Which ion is present?
[ ] carbonate
[x] sulfate
[ ] chloride
[ ] ammonium
---
No gas with acid rules out carbonate; a white precipitate with $\ce{Ba^2+}$ means sulfate ($\ce{BaSO4}$).
:::
`,
  },
};

export default notes;
