import type { NoteFile } from "../index";

/**
 * Sections of the Pure Year 1 course the first notes didn't cover, added to
 * the points they belong to (lib/alevel/notes/index.ts joins them on).
 * Written for this app; nothing here is taken from a textbook.
 */
const notes: NoteFile = {
  points: {
    "9MA0/alg-quad-graphs": String.raw`
### Functions
A **function** takes each input and gives exactly one output. We write $f(x) = x^2 - 4x + 7$, and $f(3)$ means "put 3 in": $f(3) = 9 - 12 + 7 = 4$.

- The **domain** is the set of inputs allowed; the **range** the set of outputs that come out.
- The **roots** of a function are the values of $x$ where $f(x) = 0$.

Completing the square gives a quadratic function's **least (or greatest) value**: $f(x) = (x - 2)^2 + 3$, and a square can't be negative, so the minimum value is 3, when $x = 2$. The range is $f(x) \ge 3$.

:::check {"kind":"number","value":3,"sf":1}
Find the minimum value of $f(x) = x^2 - 4x + 7$.
---
$f(x) = (x - 2)^2 + 3$: the smallest $(x - 2)^2$ can be is 0, so the minimum is 3.
:::

### Modelling with quadratics
Quadratics model things that rise and fall: a thrown ball, profit against price, the arch of a bridge.

:::steps Worked example: a ball's height
A ball's height in metres after $t$ seconds is modelled by $h = 20t - 5t^2$.
+++
**Greatest height**: complete the square: $h = -5(t^2 - 4t) = -5(t - 2)^2 + 20$. The greatest height is **20 m**, at $t = 2$ s.
+++
**When it lands**: $h = 0$: $5t(4 - t) = 0$, so $t = 4$ s (and $t = 0$, when it's thrown).
+++
**Limits of the model**: it ignores air resistance, and only makes sense for $0 \le t \le 4$: it predicts negative heights after that.
:::

:::check {"kind":"number","value":20,"sf":2}
Using $h = 20t - 5t^2$, what is the greatest height, in metres?
---
$h = -5(t - 2)^2 + 20$, so 20 m.
:::
`,
    "9MA0/alg-inequalities": String.raw`
### Regions
An inequality in $x$ and $y$ describes a **region** of the graph:

- $y > f(x)$ is the region **above** the curve; $y < f(x)$ is **below** it.
- Draw the boundary **dashed** for $<$ or $>$ (points on it aren't included) and **solid** for $\le$ or $\ge$.
- Several inequalities together: the region where **all** of them are true. Questions say whether to shade the region you want or the parts you don't: read it, and label the region $R$.

:::tip Test a point
Not sure which side? Put a point that's clearly on one side, like $(0, 0)$, into the inequality. True: that side is in the region.
:::

:::choose
Which point lies in the region $y > x^2 - 4$ and $y < 2x$?
[ ] $(0, 0)$
[x] $(1, 1)$
[ ] $(3, 2)$
[ ] $(-1, 0)$
---
$(1, 1)$: $1 > 1 - 4$ ✓ and $1 < 2$ ✓. For $(0, 0)$, $0 < 0$ fails; for $(3, 2)$, $2 > 5$ fails; for $(-1, 0)$, $0 < -2$ fails.
:::
`,
    "9MA0/alg-curve-sketching": String.raw`
### Points of intersection
The solutions of $f(x) = g(x)$ are the $x$-coordinates where the graphs of $y = f(x)$ and $y = g(x)$ **meet**. So sketching both tells you **how many** solutions there are, even when you can't solve the equation.

:::example Example
How many solutions does $x^3 = \dfrac1x$ have? Sketch $y = x^3$ and $y = \dfrac1x$: they cross twice (once in the first quadrant, once in the third), so there are **two** real solutions.
:::
`,
    "9MA0/coord-lines": String.raw`
### Length and area
The **distance** between $(x_1, y_1)$ and $(x_2, y_2)$ comes from Pythagoras:
$$d = \sqrt{(x_2 - x_1)^2 + (y_2 - y_1)^2}$$

For the **area** of a triangle, find a base and the perpendicular height. Often one side is on an axis, or two sides are perpendicular (check their gradients multiply to $-1$), which gives a base and height straight away.

:::check {"kind":"number","value":5,"sf":1}
Find the distance between $(1, 2)$ and $(4, 6)$.
---
$\sqrt{3^2 + 4^2} = 5$.
:::
`,
    "9MA0/coord-circle-properties": String.raw`
### Midpoints and perpendicular bisectors
- The **midpoint** of $(x_1, y_1)$ and $(x_2, y_2)$ is $\left(\dfrac{x_1 + x_2}{2}, \dfrac{y_1 + y_2}{2}\right)$.
- The **perpendicular bisector** of a line segment goes through its midpoint at right angles to it: gradient $-\dfrac{1}{m}$.

:::check {"kind":"point","x":4,"y":3}
Find the midpoint of $(2, 5)$ and $(6, 1)$.
---
$\left(\dfrac{2 + 6}{2}, \dfrac{5 + 1}{2}\right) = (4, 3)$.
:::

### Circles and triangles
- The circle through all three corners of a triangle (its **circumcircle**) has its centre where the **perpendicular bisectors** of the sides meet. Find two of them and solve simultaneously.
- If the triangle is **right-angled**, its hypotenuse is a **diameter** of the circumcircle (the angle in a semicircle), so the centre is the hypotenuse's midpoint.

:::tip Show a triangle is right-angled
Either show two sides' gradients multiply to $-1$, or show the three side lengths satisfy Pythagoras.
:::
`,
    "9MA0/alg-factor-theorem": String.raw`
### Algebraic fractions
Simplify by **factorising** the top and bottom fully, then **cancelling** common factors (whole brackets, never individual terms).

:::steps Worked example: simplify $\dfrac{x^2 - 9}{x^2 + x - 6}$
+++
Factorise: $\dfrac{(x + 3)(x - 3)}{(x + 3)(x - 2)}$.
+++
Cancel the common factor $(x + 3)$: $\dfrac{x - 3}{x - 2}$.
:::

:::check {"kind":"expression","value":"(x - 3)/(x - 2)"}
Simplify $\dfrac{x^2 - 9}{x^2 + x - 6}$.
---
$\dfrac{(x + 3)(x - 3)}{(x + 3)(x - 2)} = \dfrac{x - 3}{x - 2}$.
:::

:::mistake Cancelling terms
In $\dfrac{x + 3}{x + 5}$ nothing cancels: the $x$s are terms, not factors.
:::
`,
    "9MA0/trig-equations": String.raw`
### Angles in all four quadrants
Angles are measured **anticlockwise** from the positive $x$-axis. In which quadrants each ratio is **positive**:

| Quadrant | Angles | Positive |
|---|---|---|
| 1st | 0° to 90° | **A**ll |
| 2nd | 90° to 180° | **S**in |
| 3rd | 180° to 270° | **T**an |
| 4th | 270° to 360° | **C**os |

Read anticlockwise from the 1st quadrant: **A**ll **S**ilver **T**ea **C**ups (CAST). For any angle, the value is the ratio of its **acute related angle** (the angle to the $x$-axis), with the sign from the table.

:::choose
What is $\sin 210°$?
[ ] $\tfrac12$
[x] $-\tfrac12$
[ ] $\tfrac{\sqrt3}{2}$
[ ] $-\tfrac{\sqrt3}{2}$
---
210° is in the 3rd quadrant, 30° past 180°: the related angle is 30°, and sin is negative there. $\sin 210° = -\sin 30° = -\tfrac12$.
:::
`,
    "9MA0/trig-basic-identities": String.raw`
### Equations that need an identity
If an equation mixes $\sin$ and $\cos$, use an identity to write it in **one** function, then solve.

:::steps Worked example: $2\cos^2 x + \sin x = 1$ for $0° \le x < 360°$
+++
$\cos^2 x = 1 - \sin^2 x$: $2 - 2\sin^2 x + \sin x = 1$, so $2\sin^2 x - \sin x - 1 = 0$.
+++
$(2\sin x + 1)(\sin x - 1) = 0$, so $\sin x = -\tfrac12$ or $\sin x = 1$.
+++
$\sin x = 1$: $x = 90°$. $\sin x = -\tfrac12$: $x = 210°$ or $330°$.
:::
`,
    "9MA0/exp-solving": String.raw`
### Working with natural logarithms
$\ln$ and $e$ undo each other: $\ln(e^x) = x$ and $e^{\ln x} = x$.

- $e^{kx} = b$: take $\ln$ of both sides, $x = \dfrac{\ln b}{k}$.
- $\ln(\ldots) = c$: raise $e$ to both sides, $\ldots = e^c$.

:::check {"kind":"number","value":0.768,"sf":3}
Solve $e^{3x} = 10$, to 3 significant figures.
---
$3x = \ln 10$, so $x = \dfrac{\ln 10}{3} = 0.768$.
:::

:::check {"kind":"number","value":6.39,"sf":3}
Solve $\ln(x + 1) = 2$, to 3 significant figures.
---
$x + 1 = e^2$, so $x = e^2 - 1 = 6.39$.
:::
`,
    "9MA0/vec-problems": String.raw`
### Modelling with vectors
- **Velocity** is a vector; **speed** is its magnitude.
- An object starting at position $\mathbf{r}_0$ moving with constant velocity $\mathbf{v}$ is at $\mathbf{r} = \mathbf{r}_0 + t\mathbf{v}$ after time $t$.
- The **resultant** of several forces is their vector sum.

:::check {"kind":"number","value":5,"sf":1}
A boat moves with velocity $(3\mathbf{i} + 4\mathbf{j})$ m s⁻¹. What is its speed?
---
$|3\mathbf{i} + 4\mathbf{j}| = \sqrt{9 + 16} = 5$ m s⁻¹.
:::
`,
  },
};

export default notes;
