import type { NoteFile } from "../index";

const notes: NoteFile = {
  intros: {
    "H432/3.2.1": String.raw`
Every reaction breaks bonds and makes new ones. Breaking costs energy, making releases it, and the difference is the **enthalpy change**, $\Delta H$. This topic is about measuring that difference directly (heat a known mass of water and see how hot it gets) and working it out indirectly (bond enthalpies, Hess cycles) when you can't measure it.

:::remember The one idea under the whole topic
Energy is conserved. Whatever the reacting chemicals (the **system**) lose, the **surroundings** gain, and the other way round. Every sign in this topic follows from that.
:::
`,
  },
  points: {
    "H432/3.2.1a": String.raw`
**Enthalpy**, $H$, is the heat energy stored in a chemical system. You can't measure it directly, but you can measure how much it _changes_:

$$\Delta H = H_\text{products} - H_\text{reactants}$$

| | Exothermic | Endothermic |
|---|---|---|
| Energy goes | from the system to the surroundings | from the surroundings into the system |
| Sign of $\Delta H$ | negative | positive |
| Surroundings | get hotter | get colder |
| Examples | combustion, neutralisation, respiration | thermal decomposition of $\ce{CaCO3}$, photosynthesis, dissolving $\ce{NH4NO3}$ |

:::tip Getting the sign right every time
Think from the chemicals' point of view. If the beaker gets hot, the chemicals have _given away_ energy, so their enthalpy went down: $\Delta H$ is negative. A hot beaker means a negative $\Delta H$.
:::

:::choose
A student mixes two solutions and the thermometer falls from 21.0 °C to 17.5 °C. Which is true?
[ ] The reaction is exothermic and $\Delta H$ is negative
[x] The reaction is endothermic and $\Delta H$ is positive
[ ] The reaction is endothermic and $\Delta H$ is negative
[ ] There isn't enough information to tell
---
The surroundings (the water and thermometer) got colder, so energy went _into_ the chemicals. Their enthalpy rose, so $\Delta H$ is positive: endothermic.
:::
`,
    "H432/3.2.1b": String.raw`
An **enthalpy profile diagram** shows the enthalpy of the reactants and products, and the path between them.

- The vertical axis is enthalpy, $H$. There's no zero and no scale: only the _difference_ matters.
- Reactants on the left, products on the right, each a short horizontal line labelled with their formulae.
- $\Delta H$ is a vertical arrow **from the reactants to the products**. It points down for an exothermic reaction and up for an endothermic one.

:::widget energy-profile {"dH": -90, "Ea": 70}
Drag the sliders to change $\Delta H$ and $E_\text{a}$. Watch which way the $\Delta H$ arrow points.
:::

:::mistake Common ways to lose the mark
- Drawing the $\Delta H$ arrow with a head at both ends, or from products to reactants.
- Forgetting to label the axis (enthalpy, not "energy" or "time").
- Putting the products higher than the reactants for an exothermic reaction.
:::
`,
    "H432/3.2.1c": String.raw`
The **activation energy**, $E_\text{a}$, is the minimum energy colliding particles need for a reaction to happen. It's needed to start breaking bonds.

On an enthalpy profile, $E_\text{a}$ is the arrow from the **reactants** up to the **top of the hump**. Every reaction has one, exothermic or endothermic.

- A large $E_\text{a}$ means few collisions have enough energy, so the reaction is slow at room temperature (methane and oxygen sit together safely until a spark).
- For an endothermic reaction, $E_\text{a}$ must be at least as big as $\Delta H$, since the products are already above the reactants.

:::key Definition to learn word for word
Activation energy: the minimum energy required to start a reaction by the breaking of bonds.
:::

:::exam
"Explain why the reaction doesn't happen at room temperature even though it's exothermic" is an activation energy question: too few particles have energy $\ge E_\text{a}$.
:::
`,
    "H432/3.2.1d": String.raw`
### Standard conditions
So that values can be compared, enthalpy changes are quoted under **standard conditions**, shown by the symbol $^\ominus$:

- pressure **100 kPa**
- a stated temperature, usually **298 K** (25 °C)
- solutions at **1 mol dm⁻³**

A substance's **standard state** is its physical state under these conditions: water is $\ce{H2O(l)}$, carbon is $\ce{C(s)}$ (graphite), oxygen is $\ce{O2(g)}$.

### The four definitions
:::key Enthalpy change of reaction, $\Delta_\text{r}H$
The enthalpy change for a reaction with the amounts shown in the chemical equation.
:::
:::key Standard enthalpy change of formation, $\Delta_\text{f}H^\ominus$
The enthalpy change when **1 mole of a compound** is formed **from its elements** in their standard states, under standard conditions.
:::
:::key Standard enthalpy change of combustion, $\Delta_\text{c}H^\ominus$
The enthalpy change when **1 mole of a substance** reacts **completely with oxygen**, under standard conditions, all reactants and products in their standard states.
:::
:::key Standard enthalpy change of neutralisation, $\Delta_\text{neut}H^\ominus$
The enthalpy change when an acid and a base react to form **1 mole of water**, under standard conditions.
:::

:::tip Write the equation, and the definition writes itself
For $\Delta_\text{f}H^\ominus$ of ethanol, exactly 1 mol of product, from elements, in their standard states:
$$\ce{2C(s) + 3H2(g) + 1/2O2(g) -> C2H5OH(l)}$$
Fractions are fine (and needed) to keep the 1 mol on the right side.
:::

:::remember Quick facts examiners love
- $\Delta_\text{f}H^\ominus$ of an **element** in its standard state is **zero** (nothing is formed).
- $\Delta_\text{c}H^\ominus$ is always negative.
- $\Delta_\text{neut}H^\ominus$ for a strong acid with a strong base is about −57 kJ mol⁻¹, whichever pair you use, because the reaction is always $\ce{H+(aq) + OH-(aq) -> H2O(l)}$.
:::

:::choose
Which equation represents the standard enthalpy change of formation of water?
[ ] $\ce{2H2(g) + O2(g) -> 2H2O(l)}$
[x] $\ce{H2(g) + 1/2O2(g) -> H2O(l)}$
[ ] $\ce{H2(g) + 1/2O2(g) -> H2O(g)}$
[ ] $\ce{2H(g) + O(g) -> H2O(l)}$
---
One mole of product, from elements in their standard states. Water's standard state is liquid, and hydrogen and oxygen exist as $\ce{H2}$ and $\ce{O2}$, not atoms.
:::
`,
    "H432/3.2.1e": String.raw`
Measure a temperature change, and you can work out the energy transferred:

$$q = mc\Delta T$$

| Symbol | Meaning | Units |
|---|---|---|
| $q$ | energy transferred | J |
| $m$ | mass of the **water or solution** being heated | g |
| $c$ | specific heat capacity, 4.18 for water | J g⁻¹ K⁻¹ |
| $\Delta T$ | temperature change (a change of 1 °C is a change of 1 K) | K |

Then divide by the moles that reacted, and add the sign:
$$\Delta H = -\frac{q}{n}$$

:::steps Worked example: combustion of ethanol
Burning 0.460 g of ethanol, $\ce{C2H5OH}$, heats 200 g of water from 19.5 °C to 32.0 °C. Find $\Delta_\text{c}H$.
+++
**Energy:** $q = mc\Delta T = 200 \times 4.18 \times 12.5 = 10\,450$ J $= 10.45$ kJ.
Note $m$ is the 200 g of _water_, not the 0.460 g of ethanol.
+++
**Moles burnt:** $n = \dfrac{0.460}{46.0} = 0.0100$ mol.
+++
**Per mole, with a sign:** the water got hotter, so it's exothermic:
$\Delta_\text{c}H = -\dfrac{10.45}{0.0100} = -1045 \approx -1050$ kJ mol⁻¹ (3 s.f.).
+++
**Compare:** the data book value is −1367 kJ mol⁻¹. The experiment is less exothermic because heat escapes to the air and the copper can, and combustion is incomplete (soot on the can).
:::

:::widget calorimeter {}
Burn a fuel under a can of water, then work out its enthalpy change of combustion from your own readings.
:::

:::check {"kind":"number","value":6.27,"sf":3}
100 g of water warms by 15.0 K. How much energy did it gain, in kJ?
---
$q = 100 \times 4.18 \times 15.0 = 6270$ J $= 6.27$ kJ.
:::

:::check {"kind":"number","value":-56.8,"sf":3}
25.0 cm³ of 1.00 mol dm⁻³ HCl is added to 25.0 cm³ of 1.00 mol dm⁻³ NaOH. The temperature rises by 6.80 K. Calculate $\Delta_\text{neut}H$ in kJ mol⁻¹. (Assume the solution's density is 1.00 g cm⁻³ and $c = 4.18$ J g⁻¹ K⁻¹.)
---
Mass of solution $= 50.0$ g, so $q = 50.0 \times 4.18 \times 6.80 = 1421$ J.
Moles of water $= 0.0250$ mol (from 0.0250 mol of each).
$\Delta H = -1.421 / 0.0250 = -56.8$ kJ mol⁻¹.
:::

:::mistake The three classic slips
1. Using the mass of fuel (or of solid) as $m$. It's always the mass of the thing that changes temperature.
2. Forgetting to turn J into kJ before dividing.
3. Leaving off the minus sign for a temperature rise.
:::
`,
    "H432/3.2.1f": String.raw`
### Average bond enthalpy
:::key Definition
Average bond enthalpy: the enthalpy change for breaking 1 mole of a stated bond in **gaseous** molecules, averaged over many different compounds.
:::

- Breaking bonds **takes in** energy (endothermic, positive).
- Making bonds **gives out** energy (exothermic, negative).
- If the bonds made are stronger overall than those broken, more energy comes out than goes in: the reaction is exothermic.

$$\Delta_\text{r}H = \sum(\text{bonds broken}) - \sum(\text{bonds made})$$

:::tip The order to remember: "broken minus made"
Draw every molecule out with all its bonds before you count. Most lost marks come from missing a bond, not from the arithmetic.
:::

:::widget bond-enthalpy {}
Pick a reaction, count the bonds broken and made, and see $\Delta H$ build up.
:::

:::steps Worked example: burning methane
$\ce{CH4 + 2O2 -> CO2 + 2H2O}$, with C–H 413, O=O 498, C=O 805, O–H 464 kJ mol⁻¹.
+++
**Broken:** 4 C–H and 2 O=O: $4(413) + 2(498) = 2648$ kJ mol⁻¹
+++
**Made:** 2 C=O and 4 O–H: $2(805) + 4(464) = 3466$ kJ mol⁻¹
+++
$\Delta_\text{r}H = 2648 - 3466 = -818$ kJ mol⁻¹
+++
**Why not −890, the data book value?** Bond enthalpies are averages over many compounds, not the values for these exact molecules, and they're for gases, whereas water's standard state is liquid.
:::

:::check {"kind":"number","value":391,"sf":3}
$\ce{N2 + 3H2 -> 2NH3}$, $\Delta H = -92$ kJ mol⁻¹. N≡N is 945 and H–H is 436 kJ mol⁻¹. Calculate the average N–H bond enthalpy, in kJ mol⁻¹.
---
Broken: $945 + 3(436) = 2253$. Made: $6x$ (2 molecules × 3 N–H).
$2253 - 6x = -92$, so $6x = 2345$ and $x = 391$ kJ mol⁻¹.
:::
`,
    "H432/3.2.1g": String.raw`
:::key Hess' law
If a reaction can happen by more than one route, the enthalpy change is the same whichever route is taken.
:::

That lets you find enthalpy changes you can't measure, by going round a cycle of ones you can.

### From enthalpy changes of formation
Elements sit at the **bottom**, and arrows point **up** to both sides:
$$\Delta_\text{r}H = \sum \Delta_\text{f}H(\text{products}) - \sum \Delta_\text{f}H(\text{reactants})$$

### From enthalpy changes of combustion
The combustion products ($\ce{CO2}$, $\ce{H2O}$) sit at the **bottom**, and arrows point **down** to them:
$$\Delta_\text{r}H = \sum \Delta_\text{c}H(\text{reactants}) - \sum \Delta_\text{c}H(\text{products})$$

:::remember Which way round?
**F**ormation: **P**roducts minus reactants. **C**ombustion: **R**eactants minus products. Or don't memorise either: draw the cycle and follow the arrows, adding when you go with an arrow and subtracting when you go against it.
:::

:::steps Worked example: formation of ethanol from combustion data
$\Delta_\text{c}H$: C(s) −394, H₂(g) −286, C₂H₅OH(l) −1367 kJ mol⁻¹. Find $\Delta_\text{f}H$ of ethanol.
+++
The reaction: $\ce{2C(s) + 3H2(g) + 1/2O2(g) -> C2H5OH(l)}$
+++
Both sides burn to $\ce{2CO2 + 3H2O}$. Route 1 (direct): burn the elements: $2(-394) + 3(-286) = -1646$.
+++
Route 2: make ethanol ($\Delta_\text{f}H$), then burn it (−1367). The routes are equal: $\Delta_\text{f}H + (-1367) = -1646$
+++
$\Delta_\text{f}H = -1646 + 1367 = -279$ kJ mol⁻¹
:::

:::widget hess-cycle {}
Build the cycle: choose formation or combustion data, and follow each arrow to the answer.
:::

:::check {"kind":"number","value":-891,"sf":3}
$\Delta_\text{f}H$: CH₄(g) −75, CO₂(g) −394, H₂O(l) −286 kJ mol⁻¹. Calculate $\Delta_\text{c}H$ of methane, $\ce{CH4 + 2O2 -> CO2 + 2H2O}$, in kJ mol⁻¹.
---
Products minus reactants: $[-394 + 2(-286)] - [-75 + 0] = -966 + 75 = -891$ kJ mol⁻¹. $\ce{O2}$ is an element, so its $\Delta_\text{f}H$ is 0.
:::

:::check {"kind":"number","value":-106,"sf":3}
$\Delta_\text{c}H$: C(s) −394, H₂(g) −286, C₃H₈(g) −2220 kJ mol⁻¹. Calculate $\Delta_\text{f}H$ of propane, in kJ mol⁻¹.
---
$\ce{3C + 4H2 -> C3H8}$: reactants minus products $= [3(-394) + 4(-286)] - (-2220) = -2326 + 2220 = -106$ kJ mol⁻¹.
:::
`,
    "H432/3.2.1h": String.raw`
### Measuring directly
**Reactions in solution** (neutralisation, displacement, dissolving):
1. Measure a known volume of one solution into a polystyrene cup with a lid, standing in a beaker so it doesn't tip.
2. Record its temperature every 30 s for a few minutes.
3. Add the second reactant at a known time, stir, and keep recording for several minutes.
4. Plot temperature against time and **extrapolate** the cooling line back to the time of mixing. That gives the temperature rise there would have been with no heat loss.

**Combustion:** a spirit burner under a copper can holding a known mass of water. Weigh the burner before and after, and use draught shields.

### Measuring indirectly
Some enthalpy changes can't be measured: the reaction is too slow, needs heating, or gives a mixture. Measure two reactions you _can_ do, and connect them in a Hess cycle. Classic example: thermal decomposition of $\ce{CaCO3}$, from the enthalpy changes of $\ce{CaCO3}$ and of $\ce{CaO}$ reacting with hydrochloric acid.

:::exam Explaining why your value differs from the data book
- **Heat loss** to the surroundings (the biggest, always worth saying)
- **Incomplete combustion** (soot), or evaporation of the fuel from the wick
- Heat absorbed by the container
- The assumption that the solution has the density and specific heat capacity of water
- Non-standard conditions
:::

:::tip Improving the experiment
Match each improvement to an error: lid and insulation for heat loss, draught shields for combustion, a more precise thermometer for the measurement uncertainty, extrapolating the cooling curve for heat lost during mixing.
:::
`,
  },
};

export default notes;
