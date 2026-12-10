import type { NoteFile } from "../index";

const notes: NoteFile = {
  points: {
    "9MA0/units-si": String.raw`
| Quantity | SI unit |
|---|---|
| mass | kilogram, kg |
| length, displacement | metre, m |
| time | second, s |
| velocity | m s⁻¹ |
| acceleration | m s⁻² |
| force, weight | newton, N ($= \text{kg m s}^{-2}$) |

Convert to SI units **before** using a formula.

:::check {"kind":"number","value":20,"sf":2}
Convert 72 km h⁻¹ into m s⁻¹.
---
$72 \times 1000 \div 3600 = 20$ m s⁻¹. (Divide km h⁻¹ by 3.6.)
:::
`,
    "9MA0/kin-terms": String.raw`
| Scalar (size only) | Vector (size and direction) |
|---|---|
| distance | **displacement**: distance in a given direction from a point |
| speed | **velocity**: rate of change of displacement |
| | **acceleration**: rate of change of velocity |

$$\text{average speed} = \frac{\text{total distance}}{\text{total time}} \qquad \text{average velocity} = \frac{\text{displacement}}{\text{time}}$$

A runner who does one lap of a 400 m track in 80 s has average speed 5 m s⁻¹, but average velocity 0: she ends where she started.

:::remember Modelling assumptions
Treating an object as a **particle** ignores its size and rotation; **smooth** means no friction; **light** means no mass; **inextensible** strings don't stretch. Say how each assumption affects the answer.
:::
`,
    "9MA0/kin-graphs": String.raw`
| Graph | Gradient | Area under it |
|---|---|---|
| displacement–time | velocity | — |
| velocity–time | acceleration | displacement |

:::widget suvat {}
Set the initial velocity, the acceleration and the time. The gradient of the line is the acceleration; the shaded area is the displacement.
:::

:::tip Areas of trapeziums
Velocity–time graphs for constant acceleration are made of straight lines, so the area splits into rectangles, triangles and trapeziums. Area of a trapezium: $\tfrac12(a + b)h$.
:::

:::check {"kind":"number","value":150,"sf":2}
A car accelerates uniformly from 10 m s⁻¹ to 20 m s⁻¹ in 10 s. How far does it travel?
---
Area of the trapezium: $\tfrac12(10 + 20) \times 10 = 150$ m.
:::
`,
    "9MA0/kin-suvat": String.raw`
For **constant acceleration**, with $s$ displacement, $u$ initial velocity, $v$ final velocity, $a$ acceleration, $t$ time:

$$v = u + at \qquad s = ut + \tfrac12at^2 \qquad s = \left(\frac{u + v}{2}\right)t$$
$$v^2 = u^2 + 2as \qquad s = vt - \tfrac12at^2$$

**Method**: write down the five letters, fill in the three you know, circle the one you want, and pick the equation without the fifth.

:::steps Worked example: a ball thrown upwards at 14.7 m s⁻¹
Take up as positive, so $a = -9.8$ m s⁻².
+++
**Greatest height**: there $v = 0$. $v^2 = u^2 + 2as$: $0 = 14.7^2 - 19.6s$, so $s = 11.0$ m (3 s.f.).
+++
**Time to the top**: $v = u + at$: $0 = 14.7 - 9.8t$, so $t = 1.5$ s.
+++
**Back to the start**: $s = 0$: $0 = 14.7t - 4.9t^2 = t(14.7 - 4.9t)$, so $t = 3$ s.
:::

:::check {"kind":"number","value":25,"sf":2}
A car starts from rest and accelerates at 2 m s⁻² for 5 s. How far does it go?
---
$s = ut + \tfrac12at^2 = 0 + \tfrac12 \times 2 \times 25 = 25$ m.
:::

:::mistake Directions
Choose a positive direction and stick to it. With up positive, gravity is $a = -9.8$, and a point below the start has a negative $s$.
:::
`,
    "9MA0/samp-methods": String.raw`
- **Population**: everything you're interested in. A **census** measures all of it; a **sample** measures part.
- **Sampling unit**: one member that can be sampled. **Sampling frame**: a list of all the sampling units.

| Method | How | + | − |
|---|---|---|---|
| **Simple random** | every member has an equal chance (number them, use random numbers) | free of bias | needs a sampling frame; slow for large populations |
| **Systematic** | every $k$th member from an ordered list, starting at random | quick and simple | needs a sampling frame; biased if the list has a pattern |
| **Stratified** | random samples from each group (stratum) in proportion to its size | reflects the population's structure | needs the groups known, and a frame for each |
| **Quota** | an interviewer fills quotas for each group | quick, no frame needed | not random, so it can be biased |
| **Opportunity** | whoever is available | very easy and cheap | unlikely to be representative |

:::check {"kind":"number","value":15,"sf":2}
A school has 300 boys and 500 girls. How many boys should be in a stratified sample of 40?
---
$\dfrac{300}{800} \times 40 = 15$ boys (and 25 girls).
:::
`,
    "9MA0/samp-critique": String.raw`
When asked to choose or criticise a method, ask:
- Is there a **sampling frame**? If not, random, systematic and stratified methods aren't possible.
- Are there **groups** (age, gender, year) that should be represented? Then stratified or quota.
- Could the method be **biased**? (Opportunity samples outside a gym won't represent a town's exercise habits.)
- Is the sample **large enough**?

### The large data set
Edexcel's large data set is daily weather data from weather stations in the UK and abroad. Know what the variables measure and their units, and that some entries are missing ("n/a") or a trace ("tr"), which you'd need to deal with before calculating.

:::exam Criticising a sample
Name the specific problem in context ("only people at the station at 8 am were asked, so commuters are over-represented") and suggest a fix (a random sample from a full list).
:::
`,
    "9MA0/data-measures": String.raw`
### Location and spread
- **Mean** $\bar x = \dfrac{\sum x}{n}$, or from a frequency table $\dfrac{\sum fx}{\sum f}$.
- **Median** and **quartiles**: for grouped data use interpolation.
- **Interquartile range** $= Q_3 - Q_1$.
- **Variance** $= \dfrac{\sum x^2}{n} - \bar x^2$, and **standard deviation** $\sigma = \sqrt{\text{variance}}$.

:::widget stats {}
Type in a data set: see its mean, standard deviation, median and quartiles, and a box plot. Then try coding it.
:::

### Coding
If $y = \dfrac{x - a}{b}$, then
$$\bar y = \frac{\bar x - a}{b} \qquad \sigma_y = \frac{\sigma_x}{b}$$
Adding or subtracting changes the mean but **not** the spread; dividing changes both.

:::check {"kind":"number","value":2,"sf":1}
Find the standard deviation of 2, 4, 4, 4, 5, 5, 7, 9.
---
$\sum x = 40$, $n = 8$, $\bar x = 5$; $\sum x^2 = 232$; variance $= \dfrac{232}{8} - 25 = 4$; $\sigma = 2$.
:::
`,
    "9MA0/data-outliers": String.raw`
An **outlier** is a value far from the rest. A common rule (it will be given in the question):
$$\text{outlier if } \; x < Q_1 - 1.5 \times \text{IQR} \;\text{ or }\; x > Q_3 + 1.5 \times \text{IQR}$$

Another rule uses the mean: more than 2 (or 3) standard deviations from it.

**Cleaning data** means removing values that are errors (impossible values, typos) and dealing with missing ones. A genuine outlier shouldn't be removed just because it's unusual.

:::check {"kind":"number","value":45,"sf":2}
$Q_1 = 20$ and $Q_3 = 30$. Above what value is a data point an outlier?
---
$\text{IQR} = 10$, so $30 + 1.5 \times 10 = 45$.
:::
`,
    "9MA0/data-diagrams": String.raw`
### Histograms
For grouped continuous data. The **area** of each bar is proportional to the frequency, so the height is the **frequency density**:
$$\text{frequency density} = \frac{\text{frequency}}{\text{class width}}$$

:::check {"kind":"number","value":4,"sf":1}
A class 10 to 15 has frequency 20. What is its frequency density?
---
$20 \div 5 = 4$.
:::

### Other diagrams
- **Box plots**: min, $Q_1$, median, $Q_3$, max, with outliers as crosses. Good for comparing two data sets.
- **Cumulative frequency**: plot at the **upper** class boundary; read the median at $\tfrac n2$ and the quartiles at $\tfrac n4$ and $\tfrac{3n}4$.
- **Frequency polygons**: plot at class **midpoints** and join with straight lines.

:::exam Comparing two data sets
Compare a measure of **location** (median or mean) and a measure of **spread** (IQR or standard deviation), **in context**: "the median rainfall in Leeming was higher, and its rainfall was more variable."
:::
`,
    "9MA0/data-scatter": String.raw`
- The **explanatory** (independent) variable goes on the $x$-axis; the **response** (dependent) variable on the $y$-axis.
- **Correlation**: positive, negative or none; strong or weak.
- A **regression line** $y = a + bx$: $b$ is how much $y$ changes for each 1 increase in $x$; $a$ is the value of $y$ when $x = 0$ (if that makes sense).

:::widget correlation {}
A strong correlation, and what it does and doesn't tell you.
:::

:::mistake Two classic errors
- **Extrapolation**: using the line outside the range of the data. Unreliable.
- **Causation**: correlation doesn't mean that one variable causes the other.
:::
`,
  },
};

export default notes;
