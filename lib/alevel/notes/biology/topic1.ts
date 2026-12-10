import type { NoteFile } from "../index";

const notes: NoteFile = {
  points: {
    "9BN0/1.1": String.raw`
Every cell needs oxygen and glucose in, and carbon dioxide and waste out. In a single-celled organism, **diffusion** across its surface is enough. In a large animal it isn't:

- its **surface area to volume ratio** is small, so the surface can't supply all the volume inside;
- the **diffusion distance** to the middle is long, and diffusion is very slow over long distances (the time taken goes up with the _square_ of the distance).

So large animals have **mass transport**: a **heart** pumps **blood** through **vessels**, carrying substances quickly over long distances, in bulk. Diffusion then only has to work over the last tiny distance, from a capillary to a cell.

:::widget sa-volume {}
Make the cube bigger. Watch the surface area to volume ratio fall, and the distance to the middle grow.
:::

### Single and double circulation
Mammals have a **double circulation**: blood goes through the heart **twice** for each trip round the body. The right side pumps blood to the **lungs** (pulmonary circulation), the left side pumps it to the **body** (systemic circulation).

:::tip Why double is better
Blood loses pressure going through the lung capillaries. Returning to the heart lets it be pumped again, at **high pressure**, to the body. The lungs get **lower pressure**, which protects their delicate capillaries and gives time for gas exchange.
:::

:::choose
Why does a large multicellular animal need a heart and circulation, when a single-celled organism doesn't?
[ ] Its cells need more oxygen per cell
[x] Its small surface area to volume ratio and long diffusion distances make diffusion too slow
[ ] Diffusion can't happen across many cell membranes
[ ] Its cells are too large for diffusion
---
The issue is scale: less surface per unit volume, and further to go. Mass transport carries substances in bulk over the long distances.
:::
`,
    "9BN0/1.2": String.raw`
Blood plasma is mostly water, and water carries almost everything in the blood **dissolved** in it.

### Water is a dipole
Oxygen pulls the shared electrons towards itself, so the oxygen end is slightly negative ($\delta-$) and the hydrogens slightly positive ($\delta+$). The molecule has an uneven charge: it's **polar**, a **dipole**. Neighbouring water molecules are attracted to each other by **hydrogen bonds**.

### Why that makes it a good solvent
Charged and polar substances dissolve because water molecules **cluster around them**:
- the $\delta-$ oxygens face **positive ions** (like $\ce{Na+}$),
- the $\delta+$ hydrogens face **negative ions** (like $\ce{Cl-}$).

The surrounded ions or molecules separate and spread out: they're dissolved. So glucose, amino acids, ions, urea, and hormones are all carried in solution in the plasma.

:::remember What doesn't dissolve
Non-polar molecules like lipids and cholesterol don't dissolve in water. They're carried in the blood wrapped up as **lipoproteins** (see 1.15).
:::

:::exam "Explain why water is a good transport medium"
Two ideas: water is **polar (a dipole)**, so **ions and polar molecules dissolve** in it; and dissolved substances can then be carried around the body in the plasma.
:::
`,
    "9BN0/1.3": String.raw`
| | Arteries | Veins | Capillaries |
|---|---|---|---|
| Carry blood | away from the heart, at high pressure | back to the heart, at low pressure | between arterioles and venules, through tissues |
| Wall | thick: lots of elastic fibres and smooth muscle, plus collagen | thin: little elastic tissue or muscle | one cell thick (endothelium only) |
| Lumen | narrow | wide | very narrow, about one red blood cell across |
| Valves | no (except leaving the heart) | yes | no |

### How each structure fits its job
**Arteries**
- **Elastic fibres** stretch as the heart pumps blood in, then **recoil**, keeping the pressure up and smoothing the flow between beats.
- **Smooth muscle** contracts or relaxes to change the lumen, controlling where blood goes.
- **Collagen** gives strength, so the wall doesn't burst under high pressure.
- A **folded endothelium** lets the lumen expand.

**Veins**
- A **wide lumen** gives little resistance to the slow, low-pressure flow.
- **Valves** stop blood flowing backwards.
- Contracting **skeletal muscles** squeeze the veins, pushing blood back towards the heart.

**Capillaries**
- **One cell thick**: a short diffusion distance.
- **Narrow**: red blood cells pass in single file, slowly, close to the wall.
- **Many and branched**: a huge surface area, and no cell is far from one.

:::mistake "Arteries carry oxygenated blood"
Not always: the pulmonary artery carries **deoxygenated** blood to the lungs. Arteries are defined by direction (**away** from the heart), not by oxygen.
:::

:::choose
Which feature of an artery wall allows it to stretch and recoil, smoothing blood flow?
[ ] Smooth muscle
[x] Elastic fibres
[ ] Collagen
[ ] Valves
---
Elastic fibres stretch when blood surges in, then recoil to push it on. Smooth muscle controls the lumen; collagen gives strength.
:::
`,
    "9BN0/1.4": String.raw`
### The route through the heart
**Right side** (deoxygenated): vena cava → right atrium → tricuspid valve → right ventricle → semilunar valve → **pulmonary artery** → lungs.

**Left side** (oxygenated): **pulmonary vein** → left atrium → bicuspid (mitral) valve → left ventricle → semilunar valve → **aorta** → body.

- The **atrioventricular valves** (tricuspid and bicuspid) stop blood going back into the atria. Tendons (chordae tendineae) stop them turning inside out.
- The **semilunar valves** stop blood going back into the ventricles from the arteries.
- The **left ventricle has a thicker muscular wall** than the right: it pumps blood all round the body, so it must make a higher pressure.
- The **septum** keeps oxygenated and deoxygenated blood apart.
- **Coronary arteries** supply the heart muscle itself.

### The cardiac cycle
:::widget heart-cycle {}
Scrub through one heartbeat. Watch the pressures, and see which valves are open: a valve opens or closes when the pressure on one side passes the other.
:::

1. **Atrial systole**: the atria contract. Atrial pressure is higher than ventricular, so the AV valves are open and blood is pushed into the ventricles.
2. **Ventricular systole**: the ventricles contract (from the bottom up). Ventricular pressure rises above atrial, so the **AV valves close**. When it rises above the pressure in the aorta and pulmonary artery, the **semilunar valves open** and blood is forced out.
3. **Cardiac diastole**: everything relaxes. Ventricular pressure falls below the arteries, so the **semilunar valves close**. Blood flows into the atria from the veins, and into the ventricles as the AV valves open.

:::tip Valves follow pressure
A valve doesn't decide anything: it opens when the pressure behind it is higher than in front, and shuts when it's the other way round. Read every graph question with that one rule.
:::

### Investigating it practically: a heart dissection
Look at the outside (coronary arteries, which side is which), then cut to see the chambers, valves and tendons. Compare the thickness of the left and right ventricle walls, and trace the vessels. Work safely with a sharp scalpel, cutting away from yourself, and wash your hands.

:::choose
During ventricular systole, what happens to the valves?
[ ] The AV valves open and the semilunar valves close
[x] The AV valves close and the semilunar valves open
[ ] Both sets of valves open
[ ] Both sets of valves close for the whole of systole
---
As the ventricles contract, their pressure first passes the atria's (AV valves close), then the arteries' (semilunar valves open).
:::
`,
    "9BN0/1.5": String.raw`
Atherosclerosis is the build-up of fatty plaques in **artery** walls, narrowing and hardening them.

:::steps The sequence of events
It always happens in this order, and each step causes the next.
+++
**1. Endothelial dysfunction.** The endothelium (inner lining) of an artery is damaged, e.g. by **high blood pressure**, chemicals in **cigarette smoke**, or high levels of LDL.
+++
**2. Inflammatory response.** White blood cells (macrophages) move into the artery wall at the damaged site. They take up **cholesterol** from LDLs in the blood.
+++
**3. Plaque formation.** A fatty deposit (an **atheroma**) builds up: cholesterol, white blood cells, fibres, and calcium salts that harden it. The artery wall becomes thicker and less elastic, and the lumen narrower.
+++
**4. Raised blood pressure.** A narrower lumen means higher blood pressure, which damages more endothelium, so more plaques form. A **positive feedback** loop.
:::

:::remember Why arteries, not veins
The blood in arteries is at **high pressure**, which is what damages the endothelium in the first place.
:::

If a plaque ruptures, it exposes the wall underneath, which triggers a blood clot (1.6). That clot can block the artery: in a coronary artery that's a **heart attack**; in the brain, a **stroke**.
`,
    "9BN0/1.6": String.raw`
When a blood vessel is damaged, a clot plugs it. It's a cascade: each step makes the enzyme for the next.

:::steps The clotting cascade
+++
**Damage.** Platelets stick to the exposed collagen in the damaged wall, and the platelets and damaged tissue release **thromboplastin**.
+++
**Thromboplastin** (an enzyme), with **calcium ions** and **vitamin K**, catalyses the conversion of **prothrombin** (a soluble plasma protein) into **thrombin** (an enzyme).
+++
**Thrombin** catalyses the conversion of **fibrinogen** (soluble) into **fibrin** (insoluble fibres).
+++
**Fibrin** forms a mesh that traps red blood cells and platelets: a **clot**.
:::

:::remember Two pairs to remember
**Pro**thrombin → thrombin. Fibrin**ogen** → fibrin. The "-ogen" and "pro-" forms are the inactive, soluble versions.
:::

### Clotting and CVD
Normally clotting saves your life. In cardiovascular disease, a plaque **ruptures** and the clotting cascade starts **inside** an artery. The clot (a **thrombus**) can block the artery there, or break off (an **embolus**) and block a smaller artery further on.
- in a coronary artery: heart muscle is starved of oxygen: **myocardial infarction** (heart attack);
- in an artery to the brain: **stroke**.

:::choose
What does thrombin do?
[ ] Converts prothrombin into thromboplastin
[x] Converts fibrinogen into fibrin
[ ] Converts fibrin into fibrinogen
[ ] Makes platelets stick to collagen
---
Thrombin is the enzyme that turns soluble fibrinogen into insoluble fibrin, which forms the mesh of the clot.
:::
`,
    "9BN0/1.7": String.raw`
A **risk factor** is something that makes a disease more likely. For CVD:

| Risk factor | How it raises the risk |
|---|---|
| **Genetics** | some inherited alleles raise blood pressure or blood cholesterol (e.g. familial hypercholesterolaemia) |
| **Diet** | lots of saturated fat raises LDL cholesterol; lots of salt raises blood pressure |
| **Age** | arteries become less elastic and plaques build up over time |
| **Gender** | men are at higher risk; oestrogen gives women some protection until the menopause |
| **High blood pressure** | damages the endothelium, starting atherosclerosis |
| **Smoking** | chemicals damage the endothelium; nicotine raises blood pressure and makes platelets stickier; carbon monoxide reduces oxygen carried |
| **Inactivity** | linked to higher blood pressure, obesity, and lower HDL |

:::tip Link it to the mechanism
For full marks, don't just name the factor: say which step of atherosclerosis or clotting it pushes along. "Smoking: chemicals in smoke damage the endothelium, triggering atherosclerosis."
:::

Some risk factors can be changed (diet, smoking, activity, blood pressure); others can't (genetics, age, gender).
`,
    "9BN0/1.8": String.raw`
### Rates
- **Mortality** rate: deaths from a disease, usually per 100 000 people per year.
- **Illness** (morbidity) rate: how many people have the disease.
Rates per 100 000 let you compare groups of different sizes.

### Correlation is not causation
- **Correlation**: two variables change together (e.g. more salt eaten, higher blood pressure).
- **Causation**: a change in one actually **causes** the change in the other.

A correlation might be because of a third factor (a **confounding variable**), or chance. To claim causation you need a plausible **mechanism** and evidence from **controlled** studies.

:::widget correlation {}
Look at the data, then decide: does it show causation?
:::

### Conflicting evidence
Different studies can disagree: different sample sizes, groups of people, methods, how long they ran, or who funded them. Weigh up the evidence; don't just pick the result you like.

:::check {"kind":"number","value":3,"sf":1}
In a study, the death rate from CHD was 30 per 100 000 per year in smokers and 10 per 100 000 in non-smokers. How many times greater is the risk for smokers?
---
$30 \div 10 = 3$: smokers had **three times** the risk (a relative risk of 3).
:::
`,
    "9BN0/1.9": String.raw`
Good studies give **valid** and **reliable** data.

- **Valid**: it measures what it says it does, with other variables **controlled** (or matched) so only the factor being studied differs.
- **Reliable**: you'd get similar results if you repeated it; large samples and repeats make it reliable.

### What makes a good health study
- **Large sample size**: reduces the effect of chance and of unusual individuals.
- **Representative sample**: the right mix of ages, sexes, ethnic groups, so the results apply to the population.
- **Random selection**, to avoid bias.
- **Matched controls**: a comparison group as similar as possible, apart from the risk factor.
- **Long enough** to see the disease develop.
- Data that's measured objectively, and the study **peer reviewed**.

| Study type | What it does |
|---|---|
| Cohort | follows a large group over time and records who develops the disease |
| Case-control | compares people with the disease to matched people without it, looking back at risk factors |

:::exam Evaluating a study: a checklist
Sample size; how the sample was chosen; whether controls were matched; how long; how data was collected (self-reported diets are unreliable); whether it was repeated or agrees with other studies; who funded it.
:::
`,
    "9BN0/1.10": String.raw`
**Actual risk** is measured from data: the probability of harm in a population. **Perceived risk** is what people _think_ it is, and the two are often very different.

**Overestimated**: risks that are rare but dramatic, unfamiliar, out of our control, or in the news (plane crashes, shark attacks).

**Underestimated**: risks that are familiar, chosen by us, or whose harm comes years later (a poor diet, smoking, inactivity, obesity). People think "it won't happen to me", and the effects of what they eat today are invisible for decades.

:::remember The pattern
Dramatic, sudden, uncontrollable: overestimated. Everyday, gradual, our own choice: underestimated. Heart disease from lifestyle sits firmly in the second group.
:::
`,
    "9BN0/1.11": String.raw`
### The energy budget
$$\text{energy in (food)} \;\;\text{vs}\;\; \text{energy out (metabolism + activity)}$$

- **In balance**: body mass stays the same.
- **More in than out**: the extra energy is stored as **fat**: **weight gain**, and over time **obesity**.
- **More out than in**: fat stores are used for energy: **weight loss**.

Energy out is the **basal metabolic rate** (BMR: energy to stay alive at rest) plus energy for **activity**.

:::check {"kind":"number","value":10500,"sf":3}
A man needs 10 500 kJ a day but eats 12 000 kJ a day. What is his energy surplus over a week, in kJ?
---
$12\,000 - 10\,500 = 1500$ kJ a day, so $1500 \times 7 = 10\,500$ kJ a week, which he'll store, mostly as fat.
:::

### Why it matters for CVD
Obesity is linked to raised blood pressure, high LDL cholesterol and type 2 diabetes, all of which increase the risk of CVD.

:::tip Reading diet data
When you're given food labels or tables, total up the energy, compare it with the person's needs, and say what the difference means over time.
:::
`,
    "9BN0/1.12": String.raw`
| | Monosaccharides | Disaccharides | Polysaccharides |
|---|---|---|---|
| What | one sugar unit | two sugar units joined | many sugar units joined |
| Examples | glucose, fructose, galactose | maltose, sucrose, lactose | starch, glycogen |
| Properties | soluble, sweet | soluble, sweet | insoluble, not sweet |

**Glucose** ($\ce{C6H12O6}$) is a hexose (6-carbon) sugar, and the main respiratory substrate. In this topic you need **α-glucose**: in the ring, the OH on carbon 1 points **down**.

### Storage polysaccharides
| | Amylose (starch) | Amylopectin (starch) | Glycogen |
|---|---|---|---|
| Found in | plants | plants | animals (liver, muscle) |
| Bonds | 1,4 glycosidic | 1,4 and 1,6 | 1,4 and 1,6 |
| Shape | unbranched, coils into a helix | branched | very branched |

### Structure fits function
- **Compact** (amylose's coil, glycogen's branches): lots of glucose stored in a small space.
- **Insoluble**: doesn't affect water potential, so water isn't drawn into the cell by osmosis; and it can't diffuse out of the cell.
- **Branched** (amylopectin, glycogen): lots of **ends**, where enzymes can hydrolyse glucose off quickly. Glycogen is the most branched, suiting animals' higher, faster energy needs.
- **Large**: can't leave the cell.

:::exam Why is glycogen a good store?
Insoluble (no osmotic effect); compact; highly branched so glucose can be released rapidly from many ends; large, so doesn't leave the cell.
:::
`,
    "9BN0/1.13": String.raw`
Monosaccharides join by **condensation** reactions: a molecule of **water is removed**, and a **glycosidic bond** forms. **Hydrolysis** is the reverse: **water is added** to break the bond.

:::widget condensation {"type": "glycosidic"}
Join two α-glucose molecules, then split the maltose again.
:::

| Disaccharide | Made from |
|---|---|
| maltose | glucose + glucose |
| sucrose | glucose + fructose |
| lactose | glucose + galactose |

Between two α-glucose molecules, the bond joins carbon 1 of one to carbon 4 of the next: a **1,4-glycosidic bond**. **Amylose** and **glycogen** are made by many such condensation reactions; glycogen (and amylopectin) also have **1,6-glycosidic** bonds at the branches.

:::remember Condensation and hydrolysis
Condensation: water **out**, bond made. Hydrolysis: water **in** ("hydro-lysis", splitting by water), bond broken.
:::

:::choose
How many molecules of water are released when a chain of 10 glucose molecules forms by condensation?
[ ] 10
[x] 9
[ ] 11
[ ] 5
---
One water for each bond, and 10 glucose molecules in a chain are joined by 9 bonds.
:::
`,
    "9BN0/1.14": String.raw`
### Making a triglyceride
A triglyceride is **one glycerol** joined to **three fatty acids** by three **condensation** reactions. Each makes an **ester bond** and releases a molecule of water: **three waters** in all.

:::widget condensation {"type": "ester"}
Join glycerol to three fatty acids, one ester bond at a time.
:::

### Saturated and unsaturated
| | Saturated | Unsaturated |
|---|---|---|
| C=C double bonds in the chains | none | one (mono-) or more (poly-) |
| Chains | straight | kinked at each C=C |
| Packing | close together | can't pack closely |
| At room temperature | solid (fats) | liquid (oils) |
| Usually from | animals | plants |

:::tip "Saturated" means full
Saturated with hydrogen: every carbon in the chain has as many hydrogens as it can, so there are no double bonds.
:::
`,
    "9BN0/1.15": String.raw`
Cholesterol is insoluble, so it's carried in the blood bound to proteins as **lipoproteins**.

| | LDL (low-density lipoprotein) | HDL (high-density lipoprotein) |
|---|---|---|
| Made of | more lipid, less protein | more protein, less lipid |
| Carries cholesterol | **from the liver to the cells** | **from the tissues back to the liver**, for removal |
| High levels | deposit cholesterol in artery walls: atherosclerosis | remove cholesterol from the blood |
| Nickname | "bad" cholesterol | "good" cholesterol |

A high ratio of **LDL to HDL** means a higher risk of CVD. Diets high in saturated fat tend to raise LDL.

### Evidence that cholesterol causes CVD
- Large studies show a **correlation** between blood cholesterol (total and LDL) and CVD.
- The more cholesterol, the higher the risk (a dose–response relationship).
- A **mechanism**: plaques contain cholesterol carried in by LDLs.
- People with inherited very high LDL (familial hypercholesterolaemia) get CVD young.
- **Trials** of statins, which lower LDL, show fewer heart attacks and strokes.

:::exam Interpreting cholesterol data
Describe the trend with figures, say whether it's a correlation or evidence of causation, and point out other variables that might be involved, such as smoking, age and blood pressure.
:::
`,
    "9BN0/1.16": String.raw`
### Obesity indicators
$$\text{BMI} = \frac{\text{mass (kg)}}{\text{height (m)}^2}$$

| BMI | Category |
|---|---|
| below 18.5 | underweight |
| 18.5 to 24.9 | healthy weight |
| 25 to 29.9 | overweight |
| 30 and above | obese |

**Waist-to-hip ratio** = waist ÷ hip circumference. A high ratio means fat stored around the middle, which is the riskiest kind for heart disease.

:::widget bmi {}
Try different heights and masses, waists and hips.
:::

### Using it to lower the risk
- **Diet**: less saturated fat (lowers LDL), less salt (lowers blood pressure), an energy intake that matches use.
- **Exercise**: lowers blood pressure and LDL, raises HDL, helps control weight.
- **Not smoking**: removes a major cause of endothelial damage.

:::check {"kind":"number","value":24.7,"sf":3}
A person has a mass of 80.0 kg and a height of 1.80 m. Calculate their BMI.
---
$80.0 \div 1.80^2 = 80.0 \div 3.24 = 24.7$: just in the healthy range.
:::

:::mistake BMI's limits
It doesn't tell muscle from fat (a rugby player can be "obese"), and doesn't show where the fat is. That's why waist-to-hip ratio is used as well.
:::
`,
    "9BN0/1.17": String.raw`
Invertebrates such as _Daphnia_ (water fleas) are used in research, for example to see how caffeine affects heart rate: they're transparent, so the heart can be seen beating under a microscope.

### For using them
- Simpler nervous systems: they are thought to feel less pain, or none, compared with vertebrates.
- Plentiful, easy to obtain and breed, so no need to take them from rare populations.
- Results come quickly and cheaply.

### Against, or with care
- They are still living organisms, and may feel pain or distress.
- Some people believe all life should be respected.
- Results in invertebrates may not apply to humans.

### Doing it responsibly
Reduce the numbers used, keep them in suitable conditions, handle them carefully, minimise the time they spend out of water, and return them unharmed if possible.

:::exam Ethics answers need viewpoints
Give arguments **for and against**, and name the reasoning: e.g. "A utilitarian view: the benefit of the knowledge gained outweighs the possible harm." "A rights-based view: every animal has a right not to be harmed."
:::
`,
    "9BN0/1.18": String.raw`
| Treatment | How it works | Benefits | Risks |
|---|---|---|---|
| **Antihypertensives** (e.g. ACE inhibitors, beta blockers, diuretics) | lower blood pressure | less damage to the endothelium, so less atherosclerosis | dizziness, tiredness, palpitations, fainting from low blood pressure |
| **Statins** | reduce cholesterol made in the liver, lowering LDL | slower atherosclerosis; fewer heart attacks and strokes | muscle pain, liver problems, digestive upsets; people may rely on them instead of changing diet |
| **Anticoagulants** (e.g. warfarin, heparin) | reduce blood clotting | fewer clots forming in arteries | bleeding that's hard to stop; needs careful dosing |
| **Platelet inhibitors** (e.g. aspirin, clopidogrel) | stop platelets sticking together | fewer clots | bleeding, stomach irritation and ulcers, allergic reactions |

:::tip Match each drug to a step
Antihypertensives → blood pressure (atherosclerosis step 1). Statins → LDL cholesterol (plaques). Anticoagulants and platelet inhibitors → clotting (the thrombus that causes a heart attack or stroke).
:::
`,
  },
};

export default notes;
