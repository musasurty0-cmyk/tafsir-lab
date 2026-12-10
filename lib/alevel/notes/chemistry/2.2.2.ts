import type { NoteFile } from "../index";

const notes: NoteFile = {
  intros: {
    "H432/2.2.2": String.raw`
Two big questions run through this topic. **What holds the particles together?** (ionic bonds, covalent bonds, or the much weaker forces _between_ molecules). And **what does that mean for the substance?** (melting point, whether it dissolves, whether it conducts).

:::remember The question to ask about any property
When something melts or boils, **which** forces are being overcome? For ionic: the ionic bonds. For simple molecules: only the intermolecular forces, never the covalent bonds inside.
:::
`,
  },
  points: {
    "H432/2.2.2a": String.raw`
:::key Ionic bonding
The **electrostatic attraction** between **positive and negative ions**.
:::

Metal atoms **lose** electrons to become positive ions; non-metal atoms **gain** them to become negative ions, each ending with a full outer shell.

:::widget dot-cross {"set": "ionic"}
Dots are one atom's electrons, crosses the other's. In an ion, only the outer shell is drawn, in square brackets with the charge.
:::

:::exam Dot-and-cross for ionic compounds
Square brackets round **each** ion, the **charge** outside top right, the outer shell of the negative ion showing the gained electron(s) as the other symbol. For $\ce{CaCl2}$ draw **two** chloride ions (or one with a 2 in front).
:::
`,
    "H432/2.2.2b": String.raw`
In a solid ionic compound, each ion is surrounded by ions of the opposite charge, attracted **in all directions**. This makes a **giant ionic lattice**: a regular, repeating 3D arrangement.

In sodium chloride each $\ce{Na+}$ is surrounded by six $\ce{Cl-}$, and each $\ce{Cl-}$ by six $\ce{Na+}$.

:::mistake Not molecules
There's no such thing as "a molecule of NaCl". The formula is just the ratio of ions in the lattice.
:::
`,
    "H432/2.2.2c": String.raw`
| Property | Ionic compounds | Why |
|---|---|---|
| Melting and boiling points | **high** | lots of energy is needed to overcome the strong electrostatic attraction between oppositely charged ions, in every direction |
| Solubility | many **dissolve in water** (a polar solvent) | water molecules' $\delta+$ and $\delta-$ ends attract the ions, pulling them out of the lattice |
| Conducts as a solid? | **no** | the ions are fixed in place |
| Conducts when molten or dissolved? | **yes** | the ions are free to move and carry charge |

:::tip The charged-particle rule
To conduct, a substance needs **charged particles that can move**. Ionic: ions, but only when they're free (molten or aqueous). Metals: delocalised electrons. Simple molecules: neither, so no.
:::

:::exam Higher charges, higher melting point
$\ce{MgO}$ melts far higher than $\ce{NaCl}$: $\ce{Mg^2+}$ and $\ce{O^2-}$ have twice the charges, so the attraction is much stronger.
:::
`,
    "H432/2.2.2d": String.raw`
:::key Covalent bond
The strong **electrostatic attraction** between a **shared pair of electrons** and the **nuclei** of the bonded atoms.
:::

Usually between non-metal atoms. Each atom contributes one electron to the pair (except in a dative bond).
`,
    "H432/2.2.2e": String.raw`
:::widget dot-cross {"set": "covalent"}
Single, double and triple bonds, lone pairs, and the dative bond in the ammonium ion.
:::

- **Single** bond: one shared pair. **Double**: two shared pairs. **Triple**: three.
- **Lone pairs**: pairs of outer electrons not used in bonding.
- A **dative covalent** (coordinate) bond: **both** electrons in the shared pair come from **one** atom. Shown with an arrow from the atom that gave the pair, e.g. in $\ce{NH4+}$ ($\ce{NH3}$'s lone pair to $\ce{H+}$) and in $\ce{H3O+}$.

:::remember Once formed, a dative bond is just a covalent bond
In $\ce{NH4+}$ all four N–H bonds are identical. "Dative" only describes where the electrons came from.
:::

:::tip Expanding the octet
Elements in period 3 and beyond can have **more than 8** electrons round them, using d-orbitals: e.g. $\ce{SF6}$ (12) and $\ce{PCl5}$ (10). Boron in $\ce{BF3}$ has only 6.
:::
`,
    "H432/2.2.2f": String.raw`
The **average bond enthalpy** is the energy needed to break one mole of a bond in gaseous molecules, averaged over many compounds (3.2.1 f). The **larger** it is, the **stronger** the bond.

| Bond | Average bond enthalpy, kJ mol⁻¹ |
|---|---|
| C–C | 347 |
| C=C | 612 |
| N≡N | 945 |
| C–H | 413 |
| H–H | 436 |

Multiple bonds are stronger (and shorter) than single bonds between the same atoms.
`,
    "H432/2.2.2g": String.raw`
### Electron pair repulsion
Electron pairs around a central atom **repel each other** and get as **far apart as possible**. That fixes the shape.

- Count the **regions of electron density** (bonded pairs and lone pairs; a double bond counts as one region).
- **Lone pairs repel more strongly** than bonded pairs: they're closer to the nucleus and more spread out. Each lone pair squeezes the bond angle by about **2.5°**.

$$\text{lone–lone} > \text{lone–bonded} > \text{bonded–bonded}$$

| Bonded pairs | Lone pairs | Shape | Angle | Example |
|---|---|---|---|---|
| 2 | 0 | linear | 180° | $\ce{CO2}$, $\ce{BeCl2}$ |
| 3 | 0 | trigonal planar | 120° | $\ce{BF3}$ |
| 4 | 0 | tetrahedral | 109.5° | $\ce{CH4}$, $\ce{NH4+}$ |
| 3 | 1 | pyramidal | 107° | $\ce{NH3}$ |
| 2 | 2 | non-linear | 104.5° | $\ce{H2O}$ |
| 5 | 0 | trigonal bipyramidal | 90° and 120° | $\ce{PCl5}$ |
| 6 | 0 | octahedral | 90° | $\ce{SF6}$ |

:::widget lab-shapes {}
Turn each molecule in 3D. The test at the end is checked and counts as evidence.
:::
`,
    "H432/2.2.2h": String.raw`
:::steps Worked example: the shape of $\ce{NH3}$
+++
N is in group 15: 5 outer electrons. Three are used bonding to three H. That leaves one **lone pair**.
+++
4 regions of electron density: 3 bonded pairs and 1 lone pair. They point to the corners of a tetrahedron…
+++
…but the shape describes only the atoms: **pyramidal**. The lone pair repels more, squeezing the angle from 109.5° to **107°**.
:::

:::exam The full-marks shape answer
1. The number of **bonded pairs** and **lone pairs** around the central atom.
2. "Electron pairs **repel** and get as **far apart as possible**."
3. "**Lone pairs repel more** than bonded pairs" (if there are any).
4. The **shape** and the **bond angle**.
:::

:::choose
What is the shape of $\ce{H2O}$, and its bond angle?
[ ] Linear, 180°
[x] Non-linear (bent), 104.5°
[ ] Pyramidal, 107°
[ ] Tetrahedral, 109.5°
---
2 bonded pairs and 2 lone pairs: four regions, but two lone pairs squeeze the angle twice: $109.5 - 2 \times 2.5 = 104.5°$.
:::

:::tip Counting electrons for ions
Add one electron for each negative charge, take one off for each positive. $\ce{NH4+}$: N has 5, add 4 from H, take 1 for the charge: 8 electrons, 4 bonded pairs: tetrahedral, 109.5°.
:::
`,
    "H432/2.2.2i": String.raw`
:::key Electronegativity
The ability of an atom to **attract the bonding electrons** in a covalent bond.
:::

It's measured on the **Pauling scale**. Fluorine is the most electronegative (4.0).

| Element | H | C | N | O | F | Cl |
|---|---|---|---|---|---|---|
| Pauling value | 2.1 | 2.5 | 3.0 | 3.5 | 4.0 | 3.0 |

- **Increases across a period**: more protons, similar shielding, smaller atoms.
- **Decreases down a group**: more shells, more shielding, bonding electrons further from the nucleus.

| Difference in electronegativity | Bond |
|---|---|
| zero (or tiny) | non-polar covalent |
| small to moderate | polar covalent |
| large | ionic |
`,
    "H432/2.2.2j": String.raw`
### Polar bonds
If the two bonded atoms have **different electronegativities**, the more electronegative one pulls the shared pair towards itself. It becomes slightly negative ($\delta-$), the other slightly positive ($\delta+$): a **polar bond** with a **permanent dipole**.

$$\ce{H^{\delta+}-Cl^{\delta-}}$$

### Polar molecules
A molecule is polar only if its dipoles **don't cancel out**. That depends on its **shape**:

- $\ce{H2O}$, $\ce{NH3}$, $\ce{HCl}$: polar bonds, asymmetric shape → **polar** molecule.
- $\ce{CO2}$, $\ce{CCl4}$, $\ce{BF3}$: polar bonds, but **symmetrical**, so the dipoles cancel → **non-polar** molecule.

:::choose
Why is tetrachloromethane, $\ce{CCl4}$, a non-polar molecule?
[ ] C–Cl bonds aren't polar
[x] Its C–Cl bonds are polar, but they're arranged symmetrically, so the dipoles cancel
[ ] Chlorine and carbon have the same electronegativity
[ ] It has lone pairs on the carbon
---
Each C–Cl bond is polar (Cl is more electronegative), but the tetrahedral shape is symmetrical, so the four dipoles cancel out.
:::
`,
    "H432/2.2.2k": String.raw`
Intermolecular forces are the attractions **between** molecules. They're much weaker than covalent bonds.

### Induced dipole–dipole forces (London forces)
In **every** molecule:
1. Electrons are always moving, so at any instant there may be more on one side: an **instantaneous dipole**.
2. It **induces** a dipole in a neighbouring molecule.
3. The two dipoles attract.

**More electrons** means larger instantaneous dipoles, so **stronger** London forces, so a higher boiling point.

### Permanent dipole–dipole forces
Between **polar** molecules: the $\delta+$ end of one attracts the $\delta-$ end of the next. These act **as well as** London forces.

:::remember The ranking
London forces (all molecules) < permanent dipole–dipole (polar molecules) < hydrogen bonding (H on N, O or F). But a big molecule's London forces can outweigh a small one's dipole–dipole forces.
:::

:::tip Explaining a trend in boiling points
Name the force, say which molecule has **more** of it (and why: more electrons, more contact, a permanent dipole), and finish with "so **more energy** is needed to overcome the intermolecular forces".
:::
`,
    "H432/2.2.2l": String.raw`
A **hydrogen bond** is a strong intermolecular attraction between:
- a hydrogen atom bonded to **N, O or F** (which makes the H very $\delta+$), and
- a **lone pair** on an **N, O or F** atom of another molecule.

N, O and F are very electronegative and small, so the H is left almost bare of electrons and the lone pair can get close.

:::exam Drawing a hydrogen bond
Two molecules, with **$\delta+$ and $\delta-$** on the atoms involved, a **lone pair** on the N/O/F, and a **dashed line** from the lone pair to the H. The O–H···O atoms should be in a **straight line** (180°).
:::

Examples: water, ammonia, hydrogen fluoride, alcohols ($\ce{-OH}$), and between DNA bases.
`,
    "H432/2.2.2m": String.raw`
### Ice is less dense than water
In ice, hydrogen bonds hold the water molecules in an **open lattice**, with the molecules held **further apart** than in liquid water. When ice melts, some hydrogen bonds break, and the molecules can move closer together. So ice floats.

### High melting and boiling points
Water's melting and boiling points are much higher than expected for such a small molecule (compare $\ce{H2S}$, which boils at −60 °C). **Hydrogen bonds** are much stronger than the other intermolecular forces, so a lot more energy is needed to overcome them.

:::mistake Breaking the wrong bonds
When water boils, the **hydrogen bonds** between molecules break. The O–H covalent bonds don't. Steam is still $\ce{H2O}$.
:::
`,
    "H432/2.2.2n": String.raw`
A **simple molecular lattice** is made of small, covalently bonded molecules held in a regular arrangement by **intermolecular forces**.

- **Iodine**, $\ce{I2}$: molecules held by London forces.
- **Ice**: water molecules held by hydrogen bonds.

Inside each molecule the covalent bonds are strong; between the molecules, the forces are weak.
`,
    "H432/2.2.2o": String.raw`
| Property | Simple molecular substances | Why |
|---|---|---|
| Melting and boiling points | **low** | only the weak intermolecular forces are overcome, not the covalent bonds |
| Solubility | non-polar ones dissolve in **non-polar** solvents (e.g. hexane), not water; polar ones that can hydrogen bond (e.g. ethanol) can dissolve in water | like dissolves like: the new intermolecular forces with the solvent must be comparable to those broken |
| Electrical conductivity | **don't conduct** | no charged particles free to move |

:::choose
Why does iodine have a low melting point?
[ ] Its covalent bonds are weak
[x] Only the weak London forces between the molecules need to be overcome
[ ] It is ionic
[ ] Its molecules are very small
---
Melting separates the molecules; the strong I–I covalent bonds inside each molecule stay intact.
:::
`,
  },
};

export default notes;
