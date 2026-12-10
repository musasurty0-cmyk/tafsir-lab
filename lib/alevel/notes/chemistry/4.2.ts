import type { NoteFile } from "../index";

const notes: NoteFile = {
  intros: {
    "H432/4.2.3": String.raw`
:::widget synthesis-map {}
Every reaction in 4.1 and 4.2 on one map. Tap a compound to see where it can go, and with what.
:::
`,
  },
  points: {
    "H432/4.2.1a": String.raw`
### Polarity and hydrogen bonding
The O–H group is polar (O is much more electronegative than H), so alcohols form **hydrogen bonds**:
- with **each other**: alcohols have much **higher boiling points** (lower volatility) than alkanes of similar mass, because hydrogen bonds take more energy to overcome than London forces;
- with **water**: small alcohols are **soluble**. As the carbon chain gets longer, the non-polar part dominates and solubility falls.

### Primary, secondary, tertiary
Count the carbons bonded to the carbon carrying the OH:

| Type | Carbons on the C–OH carbon | Example |
|---|---|---|
| primary | 1 (or 0, methanol) | propan-1-ol, $\ce{CH3CH2CH2OH}$ |
| secondary | 2 | propan-2-ol, $\ce{CH3CH(OH)CH3}$ |
| tertiary | 3 | 2-methylpropan-2-ol, $\ce{(CH3)3COH}$ |
`,
    "H432/4.2.1b": String.raw`
Alcohols burn completely to carbon dioxide and water:
$$\ce{C2H5OH + 3O2 -> 2CO2 + 3H2O}$$
Ethanol is used as a fuel, and can be made from crops (biofuel).
`,
    "H432/4.2.1c": String.raw`
The oxidising agent is **acidified potassium dichromate(VI)**, $\ce{K2Cr2O7}$/$\ce{H2SO4}$. It turns from **orange to green** when it oxidises something. Write the oxidising agent as $[\ce{O}]$.

| Alcohol | Conditions | Product |
|---|---|---|
| **primary** | **distil** as it forms | **aldehyde**: $\ce{CH3CH2OH + [O] -> CH3CHO + H2O}$ |
| **primary** | **heat under reflux**, excess oxidising agent | **carboxylic acid**: $\ce{CH3CH2OH + 2[O] -> CH3COOH + H2O}$ |
| **secondary** | heat under reflux | **ketone**: $\ce{CH3CH(OH)CH3 + [O] -> CH3COCH3 + H2O}$ |
| **tertiary** | — | **no reaction**: stays orange |

:::tip Why the conditions decide the product
Distilling removes the aldehyde as soon as it forms (it has a lower boiling point), so it can't be oxidised further. Reflux keeps everything in the flask, so the aldehyde goes on to the acid.
:::

:::exam Telling them apart
Warm each alcohol with acidified dichromate: primary and secondary turn it green; tertiary leaves it orange.
:::
`,
    "H432/4.2.1d": String.raw`
Heating an alcohol with an **acid catalyst** ($\ce{H3PO4}$ or concentrated $\ce{H2SO4}$) removes water: **dehydration**, an **elimination** reaction, giving an **alkene**.
$$\ce{CH3CH2OH -> CH2=CH2 + H2O}$$

:::mistake More than one alkene
An unsymmetrical alcohol like butan-2-ol can lose its H from either side, giving but-1-ene and but-2-ene (which also has E and Z forms). Give all of them when asked.
:::
`,
    "H432/4.2.1e": String.raw`
An alcohol reacts with a **hydrogen halide** to make a **haloalkane**: a substitution reaction. The HBr is made in the flask from sodium bromide and sulfuric acid:
$$\ce{NaBr + H2SO4 -> NaHSO4 + HBr}$$
$$\ce{CH3CH2OH + HBr -> CH3CH2Br + H2O}$$
`,
    "H432/4.2.2a": String.raw`
In **hydrolysis**, the halogen is replaced by an OH group, making an alcohol.

### With aqueous alkali
Heat under reflux with $\ce{NaOH(aq)}$:
$$\ce{CH3CH2Br + OH- -> CH3CH2OH + Br-}$$

### Comparing rates, with silver nitrate
Add each haloalkane to **ethanol** (a shared solvent) and **aqueous silver nitrate**, in a water bath at 50 °C. Water slowly hydrolyses them, releasing halide ions, which form a silver halide precipitate:
$$\ce{CH3CH2X + H2O -> CH3CH2OH + H+ + X-}, \quad \ce{Ag+ + X- -> AgX(s)}$$
Time how long each precipitate takes to appear: **iodo** first (yellow), then **bromo** (cream), then **chloro** (white).
`,
    "H432/4.2.2b": String.raw`
:::key Nucleophile
An **electron pair donor**.
:::

Nucleophiles have a **lone pair** and are attracted to an electron-poor ($\delta+$) carbon. Examples: $\ce{OH-}$, $\ce{H2O}$, $\ce{NH3}$, $\ce{CN-}$.

:::remember Electrophile vs nucleophile
An **electrophile** accepts an electron pair (it attacks C=C, 4.1.3). A **nucleophile** donates one (it attacks a $\delta+$ carbon).
:::
`,
    "H432/4.2.2c": String.raw`
:::widget mechanism {"reaction": "sn2"}
Hydroxide ions and bromoethane, step by step.
:::

1. The C–Br bond is polar: $\ce{C^{\delta+}-Br^{\delta-}}$.
2. A **lone pair** on the $\ce{OH-}$ is attracted to the $\delta+$ carbon: curly arrow from the lone pair to the C.
3. At the same time the **C–Br bond breaks** heterolytically: curly arrow from the bond to the Br.
4. Products: the alcohol and a bromide ion, $\ce{Br-}$.

:::exam Marks on this mechanism
The dipole on C–Br; the arrow from the **lone pair on the O** of $\ce{OH-}$ (show the lone pair and the negative charge) to the carbon; the arrow from the C–Br bond to Br; and $\ce{Br-}$ as a product.
:::
`,
    "H432/4.2.2d": String.raw`
| Bond | Bond enthalpy, kJ mol⁻¹ | Rate of hydrolysis |
|---|---|---|
| C–F | 467 | slowest |
| C–Cl | 346 | ↓ |
| C–Br | 290 | ↓ |
| C–I | 228 | fastest |

The **weaker** the C–halogen bond, the **faster** the hydrolysis. Bond enthalpy decides the rate, not polarity.

:::mistake The polarity trap
C–F is the most polar bond, so you might expect it to attract nucleophiles most. But it's so strong that it's the hardest to break, so iodoalkanes react fastest.
:::
`,
    "H432/4.2.2e": String.raw`
**CFCs** are unreactive, so they last long enough to reach the **stratosphere**. There, **UV** radiation breaks the C–Cl bond:
$$\ce{CF2Cl2 -> CF2Cl^. + Cl^.}$$

The chlorine radical **catalyses** the breakdown of ozone:
$$\ce{Cl^. + O3 -> ClO^. + O2}$$
$$\ce{ClO^. + O -> Cl^. + O2}$$
Overall: $\ce{O3 + O -> 2O2}$. The $\ce{Cl^.}$ is regenerated, so one radical can destroy thousands of ozone molecules.

Nitrogen monoxide radicals (from aircraft and lightning) do the same:
$$\ce{NO^. + O3 -> NO2^. + O2} \qquad \ce{NO2^. + O -> NO^. + O2}$$

:::tip Writing them
Two propagation steps, the radical used in the first and returned in the second. Add them to get the overall equation.
:::
`,
    "H432/4.2.3a": String.raw`
### Heating under reflux
A condenser fitted **vertically** above the flask: volatile reactants and products condense and drip back, so the mixture can be heated for a long time without losing anything.

### Distillation
Heat the mixture; the liquid with the lowest boiling point evaporates first, condenses in a **sloping** condenser, and is collected. Collect the fraction that boils near the product's boiling point.

### Purifying an organic liquid
1. **Separating funnel**: shake with water or sodium hydrogencarbonate solution (to remove acid), release the pressure, let the layers separate, run off the lower layer. Know which layer is which (the denser one is at the bottom).
2. **Drying**: add an anhydrous salt (**MgSO₄** or **CaCl₂**) until it no longer clumps and the liquid is clear; filter or decant.
3. **Redistillation**: collect only what distils within a degree or two of the product's boiling point.

:::exam Safety and technique points
Water enters the condenser at the **bottom**; add anti-bumping granules; never heat a closed system; use an electric heater for flammable organics.
:::
`,
    "H432/4.2.3b": String.raw`
For a molecule with several functional groups, find each group, then predict the reactions of **each one** separately.

| Group | Reacts with |
|---|---|
| C=C | $\ce{Br2}$ (decolourises), HBr, $\ce{H2}$/Ni, steam |
| primary/secondary OH | $\ce{Cr2O7^2-}$/$\ce{H+}$ (oxidised), HBr (to haloalkane), acid and heat (alkene) |
| C–X (haloalkane) | $\ce{NaOH(aq)}$ (to alcohol), $\ce{AgNO3}$ (precipitate) |

:::example Example
$\ce{CH2=CHCH2OH}$ has a C=C and a primary OH: it decolourises bromine water **and** turns acidified dichromate green.
:::
`,
    "H432/4.2.3c": String.raw`
Work out a two-stage route by asking: what's one step away from the **target**? Can I make **that** from the starting material?

:::steps Worked example: ethene to ethanoic acid
+++
Ethanoic acid comes from oxidising a primary alcohol (reflux, acidified dichromate).
+++
Ethanol comes from ethene with steam and a phosphoric acid catalyst.
+++
Route: ethene → (steam, $\ce{H3PO4}$) → ethanol → ($\ce{K2Cr2O7}$/$\ce{H2SO4}$, reflux) → ethanoic acid.
:::

:::widget synthesis-map {"quiz": true}
Find the two steps between two compounds.
:::
`,
    "H432/4.2.4a": String.raw`
Infrared radiation makes covalent bonds **vibrate** (stretch and bend) more. Each kind of bond absorbs IR at particular **frequencies** (written as wavenumbers, cm⁻¹), which depend on the bond's strength and the masses of the atoms.
`,
    "H432/4.2.4b": String.raw`
$\ce{CO2}$, $\ce{H2O}$ and $\ce{CH4}$ contain C=O, O–H and C–H bonds, which **absorb infrared** radiation given off by the Earth's surface and re-emit it, warming the atmosphere: the greenhouse effect. Rising levels are linked to **global warming**, which has led to changes in energy use (renewable energy, carbon capture, efficiency targets).
`,
    "H432/4.2.4c": String.raw`
:::widget ir {}
Spectra for an alkane, an alcohol, an aldehyde or ketone, and a carboxylic acid. Find the peaks that give each away.
:::

| Bond | Wavenumber, cm⁻¹ | Look |
|---|---|---|
| O–H in an **alcohol** | 3200–3600 | **broad** |
| O–H in a **carboxylic acid** | 2500–3300 | **very broad** |
| C=O (aldehyde, ketone, acid, ester) | 1630–1820 | **strong and sharp** |
| C–O | 1000–1300 | |
| C–H | 2850–3100 | (in almost everything) |

- **Alcohol**: broad O–H, no C=O.
- **Aldehyde or ketone**: C=O, no O–H.
- **Carboxylic acid**: C=O **and** a very broad O–H.
`,
    "H432/4.2.4d": String.raw`
Use the data sheet's table of absorptions. Name the **bond** responsible for each peak you use, with its wavenumber, and say what it shows (and what's missing: no C=O peak rules out aldehydes, ketones and acids).

:::tip Ignore the fingerprint region
Below about 1500 cm⁻¹ there are many overlapping peaks unique to each molecule. Use it only to match against a known spectrum.
:::
`,
    "H432/4.2.4e": String.raw`
- **Air pollution**: IR spectroscopy measures the concentrations of gases like CO and NO in car exhaust and the air, from their characteristic absorptions.
- **Breathalysers**: measure ethanol in the breath from the absorption of its C–H bonds (and O–H), the amount absorbed showing how much ethanol there is.
`,
    "H432/4.2.4f": String.raw`
In a mass spectrometer, the molecules are ionised. The **molecular ion**, $\ce{M+}$, is the whole molecule with one electron removed. Its peak is the one with the **highest $m/z$** (ignoring a tiny $M+1$ peak from carbon-13), and its $m/z$ is the **relative molecular mass**.

:::check {"kind":"number","value":46,"sf":2}
The molecular ion peak of ethanol, $\ce{C2H5OH}$, is at what $m/z$?
---
$2(12) + 6(1) + 16 = 46$.
:::
`,
    "H432/4.2.4g": String.raw`
Molecular ions break up into **fragments**. Only the positive fragments are detected. Common ones:

| $m/z$ | Fragment |
|---|---|
| 15 | $\ce{CH3+}$ |
| 29 | $\ce{C2H5+}$ (or $\ce{CHO+}$) |
| 31 | $\ce{CH2OH+}$ (primary alcohols) |
| 43 | $\ce{C3H7+}$ or $\ce{CH3CO+}$ |
| 45 | $\ce{COOH+}$ |

:::tip Differences matter too
A peak 15 below $\ce{M+}$ means a $\ce{CH3}$ was lost; 17 below, an OH; 29 below, $\ce{C2H5}$ or CHO.
:::
`,
    "H432/4.2.4h": String.raw`
Put all the evidence together:

1. **Elemental analysis** (percentage composition) → **empirical formula**.
2. **Mass spectrum** → $M_\text{r}$ from the molecular ion → **molecular formula**.
3. **IR spectrum** → the **functional groups**.
4. **Fragments** → parts of the structure.

:::steps Worked example
C 60.0%, H 13.3%, O 26.7%; $\ce{M+}$ at 60; IR shows a broad peak at 3350 cm⁻¹ and no peak near 1700; a fragment at 31.
+++
Empirical formula: C 5.00, H 13.3, O 1.67 → ratio 3 : 8 : 1, $\ce{C3H8O}$ ($M_\text{r}$ 60), which is also the molecular formula.
+++
Broad 3350 cm⁻¹ and no C=O: an **alcohol**.
+++
A fragment at 31 is $\ce{CH2OH+}$: a **primary** alcohol. So it's **propan-1-ol**, $\ce{CH3CH2CH2OH}$.
:::
`,
  },
};

export default notes;
