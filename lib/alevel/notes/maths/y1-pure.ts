import type { NoteFile } from "../index";

const notes: NoteFile = {
  points: {
    "9MA0/alg-indices": String.raw`
| Law | Example |
|---|---|
| $a^m \times a^n = a^{m+n}$ | $x^3 \times x^4 = x^7$ |
| $a^m \div a^n = a^{m-n}$ | $x^5 \div x^2 = x^3$ |
| $(a^m)^n = a^{mn}$ | $(x^2)^3 = x^6$ |
| $a^0 = 1$ | $7^0 = 1$ |
| $a^{-n} = \dfrac{1}{a^n}$ | $2^{-3} = \dfrac18$ |
| $a^{1/n} = \sqrt[n]{a}$ | $8^{1/3} = 2$ |
| $a^{m/n} = \left(\sqrt[n]{a}\right)^m$ | $27^{2/3} = 3^2 = 9$ |

:::tip Fractional powers: root first
For $a^{m/n}$, take the root first (smaller numbers), then the power. And a negative power just means "one over".
:::

:::check {"kind":"number","value":9,"sf":1}
Evaluate $27^{2/3}$.
---
$\sqrt[3]{27} = 3$, then $3^2 = 9$.
:::

:::check {"kind":"number","value":0.25,"sf":2}
Evaluate $16^{-1/2}$.
---
$16^{1/2} = 4$, so $16^{-1/2} = \dfrac14 = 0.25$.
:::

:::mistake Adding the bases
$2^3 \times 2^4 = 2^7$, not $4^7$. The laws only work when the **base** is the same.
:::
`,
    "9MA0/alg-surds": String.raw`
A **surd** is an irrational root, like $\sqrt2$, left exact rather than as a decimal.

### Rules
$$\sqrt{ab} = \sqrt a\sqrt b \qquad \sqrt{\frac ab} = \frac{\sqrt a}{\sqrt b} \qquad \sqrt a \times \sqrt a = a$$

**Simplify** by taking out the largest square factor: $\sqrt{12} = \sqrt{4 \times 3} = 2\sqrt3$, and $\sqrt{50} = 5\sqrt2$.

### Rationalising the denominator
- $\dfrac{1}{\sqrt a}$: multiply top and bottom by $\sqrt a$: $\dfrac{\sqrt a}{a}$.
- $\dfrac{1}{a + \sqrt b}$: multiply top and bottom by $a - \sqrt b$ (the **conjugate**), because $(a + \sqrt b)(a - \sqrt b) = a^2 - b$.

:::steps Worked example: rationalise $\dfrac{2}{3 - \sqrt5}$
+++
Multiply by $\dfrac{3 + \sqrt5}{3 + \sqrt5}$.
+++
Denominator: $(3 - \sqrt5)(3 + \sqrt5) = 9 - 5 = 4$.
+++
$\dfrac{2(3 + \sqrt5)}{4} = \dfrac{3 + \sqrt5}{2}$
:::

:::check {"kind":"number","value":2,"sf":1}
Simplify $(\sqrt3 + 1)(\sqrt3 - 1)$.
---
$3 - 1 = 2$: the difference of two squares.
:::
`,
    "9MA0/alg-polynomials": String.raw`
### Expanding
Multiply every term in one bracket by every term in the other. For three brackets, expand two first, then multiply by the third.
$$(x+2)(x-1)(x+3) = (x^2 + x - 2)(x+3) = x^3 + 4x^2 + x - 6$$

### Factorising
1. Take out any **common factor** first: $3x^2 - 12x = 3x(x - 4)$.
2. **Quadratics**: find two numbers that multiply to $ac$ and add to $b$.
3. **Difference of two squares**: $a^2 - b^2 = (a + b)(a - b)$, e.g. $4x^2 - 9 = (2x + 3)(2x - 3)$.

:::tip Always check
Expand your answer back out. It takes ten seconds and catches sign errors.
:::
`,
    "9MA0/alg-quadratics": String.raw`
Three ways to solve $ax^2 + bx + c = 0$:

1. **Factorise**, if it does: $x^2 - 5x + 6 = (x - 2)(x - 3) = 0$, so $x = 2$ or $3$.
2. **Complete the square**:
$$x^2 + bx + c = \left(x + \frac b2\right)^2 - \left(\frac b2\right)^2 + c$$
3. **The quadratic formula**:
$$x = \frac{-b \pm \sqrt{b^2 - 4ac}}{2a}$$

:::steps Worked example: solve $x^2 - 6x + 2 = 0$ by completing the square
+++
$(x - 3)^2 - 9 + 2 = 0$, so $(x - 3)^2 = 7$.
+++
$x - 3 = \pm\sqrt7$
+++
$x = 3 \pm \sqrt7$
:::

:::check {"kind":"set","values":[2, 3]}
Solve $x^2 - 5x + 6 = 0$. (Give both answers, separated by a comma.)
---
$(x - 2)(x - 3) = 0$, so $x = 2$ or $x = 3$.
:::

:::mistake When $a \ne 1$
To complete the square on $2x^2 + 8x + 3$, take the 2 out of the $x$ terms first: $2(x^2 + 4x) + 3 = 2(x + 2)^2 - 8 + 3 = 2(x + 2)^2 - 5$.
:::
`,
    "9MA0/alg-quad-graphs": String.raw`
For $y = ax^2 + bx + c$:
- $a > 0$: a ∪ shape (minimum). $a < 0$: a ∩ shape (maximum).
- **$y$-intercept**: $c$.
- **Roots**: solve $ax^2 + bx + c = 0$.
- **Turning point**: complete the square. $y = a(x - p)^2 + q$ has its turning point at $(p,\, q)$.

:::widget plot {"fn": "a*(x-p)^2 + q", "params": {"a": [-2, 2, 0.5, 1], "p": [-3, 3, 0.5, 1], "q": [-4, 4, 0.5, -2]}, "x": [-5, 5], "y": [-6, 6]}
Change $a$, $p$ and $q$. The turning point is always at $(p, q)$.
:::

:::check {"kind":"point","x":3,"y":-7}
Find the coordinates of the turning point of $y = x^2 - 6x + 2$. (Write it as $(x, y)$.)
---
$y = (x - 3)^2 - 7$, so the turning point is $(3, -7)$.
:::
`,
    "9MA0/alg-discriminant": String.raw`
The **discriminant** is $b^2 - 4ac$, the part under the square root in the formula. It tells you how many real roots there are without solving:

| $b^2 - 4ac$ | Roots | The graph |
|---|---|---|
| $> 0$ | two distinct real roots | crosses the $x$-axis twice |
| $= 0$ | one repeated root | touches the $x$-axis |
| $< 0$ | no real roots | doesn't reach the $x$-axis |

:::widget plot {"fn": "x^2 + b*x + 4", "params": {"b": [-6, 6, 0.5, 3]}, "x": [-6, 6], "y": [-4, 10]}
$b^2 - 4ac = b^2 - 16$. Make it zero ($b = \pm4$) and the curve just touches the axis.
:::

:::steps Worked example: equal roots
Find $k$ such that $x^2 + kx + 9 = 0$ has equal roots.
+++
Equal roots: $b^2 - 4ac = 0$, so $k^2 - 36 = 0$.
+++
$k = \pm 6$.
:::

:::check {"kind":"number","value":-31,"sf":2}
Calculate the discriminant of $2x^2 + 3x + 5$.
---
$3^2 - 4(2)(5) = 9 - 40 = -31$. Negative: no real roots.
:::
`,
    "9MA0/alg-simultaneous": String.raw`
With one linear and one quadratic equation: **rearrange the linear one** and **substitute** it into the quadratic.

:::steps Worked example
$y = x + 1$ and $y = x^2 - 1$.
+++
Substitute: $x^2 - 1 = x + 1$, so $x^2 - x - 2 = 0$.
+++
$(x - 2)(x + 1) = 0$, so $x = 2$ or $x = -1$.
+++
Back into the **linear** equation: $(2, 3)$ and $(-1, 0)$.
:::

:::widget plot {"fn": "x^2 - 1", "fns": ["x + 1"], "x": [-3, 4], "y": [-2, 6]}
The solutions are where the line meets the curve.
:::

:::tip Meeting, touching, missing
After substituting, the discriminant of the quadratic tells you: positive, the line meets the curve twice; zero, it's a **tangent**; negative, they don't meet.
:::
`,
    "9MA0/alg-inequalities": String.raw`
### Linear
Solve like an equation, but **flip the sign** if you multiply or divide by a negative: $-2x > 6$ gives $x < -3$.

### Quadratic
1. Find the **critical values** (solve the equation $= 0$).
2. **Sketch** the curve.
3. Read off where it's above the axis ($> 0$) or below ($< 0$).

:::steps Worked example: $x^2 - x - 6 < 0$
+++
$(x - 3)(x + 2) = 0$: critical values $-2$ and $3$.
+++
A ∪ curve, below the axis **between** the roots.
+++
$-2 < x < 3$, or in set notation $\{x : -2 < x < 3\}$.
:::

:::choose
Solve $x^2 - 2x - 8 > 0$.
[ ] $-2 < x < 4$
[x] $x < -2$ or $x > 4$
[ ] $x > 4$
[ ] $x < -4$ or $x > 2$
---
Roots $-2$ and $4$; a ∪ curve is above the axis **outside** the roots. In set notation: $\{x : x < -2\} \cup \{x : x > 4\}$.
:::

:::remember Set notation
"And" (both at once) is one interval, $\{x : a < x < b\}$, or $\cap$. "Or" is a union, $\cup$, of two sets.
:::
`,
    "9MA0/alg-curve-sketching": String.raw`
### Cubics and quartics
Factorise, then:
- the **roots** are where it crosses the $x$-axis; a **repeated root** touches the axis (a squared factor) instead of crossing;
- the **$y$-intercept**: put $x = 0$;
- the **shape** from the leading term: $+x^3$ goes from bottom left to top right, $-x^3$ the other way; $+x^4$ is up at both ends.

:::widget plot {"fn": "a*(x+2)*(x-1)*(x-3)", "params": {"a": [-1, 1, 2, 1]}, "x": [-4, 5], "y": [-15, 15]}
$y = (x + 2)(x - 1)(x - 3)$: roots at $-2$, 1 and 3, $y$-intercept 6. Flip $a$ to $-1$ to reflect it.
:::

### Reciprocal graphs
$y = \dfrac{k}{x}$ and $y = \dfrac{k}{x^2}$ have **asymptotes** on both axes (they get closer and closer but never touch).

:::widget plot {"fn": "k/x", "params": {"k": [-4, 4, 1, 2]}, "x": [-5, 5], "y": [-5, 5]}
$k > 0$: in the top right and bottom left. $k < 0$: top left and bottom right.
:::

:::exam Label everything
Where it meets the axes (with coordinates), asymptotes (as equations), and the right shape at each end.
:::
`,
    "9MA0/alg-proportion": String.raw`
| Statement | Equation | Graph |
|---|---|---|
| $y$ is directly proportional to $x$, $y \propto x$ | $y = kx$ | a straight line through the origin |
| $y \propto x^2$ | $y = kx^2$ | a parabola through the origin |
| $y$ is inversely proportional to $x$, $y \propto \dfrac1x$ | $y = \dfrac kx$ | a reciprocal curve |

Find $k$ from a pair of values, then use the equation.

:::check {"kind":"number","value":75,"sf":2}
$y$ is proportional to $x^2$, and $y = 12$ when $x = 2$. Find $y$ when $x = 5$.
---
$12 = k \times 4$, so $k = 3$; then $y = 3 \times 25 = 75$.
:::
`,
    "9MA0/alg-transformations": String.raw`
| Transformation | Effect on the graph of $y = f(x)$ |
|---|---|
| $y = f(x) + a$ | up by $a$ |
| $y = f(x + a)$ | **left** by $a$ |
| $y = af(x)$ | stretch **vertically**, scale factor $a$ |
| $y = f(ax)$ | stretch **horizontally**, scale factor $\dfrac1a$ |
| $y = -f(x)$ | reflect in the $x$-axis |
| $y = f(-x)$ | reflect in the $y$-axis |

:::widget plot {"fn": "a*sin(b*(x + c)) + d", "base": "sin(x)", "params": {"a": [-2, 2, 0.5, 1], "b": [0.5, 3, 0.5, 1], "c": [-3, 3, 0.5, 0], "d": [-2, 2, 0.5, 0]}, "x": [-6.3, 6.3], "y": [-3.5, 3.5]}
The faint curve is $y = \sin x$. Change one thing at a time and match it to the table.
:::

:::remember Inside the bracket does the opposite
Changes **inside** the bracket affect $x$, and do the opposite of what you'd expect: $f(x + 2)$ moves **left**, $f(2x)$ **squashes** by $\tfrac12$. Changes **outside** affect $y$ and do exactly what they say.
:::
`,
    "9MA0/coord-lines": String.raw`
$$\text{gradient } m = \frac{y_2 - y_1}{x_2 - x_1}$$

The equation of a line:
- through $(x_1, y_1)$ with gradient $m$: $\;y - y_1 = m(x - x_1)$
- with gradient $m$ and $y$-intercept $c$: $\;y = mx + c$
- in the form $ax + by + c = 0$, where $a$, $b$, $c$ are **integers**.

:::check {"kind":"number","value":3,"sf":1}
Find the gradient of the line through $(1, 2)$ and $(4, 11)$.
---
$\dfrac{11 - 2}{4 - 1} = \dfrac{9}{3} = 3$.
:::

:::steps Worked example: the line through $(2, -1)$ and $(6, 7)$
+++
$m = \dfrac{7 - (-1)}{6 - 2} = 2$.
+++
$y - (-1) = 2(x - 2)$, so $y = 2x - 5$.
+++
In the form $ax + by + c = 0$: $2x - y - 5 = 0$.
:::
`,
    "9MA0/coord-parallel": String.raw`
- **Parallel** lines have **equal gradients**.
- **Perpendicular** lines have gradients that multiply to $-1$: $m_1 m_2 = -1$, so $m_2 = -\dfrac{1}{m_1}$.

:::check {"kind":"number","value":-0.5,"sf":1}
What is the gradient of a line perpendicular to $y = 2x + 1$?
---
$-\dfrac{1}{2} = -0.5$
:::

### Modelling with straight lines
In a context, the **gradient** is a **rate** (e.g. cost per item, or speed) and the **intercept** is the starting value (a fixed charge). Say what they mean in the context, with units, and think about where the model would stop working.
`,
    "9MA0/coord-circle-equation": String.raw`
A circle with centre $(a, b)$ and radius $r$:
$$(x - a)^2 + (y - b)^2 = r^2$$

If it's given expanded, **complete the square** in $x$ and in $y$.

:::steps Worked example: $x^2 + y^2 - 6x + 4y - 12 = 0$
+++
$(x - 3)^2 - 9 + (y + 2)^2 - 4 - 12 = 0$
+++
$(x - 3)^2 + (y + 2)^2 = 25$
+++
Centre $(3, -2)$, radius $5$.
:::

:::widget plot {"fn": "b + sqrt(r^2 - (x - a)^2)", "fns": ["b - sqrt(r^2 - (x - a)^2)"], "params": {"a": [-3, 3, 1, 1], "b": [-3, 3, 1, 0], "r": [1, 4, 0.5, 3]}, "x": [-8, 8], "y": [-5, 5], "equal": true, "label": "(x − {a})² + (y − {b})² = {r}²"}
Move the centre and change the radius: $(x - a)^2 + (y - b)^2 = r^2$.
:::

:::check {"kind":"number","value":3,"sf":1}
Find the radius of $x^2 + y^2 - 4x - 10y + 20 = 0$.
---
$(x - 2)^2 + (y - 5)^2 = 4 + 25 - 20 = 9$, so $r = 3$.
:::

:::mistake Signs of the centre
$(x + 2)^2$ means the centre's $x$-coordinate is $-2$.
:::
`,
    "9MA0/coord-circle-properties": String.raw`
Three facts to use:

1. A **tangent** is **perpendicular to the radius** at the point where it touches.
2. The **perpendicular bisector of a chord** passes through the **centre**.
3. The **angle in a semicircle** is a right angle.

:::steps Worked example: a tangent to a circle
The tangent to $(x - 1)^2 + (y - 2)^2 = 25$ at the point $(4, 6)$.
+++
The radius goes from the centre $(1, 2)$ to $(4, 6)$: gradient $\dfrac{4}{3}$.
+++
The tangent is perpendicular: gradient $-\dfrac34$.
+++
$y - 6 = -\dfrac34(x - 4)$, so $3x + 4y - 36 = 0$.
:::

:::tip Does a line meet the circle?
Substitute the line into the circle's equation to get a quadratic. Its discriminant says: two intersections ($> 0$), a tangent ($= 0$), or none ($< 0$).
:::
`,
    "9MA0/alg-factor-theorem": String.raw`
:::key The factor theorem
If $f(a) = 0$, then $(x - a)$ is a **factor** of $f(x)$. (And the other way round.)
:::

### Fully factorising a cubic
1. Try small values ($\pm1$, $\pm2$, $\pm3$…) until $f(a) = 0$.
2. Divide by $(x - a)$, by long division or by comparing coefficients, to get a quadratic.
3. Factorise the quadratic.

:::steps Worked example: $f(x) = x^3 - 2x^2 - 5x + 6$
+++
$f(1) = 1 - 2 - 5 + 6 = 0$, so $(x - 1)$ is a factor.
+++
$x^3 - 2x^2 - 5x + 6 = (x - 1)(x^2 - x - 6)$
+++
$= (x - 1)(x - 3)(x + 2)$
:::

:::choose
Is $(x - 2)$ a factor of $x^3 - 3x^2 + 4$?
[x] Yes
[ ] No
---
$f(2) = 8 - 12 + 4 = 0$, so yes.
:::

:::tip Which values to try
The root $a$ must divide the constant term. For $+6$, try $\pm1, \pm2, \pm3, \pm6$.
:::
`,
    "9MA0/proof-deduction": String.raw`
### Proof by deduction
Start from known facts and use logical steps to reach the conclusion, for **every** case at once. Use algebra for general numbers: an even number is $2n$, an odd number $2n + 1$.

:::steps Worked example: the sum of two consecutive odd numbers is a multiple of 4
+++
Let the odd numbers be $2n + 1$ and $2n + 3$.
+++
Sum $= 4n + 4 = 4(n + 1)$.
+++
That's 4 times an integer, so a multiple of 4. ∎
:::

### Proof by exhaustion
Split into cases that cover **every** possibility, and prove each one. E.g. every square number is either a multiple of 3 or one more than a multiple of 3: try $n = 3k$, $3k + 1$, $3k + 2$.

### Disproof by counter-example
**One** example where the statement fails is enough to disprove it.

:::example Counter-example
"$n^2 + n + 41$ is prime for every positive integer $n$." It works for $n = 1$ to 39, but $n = 40$ gives $1681 = 41^2$. False.
:::

:::exam Finish with a statement
End a proof with a sentence that answers the question ("so it is a multiple of 4"), not just the algebra.
:::
`,
  },
};

export default notes;
