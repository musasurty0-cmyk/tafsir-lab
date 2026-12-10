import type { NoteFile } from "../index";

const notes: NoteFile = {
  intros: {
    "H432/3.2.2": String.raw`
A reaction happens when particles **collide** with **enough energy** (at least the activation energy) and the **right orientation**. Everything in this topic is one of two levers on that:

- make collisions **more frequent** (concentration, pressure), or
- make a bigger **fraction** of collisions have enough energy (temperature, a catalyst).

:::remember Say which lever
In every rate explanation, examiners want to know which lever you pulled. "More collisions" is concentration or pressure. "More particles with energy at least $E_\text{a}$" is temperature or a catalyst.
:::
`,
  },
  points: {
    "H432/3.2.2a": String.raw`
The **rate of reaction** is the change in concentration of a reactant or product per unit time, usually in mol dm⁻³ s⁻¹.

### Concentration
More particles in the same volume, so they collide **more often**. More collisions per second means more _successful_ collisions per second, so a faster rate.

### Pressure (gases)
The same number of gas particles squeezed into a smaller volume is the same thing as a higher concentration: collisions are more frequent.

:::widget collisions {}
Add particles or heat them up. Count the collisions, and the ones with enough energy to react.
:::

:::exam The full-marks answer
"Increasing the concentration increases the **number of particles per unit volume**, so there are **more frequent collisions**, and so **more successful collisions per unit time**."
Three ideas: particles per volume, collision frequency, successful collisions per second.
:::

:::mistake Not the energy
Concentration and pressure do _not_ change the energy of the particles, or the fraction that have $E \ge E_\text{a}$. Only temperature (and a catalyst, by moving $E_\text{a}$) do that.
:::
`,
    "H432/3.2.2b": String.raw`
Follow a reaction by measuring something that changes (gas volume, mass, concentration) and plot it against time. The **gradient** of the curve is the rate.

- At the start the curve is steepest: the rate is fastest because concentrations are highest.
- It levels off when a reactant runs out: the rate is zero.

To find the rate **at a particular time**, draw a **tangent** to the curve there, and work out its gradient:
$$\text{rate} = \text{gradient} = \frac{\Delta y}{\Delta x}$$

:::widget rate-tangent {}
Move along the curve. The tangent shows the rate at that moment: watch it fall as the reaction slows.
:::

:::tip Tangents that get the mark
Use a ruler, make the tangent long (across most of the graph), and pick two points on it far apart to read the gradient. Show the triangle on your graph.
:::

:::check {"kind":"number","value":1.5,"sf":2}
A tangent to a gas volume against time graph passes through (10 s, 25 cm³) and (40 s, 70 cm³). What is the rate at that point, in cm³ s⁻¹?
---
Gradient $= \dfrac{70 - 25}{40 - 10} = \dfrac{45}{30} = 1.5$ cm³ s⁻¹.
:::

:::remember Initial rate
The initial rate is the gradient of the tangent drawn at $t = 0$.
:::
`,
    "H432/3.2.2c": String.raw`
:::key Catalyst
A substance that increases the rate of a reaction **without being used up** by the overall reaction.
:::

It may take part in the reaction, but it's **regenerated** at the end, so you get it all back.

It works by providing an **alternative reaction route with a lower activation energy**. More particles have at least this lower $E_\text{a}$, so more collisions succeed.

:::widget energy-profile {"dH": -100, "Ea": 120}
Add the catalyst: a new, lower hump. The reactants and products, and so $\Delta H$, are exactly the same.
:::

:::mistake Two wrong explanations
- "A catalyst lowers the activation energy." Not quite: it gives a _different route_ which has a lower activation energy.
- "A catalyst gives the particles more energy" or "more collisions". It does neither.
:::
`,
    "H432/3.2.2d": String.raw`
:::key Homogeneous catalyst
In the **same phase** as the reactants, e.g. aqueous $\ce{H+}$ catalysing a reaction in solution. It forms an intermediate with the reactants, which then breaks down to give the products and the catalyst back.
:::
:::key Heterogeneous catalyst
In a **different phase** from the reactants, usually a solid with gas or liquid reactants. The reactants are **adsorbed** onto its surface, react there, and the products **desorb**.
:::

| Process | Catalyst | Type |
|---|---|---|
| Haber process, $\ce{N2 + 3H2 <=> 2NH3}$ | iron, Fe | heterogeneous |
| Hydrogenation of alkenes | nickel, Ni | heterogeneous |
| Catalytic converters | platinum, palladium, rhodium | heterogeneous |
| Making esters, hydration of ethene | acid, $\ce{H+}$ / $\ce{H3PO4}$ | homogeneous (esters) |
| Ozone breakdown in the stratosphere | chlorine radicals, $\ce{Cl^.}$ | homogeneous |

### Why catalysts matter
- **Lower temperatures** are needed, so **less energy** is used, so **less fossil fuel is burnt** and **less $\ce{CO2}$** is released.
- They can allow routes with **higher atom economy** and less waste.
- Lower costs, so the products are cheaper to make.

:::exam The sustainability chain
Examiners want the chain, not one word: catalyst → lower temperature → less energy demand → less fossil fuel burnt → less $\ce{CO2}$ emitted.
:::
`,
    "H432/3.2.2e": String.raw`
Three ways to follow a reaction:

1. **Gas volume**: collect the gas in a gas syringe (or an upturned measuring cylinder of water) and read the volume at regular intervals.
2. **Mass loss**: if a gas escapes, stand the flask on a balance with a cotton wool plug (lets gas out, keeps acid spray in) and record the mass at intervals.
3. **Time for a fixed change**: e.g. sodium thiosulfate and hydrochloric acid make a sulfur precipitate. Time how long until a cross under the flask disappears. Then $\text{rate} \propto \dfrac{1}{\text{time}}$.

:::steps Worked example: from a time to a rate
With $0.20$ mol dm⁻³ thiosulfate the cross vanishes in 50 s; with $0.10$ mol dm⁻³ it takes 100 s. How do the rates compare?
+++
Relative rate $= \dfrac{1}{t}$: $\dfrac{1}{50} = 0.020$ s⁻¹ and $\dfrac{1}{100} = 0.010$ s⁻¹.
+++
Doubling the concentration doubled the rate.
:::

:::tip Making it a fair test
Change one variable (e.g. concentration), and keep the rest the same: temperature (water bath), total volume, the mass and size of any solid, the same cross and the same observer.
:::
`,
    "H432/3.2.2f": String.raw`
In a gas or liquid, the particles don't all have the same energy. The **Boltzmann distribution** shows how many particles have each energy.

:::widget boltzmann {"catalyst": false}
Look at the shape before changing anything. Then change the temperature.
:::

Features you must draw (and examiners check):
- It **starts at the origin**: no particles have zero energy.
- One **peak**: the most likely energy.
- A long tail that **never touches the energy axis**: there's no maximum energy.
- The **area under the curve** is the total number of particles.

Mark $E_\text{a}$ on the energy axis. Only particles in the **area to the right** of $E_\text{a}$ have enough energy to react when they collide.

:::mistake Shape errors that lose marks
Starting the curve above zero, letting the tail meet the axis, or giving it two humps.
:::
`,
    "H432/3.2.2g": String.raw`
### Temperature
At a higher temperature the particles have more energy on average:

- the peak is **lower** and moves **to the right**,
- the area stays the same (same number of particles),
- so a **bigger area lies beyond $E_\text{a}$**: more particles have enough energy to react.

There are also slightly more collisions (particles move faster), but that's a small effect. The big one is the larger **proportion of collisions** that succeed. That is why a 10 °C rise can roughly double a rate.

### A catalyst
The curve **doesn't change**, but $E_\text{a}$ moves **to the left** (the new route's lower activation energy). More of the area is now beyond it.

:::widget boltzmann {}
Raise the temperature, then try the catalyst instead. Compare how many molecules get over $E_\text{a}$.
:::

:::choose
What happens to the Boltzmann distribution when a catalyst is added?
[ ] The peak moves to the right
[ ] The peak gets taller and moves left
[x] The curve stays the same, and the activation energy moves to a lower energy
[ ] The area under the curve increases
---
The particles' energies don't change, so the curve is the same. The catalyst offers a route with a lower $E_\text{a}$, so more of the particles are beyond it.
:::

:::exam Drawing the higher-temperature curve
Start at the origin, peak lower and to the right, cross the original curve once, and stay **above** it at high energies, never touching the axis.
:::
`,
  },
};

export default notes;
