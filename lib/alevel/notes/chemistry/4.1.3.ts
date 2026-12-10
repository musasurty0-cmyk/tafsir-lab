import type { NoteFile } from "../index";

const notes: NoteFile = {
  intros: {
    "H432/4.1.3": String.raw`
Alkenes are hydrocarbons with a C=C double bond. That double bond is the whole story: it's what makes them flat, gives them E/Z isomers, and makes them far more reactive than alkanes, because one half of it (the π-bond) is weak and full of exposed electrons.

:::remember The pattern of the topic
π-bond → electron-rich → attacked by **electrophiles** → **addition** reactions → and, joined end to end, **polymers**.
:::
`,
  },
  points: {
    "H432/4.1.3a": String.raw`
Alkenes are **unsaturated**: they contain a C=C double bond, so more atoms can be added. General formula $\ce{C_nH_{2n}}$.

The double bond is two different bonds:

- a **σ-bond** (sigma): orbitals overlap **directly between** the two carbon nuclei.
- a **π-bond** (pi): the two **p-orbitals** overlap **sideways**, making electron density **above and below** the plane of the bond.

:::widget pi-bond {}
Turn the molecule. The σ-bond lies along the line between the carbons; the π-bond is the two lobes above and below.
:::

The π-bond stops the two ends twisting: rotating would pull the p-orbitals apart and break it. So there is **restricted rotation** about a C=C bond.

:::exam Describing the π-bond for full marks
"Sideways overlap of adjacent p-orbitals, above and below the plane of the carbon atoms." Say "sideways" and "p-orbitals".
:::
`,
    "H432/4.1.3b": String.raw`
Each carbon of the C=C has **three regions of electron density** around it (two single bonds and the double bond, which counts as one region). They repel each other equally and get as far apart as possible: **trigonal planar**, bond angle **120°**.

:::tip Counting regions
A double bond is still only **one** direction from the carbon, so it counts as one region of electron density, not two.
:::

:::choose
What is the H–C–H bond angle in ethene?
[ ] 109.5°
[x] 120°
[ ] 180°
[ ] 104.5°
---
Three regions of electron density around each carbon, repelling equally: trigonal planar, 120°.
:::
`,
    "H432/4.1.3c": String.raw`
:::key Stereoisomers
Compounds with the **same structural formula** but a **different arrangement of atoms in space**.
:::

**E/Z isomerism** is one kind. It needs both:
1. a **C=C double bond** (restricted rotation), and
2. **two different groups on each carbon** of the C=C.

### Naming them: the CIP priority rules
1. On each carbon of the C=C, compare the two atoms directly attached. The one with the **higher atomic number** has **higher priority**.
2. If they tie, move out to the next atoms along and compare those.
3. If the two higher-priority groups are on the **same side**: **Z** (from _zusammen_, together). On **opposite sides**: **E** (_entgegen_, opposite).

:::remember Z = "Ze Zame Zide"
Z is same side; E is opposite (_E_ for _enemies_, on _either_ side).
:::

**Cis–trans** is the special case where each carbon has an H: _cis_ has the two non-H groups on the same side, _trans_ on opposite sides. Cis usually matches Z, but not always, so use E/Z with the priority rules.

:::widget ez-isomer {}
Choose the four groups. The higher-priority group on each carbon is marked, and you'll see E, Z, or why there's no E/Z isomer.
:::
`,
    "H432/4.1.3d": String.raw`
To find out if a molecule has E/Z isomers, look at each carbon of the C=C. If **either** carbon has two identical groups, there are **no** E/Z isomers.

| Molecule | E/Z isomers? | Why |
|---|---|---|
| but-2-ene, $\ce{CH3CH=CHCH3}$ | yes | each carbon has H and $\ce{CH3}$ |
| but-1-ene, $\ce{CH2=CHCH2CH3}$ | no | the first carbon has two H |
| 2-methylbut-2-ene, $\ce{(CH3)2C=CHCH3}$ | no | one carbon has two $\ce{CH3}$ |
| 1,2-dichloroethene, $\ce{ClCH=CHCl}$ | yes | each carbon has H and Cl |

:::steps Worked example: is it E or Z?
1-bromo-2-chloropropene: C1 has Br and H; C2 has Cl and $\ce{CH3}$. Br and Cl are on the same side.
+++
**C1:** Br (atomic number 35) beats H (1). Br is the priority group.
+++
**C2:** Cl (17) beats C (6) of the methyl group. Cl is the priority group.
+++
Br and Cl are on the **same side**: this is the **Z** isomer.
:::

:::choose
Which of these has E/Z isomers?
[ ] propene, $\ce{CH2=CHCH3}$
[x] pent-2-ene, $\ce{CH3CH=CHCH2CH3}$
[ ] 2-methylpropene, $\ce{(CH3)2C=CH2}$
[ ] ethene, $\ce{CH2=CH2}$
---
Only pent-2-ene has two different groups on **both** carbons of the C=C (H and $\ce{CH3}$; H and $\ce{C2H5}$).
:::
`,
    "H432/4.1.3e": String.raw`
The π-bond has a **lower bond enthalpy** than the σ-bond, so it breaks more easily. And its electrons sit above and below the molecule, **exposed** and **concentrated** (a region of high electron density). Together these make alkenes much more reactive than alkanes.

:::exam Alkene vs alkane reactivity
"The π-bond has a lower bond enthalpy than a σ-bond, so it is broken more easily. The π-electrons are a region of high electron density which attracts electrophiles." Alkanes have only strong, non-polar σ-bonds.
:::
`,
    "H432/4.1.3f": String.raw`
In an **addition** reaction, the π-bond breaks and two atoms or groups add across the double bond. Two reactants make **one** product.

| Adding | Conditions | Product | Example |
|---|---|---|---|
| hydrogen, $\ce{H2}$ | nickel catalyst, about 150 °C | alkane | $\ce{CH2=CH2 + H2 -> CH3CH3}$ |
| a halogen, e.g. $\ce{Br2}$ | room temperature | dihaloalkane | $\ce{CH2=CH2 + Br2 -> CH2BrCH2Br}$ |
| a hydrogen halide, e.g. $\ce{HBr}$ | room temperature | haloalkane | $\ce{CH2=CH2 + HBr -> CH3CH2Br}$ |
| steam, $\ce{H2O(g)}$ | $\ce{H3PO4}$ catalyst, about 300 °C, 60 atm | alcohol | $\ce{CH2=CH2 + H2O -> CH3CH2OH}$ |

:::key The test for a C=C bond
Shake with **bromine water**: it turns from **orange to colourless** with an alkene. An alkane leaves it orange.
:::

:::remember Hydrogenation in real life
Adding hydrogen to the C=C bonds in vegetable oils (with nickel) raises their melting point and turns them into margarine.
:::

:::choose
Which conditions turn ethene into ethanol?
[ ] Hydrogen and a nickel catalyst
[ ] Aqueous sodium hydroxide, heated under reflux
[x] Steam with a phosphoric acid catalyst
[ ] Bromine water at room temperature
---
Hydration: steam adds across the C=C, catalysed by $\ce{H3PO4}$ at about 300 °C and 60 atm.
:::
`,
    "H432/4.1.3g": String.raw`
:::key Electrophile
An **electron pair acceptor**.
:::

Electrophiles are positive, or have a slightly positive ($\delta+$) atom, so they're attracted to the electron-rich π-bond. Examples: $\ce{H+}$, the H in $\ce{H-Br}$, and a Br in $\ce{Br2}$ once it's been polarised by the alkene.

:::tip "Electro-phile" means "electron-lover"
It loves electrons, so it goes after the electron-rich double bond, and accepts a pair of electrons from it.
:::
`,
    "H432/4.1.3h": String.raw`
**Electrophilic addition**: the electrophile adds to the double bond. The bond in the electrophile breaks by **heterolytic fission**: one atom takes both electrons.

:::widget mechanism {"reaction": "br2"}
Step through it. Each curly arrow shows a pair of electrons moving: from where they start (a bond or lone pair) to where they end up.
:::

### With bromine
1. As $\ce{Br2}$ approaches the π-bond, the electrons repel the Br–Br electrons, **inducing a dipole**: $\ce{Br^{\delta+}-Br^{\delta-}}$.
2. A curly arrow from the **π-bond** to the $\ce{Br^{\delta+}}$; a curly arrow from the **Br–Br bond** to the $\ce{Br^{\delta-}}$ (heterolytic fission).
3. A **carbocation** forms (a carbon with only three bonds, positive), plus a $\ce{Br-}$ ion.
4. A curly arrow from a **lone pair on $\ce{Br-}$** to the positive carbon. Product: 1,2-dibromoethane.

### With hydrogen bromide
H–Br is already polar ($\ce{H^{\delta+}-Br^{\delta-}}$), so no dipole needs inducing. Arrow from the π-bond to the H; arrow from the H–Br bond to the Br; carbocation; then $\ce{Br-}$ attacks.

:::mistake Where curly arrows go wrong
- Starting an arrow at an atom instead of the **bond** or **lone pair** the electrons come from.
- Pointing the first arrow at the wrong Br (it goes to the $\delta+$ one).
- Forgetting the **lone pair** and **negative charge** on the $\ce{Br-}$, or the **+** on the carbocation.
- Missing the partial charges ($\delta+$, $\delta-$) on the polar bond.
:::
`,
    "H432/4.1.3i": String.raw`
When HBr adds to an **unsymmetrical** alkene like propene, two products are possible, and one is the **major** product.

:::key Markownikoff's rule
The hydrogen adds to the carbon that **already has more hydrogens**, so the more stable carbocation forms and gives the major product.
:::

Why: carbocations are stabilised by alkyl groups, which **push electrons** towards the positive carbon (a positive inductive effect), spreading out its charge.

$$\text{tertiary} > \text{secondary} > \text{primary}$$
(3 alkyl groups on the C⁺, then 2, then 1)

:::widget mechanism {"reaction": "propene"}
Both routes for propene and HBr: the secondary carbocation is more stable, so 2-bromopropane is the major product.
:::

:::choose
What is the major product when HBr adds to propene?
[ ] 1-bromopropane, from a secondary carbocation
[x] 2-bromopropane, from a secondary carbocation
[ ] 2-bromopropane, from a primary carbocation
[ ] 1,2-dibromopropane
---
H adds to the end carbon (which has more H). The positive charge is then on the middle carbon, which has two alkyl groups: a secondary carbocation, more stable than the primary one. Br⁻ attacks there.
:::

:::exam Explaining the major product
Name the carbocation (secondary), say it's **more stable** than the primary one because it has **more alkyl groups pushing electrons** towards the positive carbon, and so it is formed in greater amounts.
:::
`,
    "H432/4.1.3j": String.raw`
In **addition polymerisation**, lots of alkene molecules (**monomers**) join together: each C=C opens, and the molecules link into a long chain. Nothing else is made.

To draw the **repeat unit**: take the two carbons of the C=C, make the double bond single, put the side groups on them, and draw bonds out to each side through square brackets, with $n$.

:::widget polymer {}
Choose a monomer to see its repeat unit; then try it the other way round.
:::

| Monomer | Polymer | Repeat unit |
|---|---|---|
| ethene | poly(ethene) | $\ce{-[CH2-CH2]-}$ |
| propene | poly(propene) | $\ce{-[CH2-CH(CH3)]-}$ |
| chloroethene | poly(chloroethene), PVC | $\ce{-[CH2-CHCl]-}$ |
| tetrafluoroethene | poly(tetrafluoroethene), PTFE | $\ce{-[CF2-CF2]-}$ |

:::mistake With propene
The $\ce{CH3}$ is a **side group**, not part of the chain. The chain is only ever the two carbons that were double bonded.
:::

:::tip Going backwards
Find a two-carbon repeat unit in the chain, then put a double bond between those two carbons. That's the monomer.
:::
`,
    "H432/4.1.3k": String.raw`
Most addition polymers are **unreactive** (strong, non-polar C–C and C–H bonds), so they don't break down. Ways to deal with waste plastic:

- **Recycling**: sorting by type, then melting and remoulding.
- **Combustion for energy**: burning waste plastic to generate electricity. Saves fossil fuels, and plastic is made from oil, so it's energy-rich.
- **Organic feedstock**: cracking waste polymers into smaller molecules that are used to make new plastics and other chemicals.

:::key Toxic waste from burning
Burning halogenated plastics like **PVC** gives **HCl** gas, which is toxic and acidic. It's removed by **gas scrubbers**, which neutralise it with a base (e.g. calcium oxide or calcium carbonate).
:::

:::exam Asked for a benefit
Name the method and the benefit: "Burning waste polymers to generate electricity reduces the amount of fossil fuel burnt and the waste sent to landfill."
:::
`,
    "H432/4.1.3l": String.raw`
Chemists are developing polymers that **break down**:

- **Biodegradable** polymers are broken down by **microorganisms** into water, $\ce{CO2}$ and biological compounds. Many are made from plants (e.g. from starch or corn), a **renewable** source, instead of crude oil.
- **Photodegradable** polymers have bonds that are **weakened by absorbing light**, so they break down in sunlight.

Benefits: less plastic in landfill and as litter, less harm to wildlife, and (for plant-based ones) less use of finite crude oil.

:::mistake Not a magic fix
Biodegradable plastics need the right conditions (often industrial composting), and photodegradable ones need light, so neither breaks down well buried in landfill.
:::
`,
  },
};

export default notes;
