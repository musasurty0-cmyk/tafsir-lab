import type { NoteFile } from "../index";

const notes: NoteFile = {
  points: {
    "9BN0/3.1": String.raw`
**Cell theory**: all living organisms are made of one or more cells; the cell is the basic unit of life; new cells come only from existing cells.

Every cell has:
- a **cell surface membrane** controlling what enters and leaves,
- **cytoplasm**, where most reactions happen,
- **ribosomes**, making proteins,
- **DNA**, carrying the genetic code.

Cells are either **eukaryotic** (with a nucleus and membrane-bound organelles: animals, plants, fungi, protoctists) or **prokaryotic** (no nucleus: bacteria).
`,
    "9BN0/3.2": String.raw`
:::widget cell {"type": "eukaryotic"}
Tap each organelle to see what it is and what it does.
:::

| Organelle | Structure | Function |
|---|---|---|
| **Nucleus** | double membrane (nuclear envelope) with pores; contains chromatin (DNA and protein) | holds the genetic material; controls the cell's activities |
| **Nucleolus** | dense region inside the nucleus | makes ribosomal RNA and assembles ribosomes |
| **Ribosomes** | small, made of rRNA and protein (80S in eukaryotes), free or on rER | protein synthesis |
| **Rough endoplasmic reticulum** | flattened membrane sacs studded with ribosomes | folds and transports proteins made on its ribosomes |
| **Smooth endoplasmic reticulum** | membrane sacs without ribosomes | makes and stores lipids and steroids |
| **Mitochondria** | double membrane; the inner one folded into **cristae**; fluid **matrix** | aerobic respiration, making ATP |
| **Golgi apparatus** | a stack of flattened membrane sacs | modifies proteins (e.g. adds carbohydrate) and packages them into vesicles |
| **Lysosomes** | membrane-bound sacs of digestive enzymes | break down worn-out organelles and engulfed pathogens |
| **Centrioles** | two bundles of microtubules at right angles | form the spindle in cell division (animal cells) |
`,
    "9BN0/3.3": String.raw`
How a protein made for **export** (such as an extracellular enzyme) leaves the cell:

:::steps The secretory pathway
+++
1. The protein is made on **ribosomes on the rough ER**, and passes into the rER, where it **folds**.
+++
2. It's carried in a **transport vesicle** that buds off the rER and fuses with the **Golgi apparatus**.
+++
3. In the Golgi it's **modified** (e.g. carbohydrate added to make a glycoprotein) and **packaged** into a **secretory vesicle**.
+++
4. The vesicle moves to the cell surface membrane, fuses with it, and releases the protein by **exocytosis**.
:::

:::exam Name every organelle and what happens there
rER (made and folded) → vesicle → Golgi (modified, packaged) → vesicle → membrane (exocytosis). Mitochondria supply the ATP for vesicle movement.
:::
`,
    "9BN0/3.4": String.raw`
:::widget cell {"type": "prokaryotic"}
A bacterium: no nucleus, and some structures eukaryotic cells don't have.
:::

| Structure | Function |
|---|---|
| **Cell wall** (peptidoglycan) | strength; stops the cell bursting |
| **Capsule** (slime layer) | protection; helps it stick to surfaces |
| **Circular DNA** (in the cytoplasm, no nucleus) | the main genetic material |
| **Plasmids** | small extra loops of DNA, often carrying genes such as antibiotic resistance |
| **Ribosomes** (70S, smaller) | protein synthesis |
| **Flagellum** | movement |
| **Pili** | attachment to surfaces and other cells; transfer of plasmids |
| **Mesosomes** | infoldings of the membrane, once thought to be sites of respiration |

:::remember Prokaryote vs eukaryote in one line
Prokaryotes: no nucleus, no membrane-bound organelles, smaller (70S) ribosomes, circular DNA. Eukaryotes: all of those, the other way round.
:::
`,
    "9BN0/3.5": String.raw`
In electron micrographs, look for:
- **Nucleus**: the largest structure, with a double membrane and a darker nucleolus.
- **Mitochondria**: oval, with folded inner membranes (cristae) across them.
- **rER**: parallel membranes dotted with ribosomes; **sER** the same, without dots.
- **Golgi**: a curved stack of flattened sacs, with vesicles at the edges.
- **Lysosomes**: small, round, dark, single-membrane sacs.
- **Centrioles**: two cylinders at right angles near the nucleus.

:::tip Scale gives it away
A mitochondrion is about 1 to 2 µm long; a ribosome only about 20 nm. If something is tiny and dot-like, it's ribosomes.
:::
`,
    "9BN0/3.6": String.raw`
| Sperm | Egg (secondary oocyte) |
|---|---|
| **Acrosome** in the head: digestive enzymes to get through the zona pellucida | **Zona pellucida**: a glycoprotein layer that sperm must bind to and digest |
| **Haploid nucleus** | **Haploid nucleus** |
| **Midpiece** packed with **mitochondria**: ATP for swimming | large, with **cytoplasm** containing food reserves for the early embryo |
| **Tail** (flagellum) to swim | **Cortical granules** under the membrane (used in fertilisation) |
| small and streamlined, made in huge numbers | surrounded by follicle cells |
`,
    "9BN0/3.7": String.raw`
:::steps Fertilisation in mammals
+++
**Acrosome reaction.** A sperm reaches the egg and binds to the zona pellucida. The acrosome releases **digestive enzymes**, which digest a path through the zona pellucida.
+++
The sperm's membrane **fuses** with the egg's cell membrane, and the sperm nucleus enters the egg.
+++
**Cortical reaction.** Cortical granules release their contents out of the egg by exocytosis. These make the zona pellucida **harden**, so no more sperm can get in (preventing polyspermy).
+++
**Fusion of nuclei.** The haploid sperm and egg nuclei fuse, making a **diploid zygote**.
:::

:::mistake Order matters
Acrosome reaction (sperm) first, cortical reaction (egg) second. Don't swap their names.
:::
`,
    "9BN0/3.8": String.raw`
- A **locus** is the position of a gene on a chromosome.
- Genes on the **same chromosome** are **linked**: they tend to be inherited together, unless crossing over separates them.

### Sex linkage
Genes on the **X chromosome** are sex-linked. Males (XY) have only **one** X, so a single recessive allele on it is always expressed. That's why X-linked recessive conditions (haemophilia, red-green colour blindness) are much more common in males.

Write the alleles on the chromosome: $X^H$, $X^h$, $Y$.

:::steps A carrier mother and an unaffected father
$X^HX^h \times X^HY$
+++
Gametes: mother $X^H$ or $X^h$; father $X^H$ or $Y$.
+++
Offspring: $X^HX^H$, $X^HX^h$ (carrier daughter), $X^HY$, $X^hY$ (affected son).
+++
So each son has a 1 in 2 chance of being affected; daughters are not affected, but half are carriers.
:::

:::check {"kind":"number","value":0.5,"sf":1}
A carrier mother and an unaffected father have a son. What is the probability he has haemophilia?
---
Sons get their X from the mother: $X^H$ or $X^h$, equally likely. So 0.5.
:::
`,
    "9BN0/3.9": String.raw`
**Meiosis** makes four **haploid**, **genetically different** gametes. Two processes make them different:

1. **Independent assortment**: homologous pairs line up randomly at the equator, so each gamete gets a random mix of maternal and paternal chromosomes. With $n$ pairs, there are $2^n$ combinations: $2^{23}$, over 8 million, in humans.
2. **Crossing over**: homologous chromosomes pair up, and **non-sister chromatids** swap sections at points called **chiasmata**, making new combinations of alleles on each chromosome.

:::check {"kind":"number","value":8,"sf":1}
An organism has 3 pairs of chromosomes. How many different combinations of chromosomes can its gametes have from independent assortment alone?
---
$2^3 = 8$.
:::

:::tip Mitosis vs meiosis
Mitosis: one division, two identical diploid cells (growth, repair). Meiosis: two divisions, four different haploid cells (gametes).
:::
`,
    "9BN0/3.10": String.raw`
### The cell cycle
- **Interphase** (most of the cycle): the cell grows, makes organelles, and **replicates its DNA** (each chromosome becomes two identical **sister chromatids**).
- **Mitosis**: the nucleus divides.
- **Cytokinesis**: the cytoplasm divides.

:::widget mitosis {}
Step through mitosis with two pairs of chromosomes.
:::

| Stage | What happens |
|---|---|
| **Prophase** | chromosomes condense and become visible; the nuclear envelope breaks down; spindle fibres form |
| **Metaphase** | chromosomes line up along the **equator**, attached to spindle fibres by their **centromeres** |
| **Anaphase** | centromeres split; sister chromatids are pulled to **opposite poles** |
| **Telophase** | chromatids reach the poles; nuclear envelopes re-form; chromosomes uncoil |

Mitosis makes two **genetically identical**, **diploid** daughter cells: for **growth**, **repair**, and **asexual reproduction**.

:::remember PMAT
**P**rophase, **M**etaphase (Middle), **A**naphase (Apart), **T**elophase (Two nuclei).
:::

### Mitotic index
$$\text{mitotic index} = \frac{\text{cells in mitosis}}{\text{total cells counted}}$$
Measured in a root tip squash (core practical 5): high where cells are dividing fast, near the tip.

:::check {"kind":"number","value":0.15,"sf":2}
In a field of view, 30 of 200 cells are in mitosis. What is the mitotic index?
---
$30 \div 200 = 0.15$.
:::
`,
    "9BN0/3.11": String.raw`
:::key Stem cell
An **undifferentiated** cell that can divide and **differentiate** into specialised cell types.
:::

| Term | Can become | Example |
|---|---|---|
| **Totipotent** | any cell type, including the placenta | the zygote and very early embryo |
| **Pluripotent** | almost any cell type of the body, but not the placenta | embryonic stem cells from the blastocyst |
| Multipotent | a limited range | adult stem cells, e.g. in bone marrow |

### Using them in medicine
Stem cells could replace damaged cells: in Parkinson's disease, type 1 diabetes, spinal injuries and more.

### How society decides
- **Ethics**: getting embryonic stem cells destroys an embryo. Some believe life begins at conception; others that an early embryo isn't yet a person.
- **Regulation**: in the UK, the Human Fertilisation and Embryology Authority licenses research, with rules (e.g. embryos only up to 14 days).
- **Evidence**: research is peer reviewed and published, and treatments go through clinical trials.
- **Alternatives**: induced pluripotent stem cells, made by reprogramming adult cells, avoid destroying embryos.
`,
    "9BN0/3.12": String.raw`
Every cell in an organism has the **same genes**, but different cells **express** different ones.

1. In a given cell, only some genes are **transcribed** (switched on): **differential gene expression**.
2. That produces **active mRNA** only for those genes.
3. The mRNA is translated into **proteins** (enzymes, structural proteins).
4. Those proteins give the cell its **specialised structure and function**: a red blood cell makes haemoglobin, a muscle cell actin and myosin.

### The lac operon (in _E. coli_)
:::widget lac-operon {}
Add or remove lactose and watch whether the genes are transcribed.
:::

- **Structural genes** code for the enzymes to take up and digest lactose (including β-galactosidase).
- A **regulatory gene** codes for a **repressor protein**.
- **No lactose**: the repressor binds to the **operator**, stopping RNA polymerase transcribing the structural genes. No enzymes are wasted.
- **Lactose present**: lactose **binds to the repressor** and changes its shape, so it can't bind the operator. RNA polymerase transcribes the genes, and the enzymes are made.
`,
    "9BN0/3.13": String.raw`
$$\text{cells} \to \text{tissues} \to \text{organs} \to \text{organ systems}$$

- **Tissue**: a group of similar cells working together for a function (e.g. squamous epithelium, xylem).
- **Organ**: several tissues working together (e.g. the heart, a leaf).
- **Organ system**: organs working together (e.g. the circulatory system).

:::example Example
The lungs (an organ) contain squamous epithelium (gas exchange), ciliated epithelium (moving mucus), smooth muscle and elastic tissue; with the trachea and bronchi they form the gas exchange system.
:::
`,
    "9BN0/3.14": String.raw`
### Genotype and environment
Phenotype comes from the **genotype interacting with the environment**. Genes set the possibilities; the environment affects which are realised. Examples: height depends on genes and diet; Himalayan rabbits have dark fur only where their skin is cold.

### Epigenetics
**Epigenetic** changes alter **whether a gene is expressed**, without changing the DNA **base sequence**.

| Change | What it does |
|---|---|
| **DNA methylation**: methyl groups added to cytosine bases | usually **switches the gene off**: transcription factors can't bind |
| **Histone modification**: e.g. acetyl groups added to or removed from histones | acetylation **loosens** the DNA around the histones, so the gene can be transcribed; removing it packs the DNA tightly, switching it off |

### Passed on
When a cell divides, the methylation pattern is **copied** onto the new DNA, so daughter cells keep the same genes switched on and off. That's how a specialised cell's line stays specialised. Some epigenetic marks can even pass to offspring.

:::mistake Not a mutation
Epigenetic changes don't alter the base sequence. A mutation does.
:::
`,
    "9BN0/3.15": String.raw`
- **Multiple alleles**: a gene with **more than two** alleles (e.g. the ABO blood group gene: $I^A$, $I^B$, $I^O$).
- **Polygenic**: a characteristic controlled by **many genes at different loci**, each adding a little.

:::widget polygenic {}
Add more genes and see the spread of phenotypes become a smooth bell curve.
:::

Many genes, each with a small effect, plus the **environment**, give **continuous variation**: a smooth range of values (height, mass, skin colour), usually a normal distribution.

| | Continuous | Discontinuous |
|---|---|---|
| Values | any in a range | distinct categories |
| Controlled by | many genes, plus the environment | one or a few genes |
| Example | height | blood group |
`,
  },
};

export default notes;
