import type { NoteFile } from "../index";

const notes: NoteFile = {
  points: {
    "9MA0/trig-rules": String.raw`
For any triangle with sides $a, b, c$ opposite angles $A, B, C$:

$$\text{Sine rule: } \frac{a}{\sin A} = \frac{b}{\sin B} = \frac{c}{\sin C}$$
$$\text{Cosine rule: } a^2 = b^2 + c^2 - 2bc\cos A$$
$$\text{Area} = \tfrac12 ab\sin C$$

| You know | Use |
|---|---|
| two angles and a side, or two sides and a non-included angle | sine rule |
| two sides and the angle **between** them, or all three sides | cosine rule |

:::check {"kind":"number","value":7.55,"sf":3}
In a triangle, $a = 7$, $b = 8$ and the angle between them is $C = 60°$. Find $c$.
---
$c^2 = 49 + 64 - 2(7)(8)\cos 60° = 113 - 56 = 57$, so $c = 7.55$.
:::

:::mistake The ambiguous case
Using the sine rule to find an **angle** can give two answers: $\theta$ and $180° - \theta$ (both have the same sine). Check whether the obtuse one also fits the triangle.
:::
`,
    "9MA0/trig-graphs": String.raw`
:::widget unit-circle {}
Move the angle round the circle. The point's height is $\sin\theta$ and its across distance $\cos\theta$; watch the graphs being traced.
:::

| | Period | Range | Notes |
|---|---|---|---|
| $y = \sin x$ | 360° | $-1$ to 1 | through the origin |
| $y = \cos x$ | 360° | $-1$ to 1 | starts at 1 |
| $y = \tan x$ | 180° | all values | asymptotes at 90°, 270°… |

### Exact values
| | 0° | 30° | 45° | 60° | 90° |
|---|---|---|---|---|---|
| $\sin$ | 0 | $\tfrac12$ | $\tfrac{\sqrt2}{2}$ | $\tfrac{\sqrt3}{2}$ | 1 |
| $\cos$ | 1 | $\tfrac{\sqrt3}{2}$ | $\tfrac{\sqrt2}{2}$ | $\tfrac12$ | 0 |
| $\tan$ | 0 | $\tfrac{1}{\sqrt3}$ | 1 | $\sqrt3$ | undefined |

:::tip Remembering them
Sin goes $\tfrac{\sqrt0}{2}, \tfrac{\sqrt1}{2}, \tfrac{\sqrt2}{2}, \tfrac{\sqrt3}{2}, \tfrac{\sqrt4}{2}$ from 0° to 90°. Cos is the same list backwards.
:::
`,
    "9MA0/trig-basic-identities": String.raw`
$$\tan\theta \equiv \frac{\sin\theta}{\cos\theta} \qquad \sin^2\theta + \cos^2\theta \equiv 1$$

Use them to rewrite an equation in **one** trig function, or to prove another identity.

:::steps Worked example: show that $\dfrac{1 - \cos^2\theta}{\cos\theta} \equiv \sin\theta\tan\theta$
+++
$1 - \cos^2\theta = \sin^2\theta$, so the left side is $\dfrac{\sin^2\theta}{\cos\theta}$.
+++
$= \sin\theta \times \dfrac{\sin\theta}{\cos\theta} = \sin\theta\tan\theta$ ∎
:::

:::tip Proving identities
Start from the more complicated side and work towards the other. Don't move terms across the $\equiv$ as if it were an equation.
:::
`,
    "9MA0/trig-equations": String.raw`
1. Find the **principal value** with your calculator ($\sin^{-1}$, $\cos^{-1}$, $\tan^{-1}$).
2. Find the **other** solutions in the range using the graph's symmetry (or CAST):
   - $\sin x$: the second solution is $180° - x$;
   - $\cos x$: the second is $360° - x$;
   - $\tan x$: add 180° each time.

:::widget unit-circle {"solve": true}
Set a value of $\sin\theta$: both angles in 0° to 360° with that sine are shown.
:::

:::check {"kind":"set","values":[120, 240]}
Solve $\cos x = -0.5$ for $0° \le x < 360°$. (Give both, separated by a comma.)
---
$\cos^{-1}(-0.5) = 120°$; the other is $360° - 120° = 240°$.
:::

### Harder forms
- $\sin 2x = 0.5$ for $0 \le x < 360°$: solve for $2x$ in $0 \le 2x < 720°$ (four solutions), then halve.
- Quadratics in $\sin x$ or $\cos x$: factorise, e.g. $2\sin^2 x - \sin x - 1 = 0$ gives $(2\sin x + 1)(\sin x - 1) = 0$.
- Mixed $\sin$ and $\cos$: use $\sin^2 x = 1 - \cos^2 x$ to make it all one function.

:::mistake Dividing by cos x
Dividing both sides by $\cos x$ can lose solutions where $\cos x = 0$. Factorise instead.
:::
`,
    "9MA0/vec-2d": String.raw`
A **vector** has size (magnitude) and direction. Write it as $\begin{pmatrix} 3 \\ 4 \end{pmatrix}$ or $3\mathbf{i} + 4\mathbf{j}$.

- **Magnitude**: $|x\mathbf{i} + y\mathbf{j}| = \sqrt{x^2 + y^2}$
- **Direction**: the angle with the positive $x$-axis, $\tan^{-1}\left(\dfrac{y}{x}\right)$ (sketch it to get the right quadrant)
- **Unit vector**: the vector divided by its magnitude.

:::widget vectors {}
Drag the two vectors. See their sum, magnitude and direction.
:::

:::check {"kind":"number","value":5,"sf":1}
Find $|3\mathbf{i} + 4\mathbf{j}|$.
---
$\sqrt{9 + 16} = 5$.
:::
`,
    "9MA0/vec-arithmetic": String.raw`
- Add or subtract components: $(2\mathbf{i} + 3\mathbf{j}) + (\mathbf{i} - 5\mathbf{j}) = 3\mathbf{i} - 2\mathbf{j}$.
- Multiply by a scalar: $3(2\mathbf{i} - \mathbf{j}) = 6\mathbf{i} - 3\mathbf{j}$.
- **Parallel** vectors are scalar multiples of each other.
- A **position vector** $\overrightarrow{OA} = \mathbf{a}$ gives a point's position from the origin.
- $\overrightarrow{AB} = \mathbf{b} - \mathbf{a}$: "end minus start".

:::steps Worked example
$A$ is $(1, 2)$ and $B$ is $(4, 6)$. Find $\overrightarrow{AB}$ and the distance $AB$.
+++
$\overrightarrow{AB} = \mathbf{b} - \mathbf{a} = (4 - 1)\mathbf{i} + (6 - 2)\mathbf{j} = 3\mathbf{i} + 4\mathbf{j}$
+++
$AB = |\overrightarrow{AB}| = 5$
:::
`,
    "9MA0/vec-problems": String.raw`
Vectors solve geometry problems: write each route as a combination of known vectors, and compare.

:::tip Showing points are collinear
Show $\overrightarrow{AB}$ is a multiple of $\overrightarrow{BC}$ (so they're parallel), and say they share the point $B$. Both parts are needed.
:::

In mechanics, velocity and force are vectors: speed is the magnitude of velocity, and a resultant force is the sum of the force vectors.
`,
    "9MA0/exp-graphs": String.raw`
$y = a^x$ (with $a > 0$):
- always passes through $(0, 1)$;
- always positive: the $x$-axis is an asymptote;
- $a > 1$: growth; $0 < a < 1$: decay.

:::widget plot {"fn": "a^x", "params": {"a": [0.2, 4, 0.1, 2]}, "x": [-4, 4], "y": [-1, 8]}
Change $a$. Every curve passes through $(0, 1)$.
:::
`,
    "9MA0/exp-gradient": String.raw`
The special number $e \approx 2.718$ is the base whose graph $y = e^x$ has a **gradient equal to its own value** at every point.

$$\frac{d}{dx}\left(e^{kx}\right) = ke^{kx}$$

:::widget plot {"fn": "e^(k*x)", "params": {"k": [-1.5, 1.5, 0.1, 1]}, "x": [-3, 3], "y": [-1, 8], "tangent": true, "at": 1}
With $k = 1$ the gradient at any point equals the $y$ value there.
:::

:::check {"kind":"expression","value":"6e^(3x)"}
Differentiate $y = 2e^{3x}$.
---
$2 \times 3e^{3x} = 6e^{3x}$.
:::
`,
    "9MA0/exp-models": String.raw`
Exponential models describe growth or decay where the rate of change is **proportional to the amount**:
$$N = N_0 e^{kt}$$
$k > 0$ growth (populations, money), $k < 0$ decay (radioactivity, cooling, medicine in the blood).

- $N_0$ is the value when $t = 0$.
- The rate of change is $\dfrac{dN}{dt} = kN$.

:::steps Worked example
A population is modelled by $P = 200e^{0.1t}$, $t$ in years.
+++
Initial population: $P = 200e^0 = 200$.
+++
After 5 years: $200e^{0.5} = 330$ (to 3 s.f.).
+++
When it reaches 1000: $e^{0.1t} = 5$, so $0.1t = \ln 5$ and $t = 16.1$ years.
:::

:::exam Criticise the model
An exponential model grows forever; real populations are limited by food and space. Say so when asked for a limitation.
:::
`,
    "9MA0/exp-logs": String.raw`
A **logarithm** answers "what power?":
$$\log_a b = c \iff a^c = b$$

$\log_2 8 = 3$ because $2^3 = 8$. The **natural logarithm** $\ln x = \log_e x$ is the inverse of $e^x$: $\ln(e^x) = x$ and $e^{\ln x} = x$.

:::check {"kind":"number","value":5,"sf":1}
Evaluate $\log_2 32$.
---
$2^5 = 32$, so 5.
:::
`,
    "9MA0/exp-log-laws": String.raw`
$$\log_a(xy) = \log_a x + \log_a y \qquad \log_a\left(\frac xy\right) = \log_a x - \log_a y \qquad \log_a(x^k) = k\log_a x$$

Also $\log_a a = 1$ and $\log_a 1 = 0$.

:::steps Worked example: write $2\log 3 + \log 4 - \log 6$ as one log
+++
$2\log 3 = \log 9$
+++
$\log 9 + \log 4 - \log 6 = \log\dfrac{9 \times 4}{6} = \log 6$
:::

:::mistake Laws that don't exist
$\log(x + y)$ is **not** $\log x + \log y$, and $\dfrac{\log x}{\log y}$ is **not** $\log x - \log y$.
:::
`,
    "9MA0/exp-solving": String.raw`
To solve $a^x = b$, take logs of both sides: $x\log a = \log b$, so
$$x = \frac{\log b}{\log a}$$

For $e^{kx} = b$, use $\ln$: $kx = \ln b$.

:::check {"kind":"number","value":2.73,"sf":3}
Solve $3^x = 20$, to 3 significant figures.
---
$x = \dfrac{\ln 20}{\ln 3} = 2.73$.
:::

:::tip Hidden quadratics
$2^{2x} - 6 \times 2^x + 8 = 0$: let $y = 2^x$, so $y^2 - 6y + 8 = 0$, $y = 2$ or 4, so $x = 1$ or 2.
:::
`,
    "9MA0/exp-log-graphs": String.raw`
Taking logs turns some curves into **straight lines**, so you can find their constants from data:

| Model | Take logs | Plot | Gradient | Intercept |
|---|---|---|---|---|
| $y = ax^n$ | $\log y = n\log x + \log a$ | $\log y$ against $\log x$ | $n$ | $\log a$ |
| $y = ab^x$ | $\log y = x\log b + \log a$ | $\log y$ against $x$ | $\log b$ | $\log a$ |

:::steps Worked example
A plot of $\log y$ against $x$ is a straight line with gradient 0.3 and intercept 0.7. Find $a$ and $b$ in $y = ab^x$.
+++
$\log a = 0.7$, so $a = 10^{0.7} = 5.01$.
+++
$\log b = 0.3$, so $b = 10^{0.3} = 2.00$.
:::
`,
    "9MA0/prob-events": String.raw`
- **Mutually exclusive** events can't both happen: $P(A \text{ or } B) = P(A) + P(B)$.
- **Independent** events don't affect each other: $P(A \text{ and } B) = P(A) \times P(B)$.
- In general: $P(A \cup B) = P(A) + P(B) - P(A \cap B)$.

Use **Venn diagrams** for overlapping events and **tree diagrams** for one event after another (multiply along branches, add the branches you want).

:::check {"kind":"number","value":0.15,"sf":2}
$A$ and $B$ are independent, $P(A) = 0.3$ and $P(B) = 0.5$. Find $P(A \cap B)$.
---
$0.3 \times 0.5 = 0.15$.
:::

:::tip Testing independence
Check whether $P(A) \times P(B) = P(A \cap B)$. If it does, they're independent.
:::
`,
    "9MA0/dist-discrete": String.raw`
A **discrete random variable** takes separate values, each with a probability. In a **probability distribution** the probabilities **add up to 1**.

| $x$ | 1 | 2 | 3 |
|---|---|---|---|
| $P(X = x)$ | 0.2 | $k$ | 0.5 |

So $0.2 + k + 0.5 = 1$, and $k = 0.3$.

A **discrete uniform** distribution gives every value the same probability (like a fair die).
`,
    "9MA0/dist-binomial": String.raw`
$X \sim B(n, p)$ counts the successes in $n$ trials when:
1. there's a **fixed number** of trials, $n$;
2. each trial has **two outcomes** (success or failure);
3. the trials are **independent**;
4. the probability of success, $p$, is **the same** each time.

$$P(X = r) = \binom{n}{r}p^r(1 - p)^{n - r}$$

:::widget binomial {}
Change $n$ and $p$ and see the distribution's shape.
:::

:::check {"kind":"number","value":0.233,"sf":3}
$X \sim B(10, 0.3)$. Find $P(X = 2)$.
---
$\binom{10}{2}(0.3)^2(0.7)^8 = 45 \times 0.09 \times 0.05765 = 0.233$.
:::

:::tip Cumulative probabilities
Calculators give $P(X \le r)$. For $P(X \ge r)$ use $1 - P(X \le r - 1)$; for $P(X < r)$ use $P(X \le r - 1)$.
:::
`,
    "9MA0/hyp-language": String.raw`
| Term | Meaning |
|---|---|
| **Null hypothesis**, $H_0$ | the assumption being tested, e.g. $p = 0.5$ |
| **Alternative hypothesis**, $H_1$ | what you suspect instead: $p > 0.5$ or $p < 0.5$ (one-tailed), or $p \ne 0.5$ (two-tailed) |
| **Significance level** | the probability threshold for rejecting $H_0$ (e.g. 5%) |
| **Test statistic** | the value you observe, e.g. the number of heads |
| **Critical region** | the values of the test statistic that would make you reject $H_0$ |
| **Critical value** | the first value in the critical region |
| **Actual significance level** | the true probability of landing in the critical region if $H_0$ is true |
| **p-value** | the probability of a result at least this extreme if $H_0$ is true |

:::exam The conclusion
Two parts: the statistical decision ("reject $H_0$" or "insufficient evidence to reject $H_0$"), and what that means **in context** ("there is evidence the coin is biased towards heads"). Never say $H_0$ is proved true.
:::
`,
    "9MA0/hyp-binomial": String.raw`
:::steps Worked example: is the coin biased towards heads?
A coin lands heads 15 times in 20 throws. Test at the 5% level.
+++
$H_0: p = 0.5$, $H_1: p > 0.5$. Under $H_0$, $X \sim B(20, 0.5)$.
+++
$P(X \ge 15) = 1 - P(X \le 14) = 0.0207$.
+++
$0.0207 < 0.05$, so the result is in the critical region: **reject $H_0$**.
+++
There is evidence, at the 5% level, that the coin is biased towards heads.
:::

:::widget binomial {"test": true}
Find the critical region: the tail whose total probability stays under the significance level.
:::

:::check {"kind":"number","value":0.0207,"sf":3}
$X \sim B(20, 0.5)$. Find $P(X \ge 15)$.
---
$1 - P(X \le 14) = 1 - 0.9793 = 0.0207$.
:::

:::tip Two-tailed tests
Halve the significance level for each tail: at 5%, look for 2.5% in each.
:::
`,
    "9MA0/force-first-law": String.raw`
:::key Newton's first law
An object stays **at rest** or moves with **constant velocity** unless a **resultant force** acts on it.
:::

So if a particle is in **equilibrium** (at rest or constant velocity), the forces on it **balance**: resolve in two perpendicular directions and each total is zero.

| Force | Notes |
|---|---|
| **Weight** $W = mg$ | acts downwards; $g = 9.8$ m s⁻² |
| **Normal reaction** $R$ | perpendicular to the surface |
| **Tension** $T$ | along a string, pulling away from the object |
| **Thrust** | along a rod, pushing |
| **Friction** | along the surface, opposing motion |

:::tip Draw the force diagram first
Every force, with an arrow and a label, before writing any equations.
:::
`,
    "9MA0/force-second-law": String.raw`
:::key Newton's second law
$$F = ma$$
The **resultant force** equals mass times acceleration, in the direction of the acceleration.
:::

In vector form, $\mathbf{F} = m\mathbf{a}$: e.g. a 2 kg particle acted on by $(6\mathbf{i} - 4\mathbf{j})$ N accelerates at $(3\mathbf{i} - 2\mathbf{j})$ m s⁻².

:::check {"kind":"number","value":4,"sf":1}
A 5 kg box has a resultant force of 20 N on it. Find its acceleration, in m s⁻².
---
$a = F \div m = 20 \div 5 = 4$ m s⁻².
:::

:::steps Worked example: a lift
A 70 kg man stands in a lift accelerating upwards at 1.2 m s⁻². Find the reaction from the floor.
+++
Resultant upwards: $R - 70g = 70 \times 1.2$
+++
$R = 70(9.8 + 1.2) = 770$ N.
:::
`,
    "9MA0/force-connected": String.raw`
For particles joined by a **light, inextensible** string (over a **smooth** pulley):
- the **tension** is the same all along the string;
- both particles have the **same size** of acceleration.

Write $F = ma$ for **each particle** separately, then solve together.

:::steps Worked example: two masses over a pulley
3 kg and 5 kg hang either side of a smooth pulley. Find the acceleration and the tension.
+++
5 kg (moves down): $5g - T = 5a$. 3 kg (moves up): $T - 3g = 3a$.
+++
Add: $2g = 8a$, so $a = \dfrac{2 \times 9.8}{8} = 2.45$ m s⁻².
+++
$T = 3(g + a) = 3 \times 12.25 = 36.75 = 36.8$ N.
:::

:::check {"kind":"number","value":2.45,"sf":3}
Find the acceleration of the system above, in m s⁻².
---
$a = \dfrac{(5 - 3)g}{5 + 3} = 2.45$ m s⁻².
:::
`,
    "9MA0/kin-calculus": String.raw`
When acceleration **isn't constant**, suvat doesn't apply. Use calculus:

$$v = \frac{ds}{dt} \qquad a = \frac{dv}{dt} = \frac{d^2s}{dt^2} \qquad s = \int v\,dt \qquad v = \int a\,dt$$

Use the starting conditions (e.g. starts from rest at the origin) to find the constant of integration.

:::steps Worked example
$s = t^3 - 6t^2$. When is the particle at rest, and what is its acceleration then?
+++
$v = \dfrac{ds}{dt} = 3t^2 - 12t = 3t(t - 4)$, so it's at rest at $t = 0$ and $t = 4$.
+++
$a = \dfrac{dv}{dt} = 6t - 12$; at $t = 4$, $a = 12$ m s⁻².
:::

:::check {"kind":"number","value":-6,"sf":1}
For $v = 3t^2 - 12t$, find the acceleration at $t = 1$.
---
$a = 6t - 12 = -6$ m s⁻².
:::
`,
  },
};

export default notes;
