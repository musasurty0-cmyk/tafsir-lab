import type { NoteFile } from "../index";

const notes: NoteFile = {
  points: {
    "9BN0/4.1": String.raw`
Over billions of years, evolution has produced an enormous variety of life. Today that variety is being lost faster than at any time in human history, mainly because of human activity:

- **habitat destruction** (clearing forests, draining wetlands, building),
- **climate change**,
- **pollution**,
- **over-exploitation** (overfishing, hunting, logging),
- **invasive species** brought in by people.
`,
    "9BN0/4.2": String.raw`
- **Biodiversity**: the variety of living organisms in an area, at every level: ecosystems, species, and genes within species.
- **Endemism**: a species found **naturally in only one** geographical area (e.g. lemurs in Madagascar). Endemic species are especially vulnerable.

### Measuring it
- **Species richness**: the number of different species in a habitat.
- **Genetic diversity** within a species, with the **heterozygosity index**:
$$H = \frac{\text{number of heterozygotes}}{\text{number of individuals in the population}}$$
- Comparing habitats, the **index of diversity**, which counts both how many species and how evenly individuals are spread among them:
$$D = \frac{N(N - 1)}{\sum n(n - 1)}$$
where $N$ is the total number of organisms and $n$ the number of each species. **Higher $D$, more diverse.**

:::widget diversity {}
Change the counts in each habitat and compare their indices of diversity.
:::

:::check {"kind":"number","value":3,"sf":2}
A habitat has three species, with 10, 10 and 5 individuals. Calculate $D$.
---
$N = 25$, so $N(N-1) = 600$. $\sum n(n-1) = 90 + 90 + 20 = 200$. $D = 600 \div 200 = 3.0$.
:::
`,
    "9BN0/4.3": String.raw`
:::key Niche
The **role of a species** in its habitat: how it uses the resources there and how it interacts with other organisms.
:::

Two species can't occupy exactly the same niche in the same place for long: one will out-compete the other.

| Adaptation | Meaning | Example |
|---|---|---|
| **Behavioural** | what the organism does | migration; courtship displays; nocturnal feeding |
| **Physiological** | how its body works | hibernation; very concentrated urine in desert mammals |
| **Anatomical** | its structure | thick fur and fat; a streamlined body; sunken stomata in cacti |
`,
    "9BN0/4.4": String.raw`
:::steps Natural selection
+++
**Variation**: individuals in a population differ, because of different alleles (which arise by mutation).
+++
**Selection pressure**: something in the environment (a predator, disease, climate, competition) means some individuals are more likely to survive.
+++
Those with **advantageous alleles** are more likely to **survive and reproduce**.
+++
They **pass on** those alleles to their offspring.
+++
Over many generations, the **frequency** of the advantageous allele in the population **increases**: the population becomes **adapted**. A change in allele frequency over time is **evolution**.
:::

:::widget selection {}
A population with one allele that's favoured. Watch its frequency change over generations.
:::

:::mistake Organisms don't change to survive
Individuals don't adapt within their lifetimes because they "need to". Selection acts on variation that's already there, and the **population** changes over generations.
:::
`,
    "9BN0/4.5": String.raw`
### Hardy–Weinberg
For a gene with two alleles, with frequencies $p$ (dominant) and $q$ (recessive):
$$p + q = 1 \qquad p^2 + 2pq + q^2 = 1$$
$p^2$ is the frequency of homozygous dominant, $2pq$ heterozygous, $q^2$ homozygous recessive.

It predicts frequencies that stay the **same** from one generation to the next, **if**: the population is large, mating is random, and there is no mutation, migration or natural selection. If the real frequencies **change over time**, one of these isn't true, and evolution is happening.

:::widget hardy-weinberg {}
Set how many show the recessive phenotype; see $q$, $p$ and the carriers.
:::

:::check {"kind":"number","value":0.48,"sf":2}
16% of a population show a recessive phenotype. What proportion are heterozygous carriers?
---
$q^2 = 0.16$, so $q = 0.4$ and $p = 0.6$. Carriers $= 2pq = 2 \times 0.6 \times 0.4 = 0.48$.
:::

### Reproductive isolation and new species
1. A population is split, e.g. by a **geographical barrier** (a river, mountains), or by behaviour or breeding season.
2. The groups can't interbreed, so their **gene pools** are separate.
3. Different **mutations** arise, different **selection pressures** act, and chance (genetic drift) changes allele frequencies differently.
4. Eventually they can no longer interbreed to produce **fertile offspring**: they are **different species**.
`,
    "9BN0/4.6": String.raw`
**Classification** organises living things into groups based on their relationships, using similarities and differences in **phenotype** (structure, physiology) and **genotype** (DNA and protein sequences).

The hierarchy: **domain, kingdom, phylum, class, order, family, genus, species**. Each species has a two-part (binomial) name: genus then species, e.g. _Homo sapiens_.

### How new groupings are accepted
New evidence is **critically evaluated** by other scientists: published in **peer-reviewed** journals, discussed at conferences, and the work repeated. If it stands up, classifications change.

The **three domains** (Bacteria, Archaea, Eukarya) came this way: molecular studies of ribosomal RNA (by Carl Woese) showed that "bacteria" were really two very different groups. After debate and further evidence, the scientific community accepted a new level above kingdom.

:::remember Mnemonic
**D**id **K**ing **P**hilip **C**ome **O**ver **F**or **G**ood **S**oup?
:::
`,
    "9BN0/4.7": String.raw`
:::widget cell {"type": "plant"}
A plant cell, part by part.
:::

| Structure | Function |
|---|---|
| **Cell wall** (cellulose) | strength and support; stops the cell bursting |
| **Chloroplasts** | photosynthesis: double membrane, thylakoids stacked into grana, stroma |
| **Amyloplasts** | store starch |
| **Vacuole** | large, permanent, full of cell sap; keeps the cell turgid |
| **Tonoplast** | the membrane around the vacuole |
| **Plasmodesmata** | channels through cell walls linking neighbouring cells' cytoplasm |
| **Pits** | thin areas in the cell wall, for transport between cells |
| **Middle lamella** | the layer (calcium pectate) cementing neighbouring cells together |

**Compared with animal cells**: plant cells have a cell wall, chloroplasts, amyloplasts and a large permanent vacuole; animal cells have centrioles (and no cell wall).
`,
    "9BN0/4.8": String.raw`
On electron micrographs of plant cells, look for:
- **chloroplasts**: oval, with stacks of membranes (grana) inside;
- **amyloplasts**: containing large, pale starch grains;
- the **vacuole**: a large, clear area bounded by the tonoplast;
- the **cell wall**: a thick layer outside the membrane, with the **middle lamella** between neighbouring cells, and gaps where **plasmodesmata** cross.
`,
    "9BN0/4.9": String.raw`
| | Starch | Cellulose |
|---|---|---|
| Monomer | **α**-glucose | **β**-glucose |
| Bonds | 1,4 (and 1,6 in amylopectin) glycosidic | 1,4 glycosidic, every other glucose **flipped** 180° |
| Shape | coiled (amylose) or branched (amylopectin) | long, **straight**, unbranched chains |
| Function | **energy store** | **structural**: cell walls |

### Cellulose microfibrils
Straight cellulose chains lie side by side. **Hydrogen bonds** form between the OH groups of neighbouring chains. Many weak hydrogen bonds together hold the chains tightly into **microfibrils**, which group into **fibres**: very high **tensile strength**.

:::tip α vs β glucose
In α-glucose the OH on carbon 1 is **below** the ring; in β-glucose it's **above**. That one difference is why every other β-glucose has to flip to bond, giving straight chains.
:::
`,
    "9BN0/4.10": String.raw`
- In the cell wall, cellulose **microfibrils** are laid down in layers, each at a **different angle**: a criss-cross mesh that's strong in every direction.
- **Secondary thickening**: in xylem vessels and sclerenchyma fibres, extra layers are added, and **lignin** is deposited between the microfibrils. Lignin makes the walls **rigid**, **waterproof** and resistant to compression.

That gives plant fibres high **tensile strength**, which humans use: ropes, fabrics (cotton, linen, hemp), paper and composite materials.
`,
    "9BN0/4.11": String.raw`
| | Sclerenchyma fibres | Xylem vessels | Phloem sieve tubes |
|---|---|---|---|
| Function | **support** | **transport of water and mineral ions**, and support | **translocation** of organic solutes (e.g. sucrose) |
| Living? | dead | dead | living (with companion cells) |
| Walls | thick, **lignified** | thick, **lignified**, with **pits** | cellulose, not lignified |
| End walls | tapered ends | **lost**: a continuous tube | **sieve plates** with pores |
| In the stem | outside the phloem, in the vascular bundle | inside of the vascular bundle | outside of the vascular bundle |

In a dicot stem the **vascular bundles** sit in a ring near the edge: xylem towards the centre, phloem towards the outside, with a cap of sclerenchyma fibres outside that.
`,
    "9BN0/4.12": String.raw`
| | Why plants need it | Deficiency |
|---|---|---|
| **Water** | a reactant in photosynthesis; keeps cells turgid (support); transport medium; cooling by evaporation | wilting |
| **Nitrate** | nitrogen for **amino acids** (proteins), **DNA**, chlorophyll | poor growth, yellow older leaves |
| **Calcium** | **calcium pectate** in the middle lamella | poor growth, weak cell walls |
| **Magnesium** | part of **chlorophyll** | yellowing between the veins (chlorosis) |

Core practical 7 grows plants in solutions lacking each ion, to see the effect.
`,
    "9BN0/4.13": String.raw`
### Then: William Withering (1785)
Withering found that an extract of **foxglove** (containing **digitalis**) treated dropsy (fluid build-up caused by heart failure). He gave his "**digitalis soup**" to patients at different doses, recorded the effects, and adjusted the dose by trial and error. Useful, but with **no controls**, small numbers, and doses that sometimes poisoned patients.

### Now: three-phase testing (after lab and animal tests)
| Phase | Who | Tests |
|---|---|---|
| 1 | a small number of **healthy volunteers** | **safety**, side effects, how the body handles it |
| 2 | a small number of **patients** | whether it **works**, and the best dose |
| 3 | **large numbers** of patients | effectiveness compared with existing treatment or a placebo |

- **Placebo**: a dummy treatment with no active drug, to control for the placebo effect (patients improving because they expect to).
- **Double blind**: neither patients nor doctors know who has the drug or the placebo, so expectations can't bias the results.
- Patients are **randomly** allocated to groups.
`,
    "9BN0/4.14": String.raw`
Bacteria need:
- **nutrients**: a source of carbon (e.g. glucose), nitrogen and minerals;
- **water**;
- a suitable **temperature** (many grow best around 25 to 45 °C);
- a suitable **pH**;
- **oxygen**, for aerobic bacteria (some can't grow with oxygen).

In culture, numbers go through a **lag** phase (adjusting), a **log** phase (exponential growth), a **stationary** phase (nutrients running out) and a **death** phase.

:::tip Aseptic technique
Sterilise equipment, flame the neck of bottles, work near a Bunsen flame (rising air carries contaminants away), lift the lid only partly, tape the dish (not fully sealed) and incubate it upside down.
:::
`,
    "9BN0/4.15": String.raw`
Plant fibres and starch can replace materials made from oil:

- **Plant fibres** (hemp, flax, cotton) for rope, fabric and building materials.
- **Starch** to make **bioplastics**, which can be biodegradable, replacing oil-based plastics.

Why that's more sustainable:
- plants are a **renewable** resource (oil is finite);
- products are often **biodegradable**, reducing landfill and litter;
- growing plants absorbs carbon dioxide, so overall emissions can be lower.

:::mistake Not automatically green
Land used for crops can't grow food or support wildlife, and processing still uses energy. Evaluate both sides.
:::
`,
    "9BN0/4.16": String.raw`
### Zoos
- **Captive breeding**: breeding endangered species, using studbooks and exchanges between zoos to avoid inbreeding and keep genetic diversity.
- **Reintroduction**: releasing animals into the wild. Hard if the habitat has gone, the animals lack survival skills, or they carry or meet disease.
- **Research**: on behaviour, reproduction and disease, which helps wild populations.
- **Education**: raising public awareness and funds.

### Seed banks
Seeds are dried and stored cold, so they stay viable for decades. They keep **genetic diversity** safe, can be used to restore habitats, and are tested regularly for viability (germinating a sample). Limitations: some seeds can't survive drying, and stored seeds don't evolve with changing conditions.

:::exam Evaluate means both sides
For each method give a benefit **and** a limitation, then a judgement.
:::
`,
  },
};

export default notes;
