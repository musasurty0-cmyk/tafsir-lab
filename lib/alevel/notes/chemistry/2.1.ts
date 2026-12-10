import type { NoteFile } from "../index";

const notes: NoteFile = {
  intros: {
    "H432/2.1.3": String.raw`
The mole is how chemists count particles: by weighing them. Almost every calculation in A-level chemistry goes through moles, so this is the topic to make automatic.

:::widget moles {}
The four ways into moles. Pick one, put in two values, and get the third.
:::
`,
  },
  points: {
    "H432/2.1.1a": String.raw`
:::key Isotopes
Atoms of the **same element** (same number of protons) with **different numbers of neutrons**, and so different masses.
:::

Isotopes have the **same chemical properties**, because they have the same electron configuration (chemistry is about electrons). They have slightly different **physical properties**, such as density and rate of diffusion, because their masses differ.

| Isotope | Protons | Neutrons |
|---|---|---|
| $^{35}_{17}\text{Cl}$ | 17 | 18 |
| $^{37}_{17}\text{Cl}$ | 17 | 20 |
`,
    "H432/2.1.1b": String.raw`
| Particle | Relative mass | Relative charge |
|---|---|---|
| proton | 1 | +1 |
| neutron | 1 | 0 |
| electron | 1/1836 (negligible) | −1 |

For $^{A}_{Z}\text{X}^{n\pm}$:
- **protons** $= Z$ (the atomic number)
- **neutrons** $= A - Z$ (mass number minus atomic number)
- **electrons** $= Z$, minus the charge (a $2+$ ion has lost 2; a $2-$ ion has gained 2)

:::check {"kind":"number","value":18,"sf":2}
How many electrons are in $^{34}_{16}\text{S}^{2-}$?
---
16 protons; the $2-$ charge means 2 extra electrons: $16 + 2 = 18$. (It has $34 - 16 = 18$ neutrons too.)
:::

:::mistake Charge goes the "wrong" way
A **positive** ion has **fewer** electrons than protons (it lost electrons). Not more.
:::
`,
    "H432/2.1.1c": String.raw`
All atomic masses are compared with **carbon-12**, defined as exactly 12.

:::key Relative isotopic mass
The mass of an atom of an **isotope** compared with $\tfrac{1}{12}$ of the mass of an atom of carbon-12.
:::
:::key Relative atomic mass, $A_\text{r}$
The **weighted mean mass** of an atom of an **element** compared with $\tfrac{1}{12}$ of the mass of an atom of carbon-12.
:::

"Weighted mean" because it averages all the element's isotopes, taking into account how common each one is.
`,
    "H432/2.1.1d": String.raw`
A **mass spectrometer** separates ions by their mass-to-charge ratio, $m/z$. For ions with a $1+$ charge, $m/z$ is just the mass. Each **peak** is an isotope: its position gives the **relative isotopic mass**, its height the **relative abundance**.

:::widget mass-spectrum {}
Pick an element to see its spectrum, then work out its relative atomic mass from the peaks.
:::

$$A_\text{r} = \frac{\sum (\text{isotopic mass} \times \text{abundance})}{\sum \text{abundances}}$$

:::steps Worked example: chlorine
Peaks at 35 (abundance 75.0) and 37 (abundance 25.0).
+++
$A_\text{r} = \dfrac{(35 \times 75.0) + (37 \times 25.0)}{75.0 + 25.0} = \dfrac{2625 + 925}{100}$
+++
$= 35.5$
:::

:::check {"kind":"number","value":10.8,"sf":3}
Boron is 19.9% $^{10}\text{B}$ and 80.1% $^{11}\text{B}$. Calculate its relative atomic mass to 3 significant figures.
---
$\dfrac{10 \times 19.9 + 11 \times 80.1}{100} = \dfrac{199 + 881.1}{100} = 10.8$
:::

:::tip Divide by the total
Abundances aren't always percentages. Divide by their **sum**, whatever it is.
:::
`,
    "H432/2.1.1e": String.raw`
- **Relative molecular mass**, $M_\text{r}$: for simple molecules, the sum of the relative atomic masses of all the atoms in the molecule.
- **Relative formula mass**: the same idea for **giant** structures (ionic compounds), using the formula unit.

:::check {"kind":"number","value":100.1,"sf":4}
Calculate the relative formula mass of $\ce{CaCO3}$. ($A_\text{r}$: Ca 40.1, C 12.0, O 16.0)
---
$40.1 + 12.0 + 3(16.0) = 100.1$
:::

:::mistake Brackets multiply everything inside
$\ce{Ca(OH)2}$ has two O and two H: $40.1 + 2(16.0 + 1.0) = 74.1$.
:::
`,
    "H432/2.1.2a": String.raw`
### Charges from the periodic table
| Group | 1 | 2 | 13 | 15 | 16 | 17 |
|---|---|---|---|---|---|---|
| Ion charge | $+1$ | $+2$ | $+3$ | $-3$ | $-2$ | $-1$ |

Metals lose electrons (positive ions); non-metals gain them (negative ions) to get a full outer shell.

### Ions to learn by heart
| Ion | Formula | Ion | Formula |
|---|---|---|---|
| nitrate | $\ce{NO3-}$ | ammonium | $\ce{NH4+}$ |
| carbonate | $\ce{CO3^2-}$ | zinc | $\ce{Zn^2+}$ |
| sulfate | $\ce{SO4^2-}$ | silver | $\ce{Ag+}$ |
| hydroxide | $\ce{OH-}$ | | |

### Writing the formula
The charges must **add up to zero**. Use brackets round a group ion when you need more than one.

| Compound | Ions | Formula |
|---|---|---|
| aluminium sulfate | $\ce{Al^3+}$, $\ce{SO4^2-}$ | $\ce{Al2(SO4)3}$ |
| calcium hydroxide | $\ce{Ca^2+}$, $\ce{OH-}$ | $\ce{Ca(OH)2}$ |
| ammonium carbonate | $\ce{NH4+}$, $\ce{CO3^2-}$ | $\ce{(NH4)2CO3}$ |
| magnesium nitride | $\ce{Mg^2+}$, $\ce{N^3-}$ | $\ce{Mg3N2}$ |

:::tip The swap trick
Swap the charge numbers over to get the subscripts: $\ce{Al^3+}$ and $\ce{SO4^2-}$ → $\ce{Al2(SO4)3}$. Then cancel if you can ($\ce{Mg2O2}$ → $\ce{MgO}$).
:::

:::check {"kind":"formula","value":"Al(NO3)3"}
Write the formula of aluminium nitrate.
---
$\ce{Al^3+}$ needs three $\ce{NO3-}$: $\ce{Al(NO3)3}$.
:::
`,
    "H432/2.1.2b": String.raw`
1. Write the formulae of every reactant and product (and **never change** a formula to balance it).
2. Balance by putting numbers **in front**.
3. Add **state symbols**: (s), (l), (g), (aq).

### Ionic equations
Show only the ions that **change**. The ones that don't (the **spectator ions**) are left out.

:::steps Worked example: silver nitrate and sodium chloride
+++
Full: $\ce{AgNO3(aq) + NaCl(aq) -> AgCl(s) + NaNO3(aq)}$
+++
As ions: $\ce{Ag+(aq) + NO3-(aq) + Na+(aq) + Cl-(aq) -> AgCl(s) + Na+(aq) + NO3-(aq)}$
+++
$\ce{Na+}$ and $\ce{NO3-}$ don't change: cross them out. Ionic equation: $\ce{Ag+(aq) + Cl-(aq) -> AgCl(s)}$
:::

:::remember Two ionic equations to know cold
Neutralisation: $\ce{H+(aq) + OH-(aq) -> H2O(l)}$. Acid and carbonate: $\ce{2H+(aq) + CO3^2-(aq) -> H2O(l) + CO2(g)}$.
:::
`,
    "H432/2.1.3a": String.raw`
:::key Amount of substance and the mole
**Amount of substance**, $n$, is measured in **moles** (mol). One mole is $6.02 \times 10^{23}$ particles: the **Avogadro constant**, $N_\text{A}$.
:::

- **Molar mass**, $M$: the mass of one mole, in g mol⁻¹. Numerically the same as $M_\text{r}$.
- **Molar gas volume**: the volume of one mole of any gas, **24.0 dm³ mol⁻¹** at room temperature and pressure.

$$n = \frac{m}{M} \qquad n = \frac{V\,(\text{dm}^3)}{24.0} \qquad \text{particles} = n \times N_\text{A}$$

:::check {"kind":"number","value":3.01e23,"sf":3}
How many molecules are in 0.500 mol of water?
---
$0.500 \times 6.02 \times 10^{23} = 3.01 \times 10^{23}$
:::
`,
    "H432/2.1.3b": String.raw`
:::key Empirical formula
The **simplest whole number ratio** of atoms of each element in a compound.
:::
:::key Molecular formula
The **number and type of atoms** of each element in a molecule.
:::

| Compound | Molecular formula | Empirical formula |
|---|---|---|
| ethane | $\ce{C2H6}$ | $\ce{CH3}$ |
| glucose | $\ce{C6H12O6}$ | $\ce{CH2O}$ |
| water | $\ce{H2O}$ | $\ce{H2O}$ |
`,
    "H432/2.1.3c": String.raw`
:::steps Worked example: 40.0% C, 6.7% H, 53.3% O, and $M_\text{r} = 180$
+++
**Moles** (divide each by its $A_\text{r}$): C $\frac{40.0}{12.0} = 3.33$, H $\frac{6.7}{1.0} = 6.7$, O $\frac{53.3}{16.0} = 3.33$
+++
**Ratio** (divide by the smallest, 3.33): C 1, H 2.0, O 1. Empirical formula: $\ce{CH2O}$.
+++
**Molecular formula**: $M_\text{r}$ of $\ce{CH2O}$ is 30.0. $180 \div 30.0 = 6$, so $\ce{C6H12O6}$.
:::

:::tip When the ratio isn't whole
1.5 → multiply everything by 2. 1.33 or 1.67 → multiply by 3. 1.25 → by 4. Don't round 1.5 to 2.
:::

:::check {"kind":"formula","value":"CH3"}
A hydrocarbon contains 2.4 g of carbon and 0.6 g of hydrogen. What is its empirical formula?
---
C: $2.4 \div 12.0 = 0.20$ mol; H: $0.6 \div 1.0 = 0.60$ mol. Ratio 1 : 3, so $\ce{CH3}$.
:::
`,
    "H432/2.1.3d": String.raw`
- **Hydrated**: a crystalline compound containing water molecules, e.g. $\ce{CuSO4.5H2O}$ (blue).
- **Anhydrous**: without water, e.g. $\ce{CuSO4}$ (white).
- **Water of crystallisation**: the water molecules in the crystal structure.

To find $x$ in $\ce{CuSO4.xH2O}$: heat to constant mass to drive off the water, then compare moles.

:::steps Worked example
2.50 g of hydrated copper sulfate is heated to constant mass. 1.60 g of anhydrous $\ce{CuSO4}$ remains.
+++
Water lost: $2.50 - 1.60 = 0.90$ g, so $0.90 \div 18.0 = 0.050$ mol.
+++
$\ce{CuSO4}$: $1.60 \div 159.6 = 0.0100$ mol.
+++
Ratio $0.050 : 0.0100 = 5 : 1$, so $x = 5$: $\ce{CuSO4.5H2O}$.
:::

:::exam Heating to constant mass
Heat, cool, weigh, and repeat until two readings agree: then you know all the water has gone. If some water stays, $x$ comes out too small.
:::
`,
    "H432/2.1.3e": String.raw`
| You know | Use | Units |
|---|---|---|
| mass | $n = \dfrac{m}{M}$ | $m$ in g, $M$ in g mol⁻¹ |
| gas volume at RTP | $n = \dfrac{V}{24.0}$ | $V$ in dm³ (or $\dfrac{V}{24\,000}$ in cm³) |
| solution | $n = c \times V$ | $c$ in mol dm⁻³, $V$ in **dm³** |

:::mistake cm³ and dm³
$1 \text{ dm}^3 = 1000 \text{ cm}^3$. Divide a volume in cm³ by 1000 before using $n = cV$: 25.0 cm³ is 0.0250 dm³.
:::

:::check {"kind":"number","value":0.1,"sf":3}
How many moles are in 4.00 g of NaOH? ($M = 40.0$ g mol⁻¹)
---
$4.00 \div 40.0 = 0.100$ mol
:::

:::check {"kind":"number","value":6,"sf":3}
What volume does 0.250 mol of a gas take up at RTP, in dm³?
---
$0.250 \times 24.0 = 6.00$ dm³
:::

:::check {"kind":"number","value":0.005,"sf":3}
How many moles of solute are in 25.0 cm³ of a 0.200 mol dm⁻³ solution?
---
$0.200 \times \dfrac{25.0}{1000} = 0.00500$ mol
:::
`,
    "H432/2.1.3f": String.raw`
$$pV = nRT$$

| Symbol | Quantity | Units |
|---|---|---|
| $p$ | pressure | **Pa** (kPa × 1000) |
| $V$ | volume | **m³** (dm³ × 10⁻³, cm³ × 10⁻⁶) |
| $n$ | amount | mol |
| $R$ | gas constant | 8.314 J mol⁻¹ K⁻¹ |
| $T$ | temperature | **K** (°C + 273) |

:::check {"kind":"number","value":0.0969,"sf":3}
How many moles of gas occupy 2.40 dm³ at 100 kPa and 298 K?
---
$n = \dfrac{pV}{RT} = \dfrac{100\,000 \times 2.40 \times 10^{-3}}{8.314 \times 298} = \dfrac{240}{2477.6} = 0.0969$ mol
:::

:::mistake The units are where the marks go
Every conversion must happen **before** substituting: Pa, m³, K. Using dm³ with Pa makes the answer 1000 times too big.
:::
`,
    "H432/2.1.3g": String.raw`
**Stoichiometry** is the mole ratio in a balanced equation. The method is always the same:

1. Moles of the thing you know.
2. Use the equation's ratio to get moles of the thing you want.
3. Convert to what's asked (mass, volume, concentration).

:::steps Worked example: a titration
25.0 cm³ of NaOH is neutralised by 21.50 cm³ of 0.100 mol dm⁻³ $\ce{H2SO4}$. Find the concentration of the NaOH. $\ce{2NaOH + H2SO4 -> Na2SO4 + 2H2O}$
+++
$n(\ce{H2SO4}) = 0.100 \times 0.02150 = 0.002150$ mol
+++
The ratio is 2 : 1, so $n(\ce{NaOH}) = 2 \times 0.002150 = 0.004300$ mol
+++
$c = \dfrac{0.004300}{0.0250} = 0.172$ mol dm⁻³
:::

:::widget lab-titration {}
Run a titration, then find the concentration from your own titres.
:::

:::check {"kind":"number","value":5.6,"sf":3}
What mass of CaO is made by heating 10.0 g of $\ce{CaCO3}$? $\ce{CaCO3 -> CaO + CO2}$ ($M$: $\ce{CaCO3}$ 100.1, CaO 56.1)
---
$n = 10.0 \div 100.1 = 0.0999$ mol; ratio 1 : 1; mass $= 0.0999 \times 56.1 = 5.60$ g
:::
`,
    "H432/2.1.3h": String.raw`
$$\text{percentage yield} = \frac{\text{actual amount of product}}{\text{theoretical amount}} \times 100$$

$$\text{atom economy} = \frac{\text{molar mass of the desired product}}{\text{sum of molar masses of all products}} \times 100$$

Use the **balanced equation**, including the numbers in front, for atom economy.

:::steps Worked example: atom economy of fermentation
$\ce{C6H12O6 -> 2C2H5OH + 2CO2}$
+++
Desired product: $2 \times 46.0 = 92.0$. All products: $92.0 + 2 \times 44.0 = 180.0$.
+++
Atom economy $= \dfrac{92.0}{180.0} \times 100 = 51.1\%$
:::

:::check {"kind":"number","value":17.6,"sf":3}
Hydrogen is made by $\ce{CH4 + H2O -> CO + 3H2}$. Calculate the atom economy for hydrogen, in %. ($M$: CO 28.0, $\ce{H2}$ 2.0)
---
$\dfrac{3 \times 2.0}{28.0 + 3 \times 2.0} \times 100 = \dfrac{6.0}{34.0} \times 100 = 17.6\%$
:::

:::remember Yield vs atom economy
Yield is about how well the reaction **went** (lost product, incomplete reaction). Atom economy is about the **equation**: how much of what you put in ends up in the product you want, even at 100% yield.
:::
`,
    "H432/2.1.3i": String.raw`
| Measuring | Equipment | How |
|---|---|---|
| mass | balance | weigh by difference (container before and after) |
| an exact volume of solution | **pipette**, volumetric flask | fill to the mark, bottom of the meniscus at eye level |
| a variable volume | **burette** | read to the nearest 0.05 cm³, at eye level |
| gas volume | gas syringe, or an upturned measuring cylinder in water | read when the reaction has finished and cooled |

### Uncertainty
$$\text{percentage uncertainty} = \frac{\text{uncertainty}}{\text{measured value}} \times 100$$

A burette reading is ±0.05 cm³, but a **titre** uses two readings, so it's ±0.10 cm³.

:::check {"kind":"number","value":0.4,"sf":2}
A titre of 25.00 cm³ is measured with a burette (±0.05 cm³ per reading). What is the percentage uncertainty?
---
Two readings: ±0.10 cm³. $\dfrac{0.10}{25.00} \times 100 = 0.40\%$
:::

:::tip Making it more precise
Use larger quantities (the same uncertainty is a smaller percentage), or equipment with a smaller uncertainty.
:::
`,
    "H432/2.1.3j": String.raw`
A process with a **high atom economy** turns more of the starting materials into the product you want, so:

- **less waste** is made, and less needs disposing of;
- **fewer raw materials** are used for the same amount of product, conserving finite resources;
- it's usually **cheaper** and more **sustainable**.

Addition reactions (like $\ce{CH2=CH2 + H2O -> C2H5OH}$) have an atom economy of **100%**. Substitution and elimination reactions always make a by-product, so less.

:::tip A by-product isn't always waste
If the by-product can be sold or used, the process is more sustainable than its atom economy alone suggests. That's a good evaluation point.
:::
`,
    "H432/2.2.1a": String.raw`
Each shell $n$ holds up to $2n^2$ electrons:

| Shell | 1 | 2 | 3 | 4 |
|---|---|---|---|---|
| Maximum electrons | 2 | 8 | 18 | 32 |
`,
    "H432/2.2.1b": String.raw`
:::key Atomic orbital
A region around the nucleus that can hold up to **two electrons**, with **opposite spins**.
:::

- **s-orbitals** are **spherical**.
- **p-orbitals** are **dumbbell-shaped**; there are three in each p sub-shell, at right angles ($p_x$, $p_y$, $p_z$).

| Sub-shell | Orbitals | Electrons |
|---|---|---|
| s | 1 | 2 |
| p | 3 | 6 |
| d | 5 | 10 |

So shell 3 (3s, 3p, 3d) holds $2 + 6 + 10 = 18$.
`,
    "H432/2.2.1c": String.raw`
Orbitals fill in order of increasing energy:
$$1s \to 2s \to 2p \to 3s \to 3p \to 4s \to 3d \to 4p$$

- **4s fills before 3d**: it's lower in energy.
- In orbitals of the **same energy** (like the three 2p orbitals), electrons go in **singly first**, with the same spin, before any pair up. (They repel, so they spread out.)

:::widget orbitals {}
Add electrons one at a time. Watch 4s fill before 3d, and each set of p or d orbitals fill singly before pairing.
:::
`,
    "H432/2.2.1d": String.raw`
Write each sub-shell with its electrons as a superscript.

| Element | $Z$ | Configuration |
|---|---|---|
| sodium | 11 | $1s^2\,2s^2\,2p^6\,3s^1$ |
| chlorine | 17 | $1s^2\,2s^2\,2p^6\,3s^2\,3p^5$ |
| iron | 26 | $1s^2\,2s^2\,2p^6\,3s^2\,3p^6\,3d^6\,4s^2$ |

You can shorten with a noble gas core: iron is $[\text{Ar}]\,3d^6\,4s^2$.

:::mistake The two exceptions
**Chromium** is $[\text{Ar}]\,3d^5\,4s^1$ and **copper** is $[\text{Ar}]\,3d^{10}\,4s^1$: one 4s electron moves into 3d, making a half-full or full d sub-shell, which is more stable.
:::

### Ions (s- and p-block)
Add electrons for a negative ion; take them off the outermost sub-shell for a positive one.
- $\ce{Na+}$: $1s^2\,2s^2\,2p^6$
- $\ce{Cl-}$: $1s^2\,2s^2\,2p^6\,3s^2\,3p^6$

:::check {"kind":"number","value":4,"sf":1}
How many electrons are in the 3p sub-shell of a sulfur atom ($Z = 16$)?
---
$1s^2\,2s^2\,2p^6\,3s^2\,3p^4$: four.
:::
`,
  },
};

export default notes;
