import type { NoteFile } from "../index";

const notes: NoteFile = {
  points: {
    "9MA0/seq-binomial-integer": String.raw`
Expanding $(a + b)^n$ by multiplying out brackets gets slow fast. The **binomial expansion** gives every term at once.

### The pattern
$$(a+b)^n = a^n + \binom{n}{1}a^{n-1}b + \binom{n}{2}a^{n-2}b^2 + \dots + \binom{n}{r}a^{n-r}b^r + \dots + b^n$$

- The power of $a$ goes **down** from $n$ to 0 while the power of $b$ goes **up** from 0 to $n$. In every term they **add up to $n$**.
- The numbers in front, $\binom{n}{r}$ (also written $^n\mathrm{C}_r$), are the rows of **Pascal's triangle**:
$$\binom{n}{r} = \frac{n!}{r!\,(n-r)!}$$
where $n! = n \times (n-1) \times \dots \times 2 \times 1$.

:::widget pascal {}
Choose $n$, $a$ and $b$ for $(a + bx)^n$, and see each term built from its $\binom{n}{r}$ and powers.
:::

:::steps Worked example: expand $(2 + 3x)^4$
+++
The coefficients for $n = 4$ (Pascal's row): 1, 4, 6, 4, 1.
+++
$1 \cdot 2^4 + 4 \cdot 2^3 (3x) + 6 \cdot 2^2 (3x)^2 + 4 \cdot 2\,(3x)^3 + (3x)^4$
+++
$= 16 + 96x + 216x^2 + 216x^3 + 81x^4$
:::

:::mistake Brackets round the whole term
$(3x)^2 = 9x^2$, not $3x^2$. Put brackets round $bx$ every time, especially when $b$ is negative: $(-2x)^3 = -8x^3$.
:::

:::check {"kind":"number","value":-280,"sf":3}
Find the coefficient of $x^3$ in the expansion of $(1 - 2x)^7$.
---
The $x^3$ term is $\binom{7}{3}(1)^4(-2x)^3 = 35 \times (-8x^3) = -280x^3$. Coefficient: $-280$.
:::

### Approximations
For small $x$, the later terms are tiny, so the first few terms give a good estimate.

:::steps Worked example: estimate $0.98^7$
+++
$0.98 = 1 - 2x$ with $x = 0.01$. So use $(1 - 2x)^7 = 1 - 14x + 84x^2 - 280x^3 + \dots$
+++
$\approx 1 - 0.14 + 0.0084 = 0.8684$ (to the $x^2$ term)
+++
The true value is $0.86813\ldots$: very close, because $x^3$ and beyond are tiny.
:::

:::tip Checking an expansion
Put $x = 1$: the coefficients must add up to $(a + b)^n$. For $(2+3x)^4$: $16 + 96 + 216 + 216 + 81 = 625 = 5^4$. ✓
:::
`,
    "9MA0/diff-gradient": String.raw`
The gradient of a straight line is the same everywhere. A curve's gradient keeps changing. At any point, the curve's gradient is the gradient of its **tangent** there: the straight line that just touches it.

The **derivative** $\dfrac{dy}{dx}$ (or $f'(x)$) is a formula for that gradient at **any** point $x$.

:::widget plot {"fn": "x^3 - 3*x", "x": [-3, 3], "y": [-5, 5], "tangent": true, "derivative": true}
Move the point. The tangent's gradient is $f'(x)$. Turn on the gradient function and watch it cross zero exactly where the curve turns.
:::

### A rate of change
The derivative tells you how fast $y$ changes as $x$ changes. If $s$ is distance and $t$ time, $\dfrac{ds}{dt}$ is velocity; if $V$ is a volume, $\dfrac{dV}{dt}$ is how fast it's filling.

### Sketching the gradient function
| Where the curve is… | The gradient function is… |
|---|---|
| going up | above the $x$-axis (positive) |
| going down | below the $x$-axis (negative) |
| at a turning point | **zero**: it crosses the $x$-axis |
| steepest | at its furthest from the axis |

:::tip Read it off the curve
Go along the curve left to right, saying "up, steep / up, gentle / flat / down…" and plot that as heights. Every max or min of $f$ becomes a root of $f'$.
:::

:::steps Worked example: sketch the gradient function of $y = x^3 - 3x$
The curve rises, turns at a maximum at $x = -1$, falls, turns at a minimum at $x = 1$, then rises again.
+++
**Mark the roots of $f'$**: the turning points are at $x = -1$ and $x = 1$, so the gradient function crosses the $x$-axis there.
+++
**Signs between them**: going up for $x < -1$ (so $f' > 0$); down between $-1$ and $1$ ($f' < 0$); up again for $x > 1$ ($f' > 0$).
+++
**Steepest point**: the curve is falling fastest at $x = 0$, so $f'$ is at its lowest there.
+++
**Ends**: the curve gets steeper and steeper at both ends, so $f'$ heads up at both ends. Join it up: a ∪-shaped curve through $(-1, 0)$ and $(1, 0)$ with its minimum at $x = 0$. (Check: $f'(x) = 3x^2 - 3$.)
:::

:::widget gradient-sketch {}
A curve, and three sketches. Which one is its gradient function?
:::

:::remember One degree down
Differentiating a polynomial lowers its degree by one: a cubic's gradient function is a quadratic, a quadratic's is a straight line. Use it to check the shape of your sketch.
:::
`,
    "9MA0/diff-first-principles": String.raw`
Take two points on the curve: $(x, f(x))$ and a point a tiny step $h$ further along, $(x + h, f(x+h))$. The gradient of the chord between them is
$$\frac{f(x+h) - f(x)}{h}$$
Slide the second point towards the first ($h \to 0$) and the chord becomes the tangent:
$$f'(x) = \lim_{h \to 0} \frac{f(x+h) - f(x)}{h}$$

:::widget lab-tangent {}
Shrink $h$ and watch the chord close in on the tangent.
:::

:::steps Worked example: differentiate $f(x) = x^2$ from first principles
+++
$\dfrac{f(x+h) - f(x)}{h} = \dfrac{(x+h)^2 - x^2}{h}$
+++
$= \dfrac{x^2 + 2xh + h^2 - x^2}{h} = \dfrac{2xh + h^2}{h} = 2x + h$
+++
As $h \to 0$, $2x + h \to 2x$. So $f'(x) = 2x$.
:::

:::steps Worked example: $f(x) = x^3$
+++
$(x+h)^3 = x^3 + 3x^2h + 3xh^2 + h^3$
+++
$\dfrac{(x+h)^3 - x^3}{h} = \dfrac{3x^2h + 3xh^2 + h^3}{h} = 3x^2 + 3xh + h^2$
+++
As $h \to 0$, this $\to 3x^2$.
:::

:::exam Every line, or lose marks
Write the limit, substitute, **expand**, **cancel the $h$**, and then say "**as $h \to 0$**" before the final answer. Skipping the limit statement costs the last mark.
:::
`,
    "9MA0/diff-powers": String.raw`
### The rule
$$y = x^n \quad\Rightarrow\quad \frac{dy}{dx} = nx^{n-1}$$
**Bring the power down, then take one off it.** It works for any rational $n$: negative and fractional powers too.

- A **constant multiple** stays: $\dfrac{d}{dx}(5x^3) = 15x^2$.
- Differentiate **sums and differences** term by term.
- A **constant** on its own differentiates to **0** (a horizontal line has gradient 0).
- $\dfrac{d}{dx}(kx) = k$.

### Rewrite as powers first
| Write | As | Differentiate |
|---|---|---|
| $\sqrt{x}$ | $x^{1/2}$ | $\tfrac12 x^{-1/2}$ |
| $\dfrac{1}{x^2}$ | $x^{-2}$ | $-2x^{-3}$ |
| $\dfrac{3}{\sqrt{x}}$ | $3x^{-1/2}$ | $-\tfrac32 x^{-3/2}$ |
| $\dfrac{1}{4x}$ | $\tfrac14 x^{-1}$ | $-\tfrac14 x^{-2}$ |

:::mistake Brackets and fractions
- Expand brackets first: $(x+1)(x-2) = x^2 - x - 2$, then differentiate.
- Split fractions first: $\dfrac{x^3 + 2}{x} = x^2 + 2x^{-1}$.
- $\dfrac{1}{3x^2}$ is $\tfrac13 x^{-2}$, **not** $3x^{-2}$.
:::

:::check {"kind":"expression","value":"6x^2 + 4/x^2"}
Differentiate $y = 2x^3 - \dfrac{4}{x}$.
---
$y = 2x^3 - 4x^{-1}$, so $\dfrac{dy}{dx} = 6x^2 + 4x^{-2} = 6x^2 + \dfrac{4}{x^2}$.
:::

:::check {"kind":"expression","value":"2x - 1 + 3/(2*sqrt(x))"}
Differentiate $y = x^2 - x + 3\sqrt{x}$.
---
$3\sqrt{x} = 3x^{1/2}$ differentiates to $\tfrac32 x^{-1/2} = \dfrac{3}{2\sqrt{x}}$. So $\dfrac{dy}{dx} = 2x - 1 + \dfrac{3}{2\sqrt{x}}$.
:::
`,
    "9MA0/diff-tangents": String.raw`
### Tangent at a point
1. Find the point: $x_1$ and $y_1 = f(x_1)$.
2. Find the gradient there: $m = f'(x_1)$.
3. Use $y - y_1 = m(x - x_1)$.

### Normal at a point
The **normal** is perpendicular to the tangent, so its gradient is $-\dfrac{1}{m}$ (the negative reciprocal). Same point, same formula.

:::widget plot {"fn": "x^3 - 2*x", "x": [-2.5, 3], "y": [-4, 8], "tangent": true, "normal": true, "at": 1.5}
Move the point: the tangent and the normal are always at right angles.
:::

:::steps Worked example: $y = x^3 - 2x$ at $x = 2$
+++
Point: $y = 8 - 4 = 4$, so $(2, 4)$.
+++
Gradient: $\dfrac{dy}{dx} = 3x^2 - 2 = 3(4) - 2 = 10$.
+++
Tangent: $y - 4 = 10(x - 2)$, so $y = 10x - 16$.
+++
Normal: gradient $-\tfrac{1}{10}$: $y - 4 = -\tfrac{1}{10}(x - 2)$, so $x + 10y - 42 = 0$.
:::

:::check {"kind":"number","value":5,"sf":1}
Find the gradient of the tangent to $y = x^2 + 3x$ at the point where $x = 1$.
---
$\dfrac{dy}{dx} = 2x + 3 = 2 + 3 = 5$.
:::

:::tip "In the form ax + by + c = 0"
That means integers $a$, $b$, $c$. Multiply through to clear fractions, then move everything to one side.
:::
`,
    "9MA0/diff-second": String.raw`
Differentiate twice and you get the **second derivative**, $\dfrac{d^2y}{dx^2}$ or $f''(x)$. It's the **rate of change of the gradient**.

:::steps Example
$y = x^3 - 6x^2 + 4$
+++
$\dfrac{dy}{dx} = 3x^2 - 12x$
+++
$\dfrac{d^2y}{dx^2} = 6x - 12$
:::

### What it tells you
- $f''(x) > 0$: the gradient is **increasing**: the curve bends upwards (like a cup).
- $f''(x) < 0$: the gradient is **decreasing**: the curve bends downwards (like a cap).

At a stationary point that tells you which kind it is: **positive → minimum**, **negative → maximum** (see the next part). If it's zero, the test doesn't decide, and you look at the gradient either side.

:::check {"kind":"expression","value":"12x^2 - 2"}
Find $\dfrac{d^2y}{dx^2}$ for $y = x^4 - x^2 + 7x$.
---
$\dfrac{dy}{dx} = 4x^3 - 2x + 7$, then $\dfrac{d^2y}{dx^2} = 12x^2 - 2$.
:::
`,
    "9MA0/diff-stationary": String.raw`
### Stationary points
At a **stationary point** the gradient is zero: $\dfrac{dy}{dx} = 0$. Maximums and minimums (turning points) are stationary points.

1. Differentiate.
2. Set $\dfrac{dy}{dx} = 0$ and solve for $x$.
3. Put each $x$ back into $y$ (the **original** equation) for the coordinates.
4. Decide the nature: $\dfrac{d^2y}{dx^2} > 0$ is a **minimum**, $< 0$ a **maximum**.

:::widget plot {"fn": "x^3 - 3*x^2 - 9*x + 5", "x": [-3, 5], "y": [-30, 20], "tangent": true, "stationary": true, "at": 0}
The stationary points are marked. Move the point across each one and watch the gradient change sign.
:::

:::steps Worked example: $y = x^3 - 3x^2 - 9x + 5$
+++
$\dfrac{dy}{dx} = 3x^2 - 6x - 9 = 3(x - 3)(x + 1) = 0$, so $x = 3$ or $x = -1$.
+++
$x = 3$: $y = 27 - 27 - 27 + 5 = -22$. $x = -1$: $y = -1 - 3 + 9 + 5 = 10$.
+++
$\dfrac{d^2y}{dx^2} = 6x - 6$. At $x = 3$: $12 > 0$, a **minimum** at $(3, -22)$. At $x = -1$: $-12 < 0$, a **maximum** at $(-1, 10)$.
:::

### Increasing and decreasing
- **Increasing** where $f'(x) > 0$; **decreasing** where $f'(x) < 0$.
- For the example: $3(x-3)(x+1) > 0$ when $x < -1$ or $x > 3$: increasing there, decreasing for $-1 < x < 3$.

:::check {"kind":"number","value":4,"sf":1}
Find the $x$-coordinate of the stationary point of $y = x^2 - 8x + 3$.
---
$\dfrac{dy}{dx} = 2x - 8 = 0$, so $x = 4$.
:::

:::exam Optimisation questions
"Find the maximum volume" is a stationary point question: write the quantity in one variable, differentiate, set to zero, solve, **show it's a maximum** with the second derivative, and answer the question asked (the volume, not just $x$).
:::

### Sketching a curve with differentiation
Put together everything you can find, in this order:
1. **Where it crosses the axes**: $y$ when $x = 0$; $x$ when $y = 0$ (factorise).
2. **Stationary points**: solve $\dfrac{dy}{dx} = 0$, find $y$, and decide max or min with $\dfrac{d^2y}{dx^2}$.
3. **What happens at the ends**: for a polynomial, the leading term decides (e.g. $+x^3$ goes from bottom left to top right).
4. **Sketch**: plot the points, label them with coordinates, and join with a smooth curve that has exactly those turning points.

:::steps Worked example: sketch $y = x^3 - 3x^2$
+++
**Axes**: $y = 0$ when $x^2(x - 3) = 0$: at $x = 0$ (a repeated root: the curve **touches** the axis) and $x = 3$. The $y$-intercept is 0.
+++
**Stationary points**: $\dfrac{dy}{dx} = 3x^2 - 6x = 3x(x - 2) = 0$, so $x = 0$ or $x = 2$; that gives $(0, 0)$ and $(2, -4)$.
+++
**Nature**: $\dfrac{d^2y}{dx^2} = 6x - 6$: at $x = 0$ it's $-6$ (a **maximum**), at $x = 2$ it's $6$ (a **minimum**).
+++
**Ends**: a positive cubic: down on the left, up on the right. Sketch through $(0, 0)$ (max, touching the axis), down to $(2, -4)$ (min), up through $(3, 0)$.
:::

:::widget plot {"fn": "x^3 - 3*x^2", "x": [-1.5, 4], "y": [-6, 4], "stationary": true, "tangent": true, "at": 1}
Check the sketch: the stationary points are found and labelled for you.
:::

### Modelling with differentiation
In a modelling question, the derivative is a **rate of change** in a real context, and stationary points are the **largest or smallest** possible values: the most volume, the least material, the lowest cost.

### The method
1. Write the quantity you want to maximise or minimise (volume, area, cost) as a formula.
2. If it has two variables, use the other information (a fixed amount of fencing, a fixed volume) to **eliminate one**.
3. **Differentiate** and set the derivative equal to zero.
4. **Solve**, keeping only values that make sense (lengths must be positive, and fit inside the card).
5. **Show it's a maximum (or minimum)**: second derivative.
6. **Answer the question**: give the volume (or cost), with units.

:::steps Worked example: the open box
Squares of side $x$ cm are cut from the corners of a 30 cm square of card, and the sides folded up to make an open box. Find the greatest volume.
+++
**Formula**: the base is $(30 - 2x)$ by $(30 - 2x)$ and the height is $x$, so $V = x(30 - 2x)^2 = 4x^3 - 120x^2 + 900x$.
+++
**Sensible values**: $0 < x < 15$ (you can't cut more than half the side away).
+++
**Differentiate**: $\dfrac{dV}{dx} = 12x^2 - 240x + 900 = 0$, so $x^2 - 20x + 75 = 0$, $(x - 5)(x - 15) = 0$, and $x = 5$ (15 gives no box).
+++
**Maximum?** $\dfrac{d^2V}{dx^2} = 24x - 240 = -120$ at $x = 5$: negative, so a **maximum**.
+++
**Answer**: $V = 5 \times 20^2 = 2000$ cm³.
:::

:::widget optimise {}
Change the size of the cut-out squares and watch the volume. Where is the gradient of the volume graph zero?
:::

:::check {"kind":"number","value":1250,"sf":3}
A farmer has 100 m of fencing to make a rectangular pen against a long wall (so only three sides need fencing). Find the largest area, in m².
---
Let the sides perpendicular to the wall be $x$: the other side is $100 - 2x$. $A = x(100 - 2x) = 100x - 2x^2$. $\dfrac{dA}{dx} = 100 - 4x = 0$, so $x = 25$; $\dfrac{d^2A}{dx^2} = -4 < 0$, a maximum. $A = 25 \times 50 = 1250$ m².
:::

### Rates of change in context
The derivative's **units** are "units of $y$ per unit of $x$". If $V$ (cm³) depends on $t$ (seconds), $\dfrac{dV}{dt}$ is in cm³ s⁻¹: how fast the volume is changing **at that moment**. A negative value means it's decreasing.

:::mistake Answering the wrong question
Finding $x = 5$ is the method, not the answer. Read the question again and give what it asks for, with units, and check it's possible (a length can't be negative or longer than the card).
:::
`,
    "9MA0/int-powers": String.raw`
Integration **reverses** differentiation. If $\dfrac{dy}{dx} = 2x$, then $y = x^2 + c$, where $c$ could be any number (every curve $x^2 + c$ has gradient $2x$).

### The rule
$$\int x^n\,dx = \frac{x^{n+1}}{n+1} + c \qquad (n \neq -1)$$
**Add one to the power, then divide by the new power.** And always **$+\,c$**, the constant of integration.

- Constant multiples stay, and sums integrate term by term.
- Rewrite roots and fractions as powers first, exactly as for differentiating.
- $\int k\,dx = kx + c$.

:::steps Worked example: $\displaystyle\int \left(6x^2 - \frac{2}{x^3} + 5\right)dx$
+++
Rewrite: $6x^2 - 2x^{-3} + 5$.
+++
$\dfrac{6x^3}{3} - \dfrac{2x^{-2}}{-2} + 5x + c$
+++
$= 2x^3 + x^{-2} + 5x + c = 2x^3 + \dfrac{1}{x^2} + 5x + c$
:::

### Finding $c$
If you know a point on the curve, substitute it to find $c$.

:::steps Example
$\dfrac{dy}{dx} = 6x^2 - 2$, and the curve passes through $(1, 5)$. Find $y$.
+++
$y = 2x^3 - 2x + c$
+++
$5 = 2 - 2 + c$, so $c = 5$: $y = 2x^3 - 2x + 5$.
:::

:::check {"kind":"expression","value":"4x^3 + 6x","constant":true,"answer":"x^4 + 3x^2 + c"}
Find $\displaystyle\int (4x^3 + 6x)\,dx$. (Include the constant.)
---
$\dfrac{4x^4}{4} + \dfrac{6x^2}{2} + c = x^4 + 3x^2 + c$.
:::

:::mistake The two lost marks
Forgetting $+\,c$, and dividing by the **old** power instead of the new one.
:::
`,
    "9MA0/int-definite": String.raw`
A **definite integral** has limits, and gives a number, not a function:
$$\int_a^b f(x)\,dx = \Big[F(x)\Big]_a^b = F(b) - F(a)$$
where $F$ is the integral of $f$. The $+c$ cancels, so you leave it out.

### The area under a curve
:::key The Fundamental Theorem of Calculus
Integration and differentiation are inverse processes, and the definite integral $\int_a^b f(x)\,dx$ gives the area between the curve, the $x$-axis and the lines $x = a$ and $x = b$ (where the curve is above the axis).
:::

:::widget plot {"fn": "x^2 - 2*x + 2", "x": [-1, 4], "y": [-1, 8], "area": [0, 3]}
Drag the limits. The shaded area is the definite integral between them.
:::

:::steps Worked example: $\displaystyle\int_1^3 (3x^2 - 2x)\,dx$
+++
$= \Big[x^3 - x^2\Big]_1^3$
+++
$= (27 - 9) - (1 - 1) = 18$
:::

:::check {"kind":"number","value":4.6667,"tol":0.01}
Evaluate $\displaystyle\int_0^2 (x^2 + 1)\,dx$, to 3 significant figures (or as a fraction).
---
$\Big[\tfrac{x^3}{3} + x\Big]_0^2 = \tfrac83 + 2 = \tfrac{14}{3} = 4.67$.
:::

### Areas below the axis
Where the curve is **below** the $x$-axis, the integral comes out **negative**. For an area, find where the curve crosses the axis, integrate each part separately, and add the sizes.

:::widget plot {"fn": "x^2 - 4", "x": [-3, 3], "y": [-5, 5], "area": [-2, 2]}
Here the whole area is below the axis: the integral is $-\tfrac{32}{3}$, so the area is $\tfrac{32}{3}$.
:::

### Area between a curve and a line
Area between them = $\int_a^b (\text{top} - \text{bottom})\,dx$, where $a$ and $b$ are where they meet.

:::mistake Crossing the axis
Integrating straight across a root makes the positive and negative parts cancel. Sketch the curve first, every time.
:::
`,
  },
};

export default notes;
