import type { NoteFile } from "../index";

const notes: NoteFile = {
  intros: {
    "H432/3.2.3": String.raw`
Many reactions don't go to completion: as soon as products form, some turn back into reactants. Eventually both happen at the same rate and nothing seems to change. This topic is about that balance, how to push it one way or the other, and how industry chooses its conditions.

:::widget lab-equilibrium {}
A live model. It runs by itself: watch it settle, then change something and see it find a new balance. The test at the bottom is checked and counts as evidence.
:::
`,
  },
  points: {
    "H432/3.2.3a": String.raw`
:::key Dynamic equilibrium
In a **closed system**, the **rate of the forward reaction equals the rate of the reverse reaction**, so the **concentrations** of reactants and products **don't change**.
:::

- **Dynamic**: both reactions are still happening, all the time.
- **Closed system**: nothing gets in or out (an open beaker would let a gas escape and the reaction would just go one way).
- The concentrations are **constant**, not equal. There can be far more products than reactants, or the other way round.

:::mistake "The concentrations are equal"
The most common wrong answer. They're _constant_, and they're almost never equal.
:::

:::choose
At equilibrium, which is true?
[ ] The forward and reverse reactions have stopped
[ ] The concentrations of reactants and products are equal
[x] The forward and reverse reactions happen at the same rate
[ ] There are always more products than reactants
---
Both reactions carry on at equal rates, which is why nothing changes overall.
:::
`,
    "H432/3.2.3b": String.raw`
:::key Le Chatelier's principle
When a system in equilibrium is subjected to a change, the **position of equilibrium shifts to minimise (oppose) the change**.
:::

| Change | The equilibrium shifts… | Why |
|---|---|---|
| Add a reactant | to the right | uses up the added reactant |
| Remove a product | to the right | replaces the product |
| Increase pressure | to the side with **fewer gas moles** | fewer molecules means lower pressure |
| Increase temperature | in the **endothermic** direction | takes in the extra heat |
| Decrease temperature | in the **exothermic** direction | gives out heat |

:::steps Worked example: the Haber process
$\ce{N2(g) + 3H2(g) <=> 2NH3(g)}$, $\Delta H = -92$ kJ mol⁻¹. What raises the yield of ammonia?
+++
**Pressure:** 4 gas moles on the left, 2 on the right. Higher pressure shifts it to the right, the side with fewer moles. Yield goes up.
+++
**Temperature:** the forward reaction is exothermic. Lower temperature shifts it in the exothermic direction, to the right. Yield goes up.
+++
**Removing ammonia** as it forms (it's cooled and liquefied) also shifts it right.
:::

:::tip Answer in three steps
1. State the change. 2. Say which way the equilibrium moves. 3. Say why, in terms of opposing the change ("to the side with fewer gas moles", "in the endothermic direction"). Without step 3 it's one mark, not two.
:::

:::choose
$\ce{H2(g) + I2(g) <=> 2HI(g)}$. What does increasing the pressure do to the position of equilibrium?
[ ] Shifts it to the right
[ ] Shifts it to the left
[x] Nothing: there are 2 gas moles on each side
---
Pressure only matters if the two sides have different numbers of gas moles. Here both have 2.
:::
`,
    "H432/3.2.3c": String.raw`
A catalyst speeds up the **forward and the reverse reactions by the same amount**. So:

- equilibrium is reached **sooner**,
- but the **position** of equilibrium doesn't change, and nor does the yield.

:::remember Why industry still uses one
The same yield, but in less time, and at a lower temperature, so with less energy.
:::
`,
    "H432/3.2.3d": String.raw`
Watch a coloured equilibrium change colour.

### Temperature: cobalt chloride
$$\ce{[Co(H2O)6]^2+(aq) + 4Cl-(aq) <=> [CoCl4]^2-(aq) + 6H2O(l)}$$
pink on the left, blue on the right. In a hot water bath it turns **blue**; in ice it turns **pink**. Heating favours the endothermic direction, so the **forward reaction is endothermic**.

### Concentration: chromate and dichromate
$$\ce{2CrO4^2-(aq) + 2H+(aq) <=> Cr2O7^2-(aq) + H2O(l)}$$
yellow on the left, orange on the right. Adding acid ($\ce{H+}$) turns it **orange** (shifts right); adding alkali removes $\ce{H+}$ and turns it **yellow** (shifts left).

### Pressure: nitrogen dioxide
$\ce{2NO2(g) <=> N2O4(g)}$: brown on the left, colourless on the right. Squeezing a sealed syringe briefly darkens it (more concentrated), then it fades as the equilibrium shifts right to fewer moles.

:::exam Working out ΔH from a colour change
Find which colour heating favours. That side is the endothermic direction. So if heating turns it to the products' colour, the forward reaction is endothermic ($\Delta H$ positive).
:::
`,
    "H432/3.2.3e": String.raw`
Industry wants a **good yield** and a **fast rate**, at a **sensible cost**. These pull in different directions, so the conditions are a **compromise**.

### The Haber process: $\ce{N2 + 3H2 <=> 2NH3}$, $\Delta H = -92$ kJ mol⁻¹
| Condition | Best for yield | Best for rate | Used, and why |
|---|---|---|---|
| Temperature | low | high | about **450 °C**: lower would give more ammonia, but far too slowly |
| Pressure | high | high | about **200 atm**: higher costs too much to build and run, and is less safe |
| Catalyst | no effect | faster | **iron**: same yield, sooner |

Unreacted nitrogen and hydrogen are **recycled**, so the low yield per pass (about 15%) doesn't waste them.

:::tip The structure of a compromise answer
For temperature: "A lower temperature would give a higher equilibrium yield because the forward reaction is exothermic, but the rate would be too slow. So a compromise temperature is used." Pressure: "Higher pressure gives a higher yield and rate, but it is expensive (energy to compress, strong equipment) and dangerous."
:::
`,
    "H432/3.2.3f": String.raw`
For a reaction $\ce{aA + bB <=> cC + dD}$ with everything in the same phase (homogeneous):
$$K_\text{c} = \frac{[\text{C}]^c\,[\text{D}]^d}{[\text{A}]^a\,[\text{B}]^b}$$
Square brackets mean equilibrium concentration in mol dm⁻³. **Products on top, reactants underneath**, each raised to the power of its number in the equation.

### Units
Put the units into the expression and cancel.

:::steps Worked example: ammonia
$\ce{N2(g) + 3H2(g) <=> 2NH3(g)}$. At equilibrium $[\ce{N2}] = 0.40$, $[\ce{H2}] = 1.20$, $[\ce{NH3}] = 0.20$ mol dm⁻³.
+++
$K_\text{c} = \dfrac{[\ce{NH3}]^2}{[\ce{N2}][\ce{H2}]^3}$
+++
$K_\text{c} = \dfrac{0.20^2}{0.40 \times 1.20^3} = \dfrac{0.040}{0.6912} = 0.0579$
+++
Units: $\dfrac{(\text{mol dm}^{-3})^2}{(\text{mol dm}^{-3})(\text{mol dm}^{-3})^3} = (\text{mol dm}^{-3})^{-2} = \text{dm}^6\,\text{mol}^{-2}$
:::

:::check {"kind":"number","value":48.0,"sf":3}
$\ce{H2(g) + I2(g) <=> 2HI(g)}$. At equilibrium, $[\ce{H2}] = 0.10$, $[\ce{I2}] = 0.20$ and $[\ce{HI}] = 0.98$ mol dm⁻³. Calculate $K_\text{c}$.
---
$K_\text{c} = \dfrac{0.98^2}{0.10 \times 0.20} = \dfrac{0.9604}{0.020} = 48.0$. No units: they cancel (2 on top, 1 + 1 underneath).
:::

:::mistake Two easy slips
Forgetting the powers (it's $[\ce{H2}]^3$, not $3[\ce{H2}]$), and using starting amounts instead of the concentrations **at equilibrium**.
:::

:::remember Only temperature changes Kc
Changing concentration or pressure moves the position, but $K_\text{c}$ stays the same: the concentrations rearrange until the expression equals $K_\text{c}$ again. A catalyst doesn't change it either.
:::
`,
    "H432/3.2.3g": String.raw`
The size of $K_\text{c}$ tells you where the equilibrium lies:

| $K_\text{c}$ | Position of equilibrium |
|---|---|
| much greater than 1 | far to the right: mostly products |
| about 1 | about halfway |
| much less than 1 | far to the left: mostly reactants |

:::choose
For a reaction $K_\text{c} = 3.2 \times 10^{-8}$. Where does the equilibrium lie?
[x] Well to the left: mostly reactants
[ ] Well to the right: mostly products
[ ] About halfway
---
A tiny $K_\text{c}$ means the products (on top of the fraction) are tiny compared with the reactants.
:::
`,
  },
};

export default notes;
