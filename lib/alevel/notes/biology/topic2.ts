import type { NoteFile } from "../index";

const notes: NoteFile = {
  points: {
    "9BN0/2.1": String.raw`
### What makes a good gas exchange surface
1. A **large surface area to volume ratio**.
2. A **thin surface**: a short diffusion distance.
3. A **steep concentration gradient**, kept up by a supply of fresh air on one side and moving blood on the other.

### Fick's law
$$\text{rate of diffusion} \propto \frac{\text{surface area} \times \text{difference in concentration}}{\text{thickness of the surface}}$$

Double the area, or the concentration difference, and the rate doubles. Double the thickness and it halves.

:::widget sa-volume {"fick": true}
Change the area, the concentration difference and the thickness, and see what happens to the rate.
:::

### The mammalian lung
| Feature | How it speeds up gas exchange |
|---|---|
| Millions of **alveoli** | a huge surface area |
| Alveolar walls **one cell thick** (flattened cells), next to capillaries one cell thick | a very short diffusion distance |
| A dense **capillary network** round every alveolus, with blood always flowing | carries oxygen away and brings carbon dioxide, keeping the gradient steep |
| **Ventilation** (breathing) | brings in fresh air, keeping the gradient steep |
| A moist lining | gases dissolve before diffusing |

:::check {"kind":"number","value":4,"sf":1}
The surface area of a gas exchange surface doubles and its thickness halves; the concentration difference is unchanged. By what factor does the rate of diffusion change?
---
By Fick's law: $2 \times \dfrac{1}{1/2} = 2 \times 2 = 4$. Four times as fast.
:::
`,
    "9BN0/2.2": String.raw`
### The fluid mosaic model
:::widget membrane {}
Tap each part to see what it is and what it does.
:::

- A **phospholipid bilayer**. Each phospholipid has a **hydrophilic** (water-loving) phosphate head and two **hydrophobic** (water-hating) fatty acid tails. The heads face the watery fluid inside and outside the cell; the tails face each other in the middle.
- **Proteins** are scattered through it. Some go all the way through (**channel** and **carrier** proteins), some sit on the surface.
- **Glycoproteins** and **glycolipids** (with carbohydrate chains on the outside) act as receptors and for cell recognition.
- **Cholesterol** sits between the phospholipids, regulating how fluid the membrane is.

**Fluid**: the phospholipids and proteins can move about within the layer. **Mosaic**: the proteins are scattered through it like tiles in a mosaic.

### How the model came about
Models are **interpretations of data**, and they change when new data doesn't fit.
- An earlier model (Davson and Danielli, 1935) had the phospholipid bilayer **sandwiched** between two layers of protein.
- New evidence didn't fit: **freeze-fracture electron micrographs** showed proteins _inside_ the bilayer; many membrane proteins were found to have water-hating regions that would sit in the middle; and when a mouse cell and a human cell were **fused**, their membrane proteins **mixed** within minutes, so the membrane must be fluid.
- In 1972, Singer and Nicolson proposed the **fluid mosaic model** to explain all of this.

:::exam Questions on models
Say what the old model proposed, what new evidence it couldn't explain, and how the new model accounts for it. That's how science works: models are tested, and replaced when the data demands it.
:::
`,
    "9BN0/2.3": String.raw`
:::key Osmosis
The net movement of **free water molecules** from a region of **higher concentration of free water molecules** to a region of **lower concentration of free water molecules**, through a **partially permeable membrane**.
:::

Why "free"? Water molecules cluster round dissolved solute molecules (they're polar, 1.2), and those water molecules aren't free to move. So the **more solute**, the **fewer free water molecules**.

- Water moves by osmosis **towards the more concentrated solution** (fewer free water molecules there).
- An animal cell put in pure water takes in water and can **burst**; in a concentrated solution it loses water and **shrinks**.

:::choose
A cell with cytoplasm of a lower solute concentration than the solution around it. What happens?
[ ] Water moves in by osmosis
[x] Water moves out by osmosis
[ ] Nothing: osmosis only happens in pure water
[ ] Solute moves out until the concentrations are equal
---
The outside has more solute, so fewer free water molecules. There are more free water molecules inside, so the net movement is out of the cell.
:::

:::mistake Using "water potential"
You don't need water potential in this topic. Explain it in terms of the **concentration of free water molecules**, as above.
:::
`,
    "9BN0/2.4": String.raw`
| | Passive or active? | Direction | Membrane proteins | Moves |
|---|---|---|---|---|
| **Diffusion** | passive | down the concentration gradient | none: straight through the bilayer | small, non-polar molecules: $\ce{O2}$, $\ce{CO2}$ |
| **Facilitated diffusion** | passive | down the gradient | **channel** or **carrier** proteins | ions and polar molecules, e.g. glucose |
| **Active transport** | active (uses **ATP**) | **against** the gradient | **carrier** proteins (pumps) | e.g. ions in plant root hair cells |
| **Endocytosis** | active | into the cell | none: the membrane wraps round | large particles, e.g. bacteria |
| **Exocytosis** | active | out of the cell | none: vesicles fuse with the membrane | e.g. enzymes, hormones |

### Channel and carrier proteins
- **Channel proteins** form water-filled pores that specific ions can pass through. Some can be opened and closed (gated).
- **Carrier proteins** bind a specific molecule, **change shape**, and release it on the other side.

### ATP: the immediate energy source
In active transport, **ATP is hydrolysed** to **ADP and phosphate**, releasing energy. The phosphate attaches to the carrier protein and makes it change shape, moving the molecule across. ATP is made in respiration.

:::tip The one-word giveaway
"Against the concentration gradient" means active transport: it needs ATP and a carrier protein. "Passive" means no ATP is used.
:::

:::choose
Glucose enters a cell down its concentration gradient through a carrier protein. What is this?
[ ] Diffusion
[x] Facilitated diffusion
[ ] Active transport
[ ] Endocytosis
---
Down the gradient (passive), but it needs a membrane protein because glucose is too large and polar to cross the bilayer: facilitated diffusion.
:::
`,
    "9BN0/2.5": String.raw`
### Nucleotides
Each nucleotide is three parts:
- a **pentose sugar**: **deoxyribose** in DNA, **ribose** in RNA;
- a **phosphate** group;
- a nitrogen-containing **base**: adenine (A), guanine (G), cytosine (C), and **thymine (T)** in DNA or **uracil (U)** in RNA.

Nucleotides join by **condensation** reactions between the phosphate of one and the sugar of the next: **phosphodiester bonds**, making a **sugar–phosphate backbone**. That's a **polynucleotide**.

### The double helix
DNA is **two** polynucleotide strands, running in opposite directions (antiparallel), twisted into a **double helix**.
- The bases point inwards and pair up by **complementary base pairing**: **A with T**, **C with G**.
- The pairs are held by **hydrogen bonds**: two between A and T, three between C and G.
- A large base always pairs with a small one, so the helix is the same width all along.

| | DNA | RNA |
|---|---|---|
| Sugar | deoxyribose | ribose |
| Bases | A, T, C, G | A, **U**, C, G |
| Strands | two (double helix) | one |
| Length | very long | shorter |

:::check {"kind":"number","value":30,"sf":2}
A DNA molecule has 20% of its bases as adenine. What percentage are cytosine?
---
A = T = 20%, so A + T = 40%. That leaves 60% for C + G, and C = G, so C = **30%**.
:::
`,
    "9BN0/2.6": String.raw`
:::widget transcribe {}
Type or edit a DNA template strand. Watch it transcribed into mRNA, then translated, codon by codon, into a chain of amino acids.
:::

### Transcription (in the nucleus)
1. The DNA double helix **unwinds** in the region of the gene, and the hydrogen bonds between the strands break.
2. One strand is used as the **template** (the **antisense** strand).
3. Free **RNA nucleotides** pair with the template's bases by complementary base pairing (with **U** opposite A).
4. **RNA polymerase** joins them together into a strand of **messenger RNA (mRNA)**.
5. The mRNA leaves the nucleus through a **nuclear pore**.

The mRNA has the same base sequence as the **other** (coding, sense) strand, except U instead of T.

### Translation (at a ribosome)
1. The mRNA attaches to a **ribosome**. Translation begins at a **start codon** (AUG).
2. A **transfer RNA (tRNA)** molecule with the complementary **anticodon** brings the matching **amino acid**.
3. A second tRNA brings the next amino acid; a **peptide bond** forms between them.
4. The ribosome moves along one codon; the first tRNA leaves to collect another amino acid.
5. This repeats until a **stop codon**, which has no tRNA: the polypeptide is released.

:::remember Codon and anticodon
**Codons** are on **mRNA**. **Anticodons** are on **tRNA**. The template strand of DNA is complementary to the mRNA.
:::

:::mistake Muddled strands
The mRNA is complementary to the **template** (antisense) strand, and so has the same sequence as the coding strand (with U for T). Writing T in an mRNA sequence costs the mark.
:::
`,
    "9BN0/2.7": String.raw`
The genetic code is:

- **Triplet**: three bases (a **codon**) code for one amino acid.
- **Non-overlapping**: each base is part of only one codon; the code is read three at a time, in order.
- **Degenerate**: most amino acids have **more than one** codon (64 codons, 20 amino acids).

Some codons don't code for an amino acid: they're **stop codons** (UAA, UAG, UGA). The **start codon** AUG also codes for methionine.

:::tip Why "degenerate" matters
Because several codons mean the same amino acid, some mutations that change one base have **no effect** on the protein (a "silent" mutation). Try one in the transcription widget above.
:::

:::check {"kind":"number","value":64,"sf":2}
How many different codons are possible with four bases, three at a time?
---
$4 \times 4 \times 4 = 4^3 = 64$. That's more than enough for 20 amino acids, which is why the code is degenerate.
:::
`,
    "9BN0/2.8": String.raw`
:::key Gene
A **sequence of bases on a DNA molecule** that **codes for a sequence of amino acids** in a **polypeptide** chain.
:::

The order of bases decides the order of amino acids, which decides the polypeptide's shape and so what it does (2.9).
`,
    "9BN0/2.9": String.raw`
### Amino acids
Every amino acid has a central carbon attached to:
- an **amine group**, $\ce{-NH2}$,
- a **carboxyl group**, $\ce{-COOH}$,
- a hydrogen atom,
- an **R group**, which is different in each of the 20 amino acids.

### Peptide bonds
Two amino acids join by a **condensation** reaction between the carboxyl group of one and the amine group of the next: a **peptide bond** forms and **water** is released. Many make a **polypeptide**. Hydrolysis breaks them.

:::widget condensation {"type": "peptide"}
Join two amino acids into a dipeptide.
:::

### From sequence to shape
| Level | What it is | Held by |
|---|---|---|
| **Primary** | the sequence of amino acids | peptide bonds |
| **Secondary** | coiling into an **α-helix** or folding into a **β-pleated sheet** | hydrogen bonds |
| **Tertiary** | further folding into a precise 3D shape | hydrogen bonds, **ionic bonds**, **disulfide bridges**, hydrophobic and hydrophilic interactions between R groups |
| **Quaternary** | more than one polypeptide chain together (sometimes with a non-protein group) | the same bonds |

The **primary structure decides everything else**: the R groups' positions decide where the bonds form, so the sequence decides the 3D shape, and the shape decides the function. Change one amino acid and the shape can change.

### Globular and fibrous proteins
| | Globular, e.g. haemoglobin | Fibrous, e.g. collagen |
|---|---|---|
| Shape | compact, round | long strands |
| Solubility | soluble: hydrophilic R groups on the outside | insoluble |
| Role | metabolic (enzymes, transport) | structural |

**Haemoglobin**: four polypeptide chains (two α, two β), each with a **haem** group containing **iron** that binds oxygen. Soluble, so it can be carried in red blood cells.

**Collagen**: three polypeptide chains wound into a **triple helix**, held by hydrogen bonds; every third amino acid is the small glycine, letting them wind tightly. Many molecules are **cross-linked** into fibres, giving great **strength** (in tendons, skin and artery walls) without stretching.
`,
    "9BN0/2.10": String.raw`
Enzymes are **biological catalysts**: globular proteins that speed up reactions without being used up. They work by **lowering the activation energy**.

:::widget energy-profile {"dH": -50, "Ea": 140}
Add the "catalyst": that's what an enzyme does. The products are the same; the barrier is lower.
:::

### Mechanism and specificity
- Each enzyme has an **active site** with a specific 3D shape, set by its **tertiary structure**.
- Only a substrate with a **complementary shape** fits: so each enzyme is **specific** to one reaction.
- They form an **enzyme–substrate complex**. In the **induced fit** model, the active site changes shape slightly as the substrate binds, putting strain on its bonds and lowering the activation energy.
- The products are released and the enzyme is free to act again.

:::tip Lock and key vs induced fit
Lock and key: a rigid active site exactly matching the substrate. Induced fit (the current model): the active site **moulds** around the substrate as it binds. Induced fit explains better how the strain on bonds lowers the activation energy.
:::

### Where they work
- **Intracellular** enzymes act **inside** the cell that made them (e.g. DNA polymerase, enzymes of respiration).
- **Extracellular** enzymes are **secreted** and act **outside** the cell (e.g. digestive enzymes like amylase and trypsin).

:::widget lab-enzymes {}
The temperature practical: measure rates, find the optimum, and work out Q10.
:::
`,
    "9BN0/2.11": String.raw`
### Semi-conservative replication
1. **DNA helicase** unwinds the double helix and breaks the hydrogen bonds between the bases.
2. Each strand acts as a **template**.
3. Free **DNA nucleotides** pair with the exposed bases by complementary base pairing.
4. **DNA polymerase** joins the nucleotides, forming phosphodiester bonds in the new strand.
5. Each new DNA molecule has **one original strand and one new strand**: semi-conservative.

### Meselson and Stahl
:::widget replication {}
Choose a model of replication and see the bands it predicts. Then compare with what Meselson and Stahl actually found.
:::

1. Bacteria were grown for many generations in **heavy nitrogen ($^{15}$N)**, so all their DNA was heavy.
2. They were moved to **light nitrogen ($^{14}$N)**, and DNA was extracted after each generation and **centrifuged**: heavier DNA settles lower.
3. **After one generation**: a single band of **intermediate** density. That rules out **conservative** replication (which would give one heavy and one light band).
4. **After two generations**: two bands, **intermediate and light**. That rules out **dispersive** replication (which would give one band, getting lighter).
5. Only **semi-conservative** replication fits both results.

:::exam Explaining each result
Say what each model **predicts** for that generation, and which prediction the result **refutes**. One generation kills conservative; two generations kills dispersive.
:::
`,
    "9BN0/2.12": String.raw`
### Mutations
A **mutation** is a change in the base sequence of DNA. Errors in **DNA replication** are one cause.

| Mutation | What happens | Effect on the protein |
|---|---|---|
| **Substitution** | one base swapped for another | changes one codon: possibly no change (the code is degenerate), one different amino acid, or a stop codon |
| **Insertion** or **deletion** | a base added or lost | a **frameshift**: every codon after it is read differently, so usually a very different, non-functional protein |

:::tip See it happen
Use the transcription widget in 2.6: change one base, then delete one, and compare the amino acid chains.
:::

### Cystic fibrosis
CF is caused by **recessive** mutations of the gene for the **CFTR protein**, a channel that moves **chloride ions** out of epithelial cells. There are **many** possible mutations of this gene. The most common deletes three bases, so the protein is missing one amino acid (phenylalanine), misfolds, and is broken down before it reaches the membrane.
`,
    "9BN0/2.13": String.raw`
| Term | Meaning |
|---|---|
| **Gene** | a sequence of DNA bases coding for a polypeptide |
| **Allele** | a different version of the same gene |
| **Genotype** | the alleles an organism has, e.g. $Ff$ |
| **Phenotype** | its observable characteristics (from its genotype and environment) |
| **Dominant** | always shows in the phenotype when present (capital letter) |
| **Recessive** | only shows when there are two copies (lower-case letter) |
| **Homozygous** | two identical alleles, $FF$ or $ff$ |
| **Heterozygous** | two different alleles, $Ff$ |
| **Incomplete dominance** | neither allele fully dominant: the heterozygote has an intermediate phenotype (e.g. red × white snapdragons give pink) |

### Monohybrid crosses
:::widget punnett {}
Choose the parents' genotypes, and see the offspring's genotypes, phenotypes and ratios.
:::

- Two heterozygotes, $Ff \times Ff$: genotypes $1\,FF : 2\,Ff : 1\,ff$, phenotypes **3 : 1**.
- Heterozygote and homozygous recessive, $Ff \times ff$: **1 : 1**.

### Pedigree diagrams
Squares are males, circles females; shaded means affected. If two **unaffected** parents have an **affected** child, the condition is **recessive**, and both parents must be **carriers** (heterozygous).

:::check {"kind":"number","value":0.25,"sf":2}
Two parents are both carriers of cystic fibrosis ($Ff$). What is the probability that their child will have CF? (Give it as a decimal.)
---
$Ff \times Ff$ gives $FF$, $Ff$, $fF$, $ff$: one in four is $ff$, so $0.25$ (25%), for each child.
:::

:::mistake Ratios aren't promises
A 3 : 1 ratio is a probability for each child, not a guarantee about a family of four.
:::
`,
    "9BN0/2.14": String.raw`
The faulty CFTR protein means **chloride ions aren't moved out** of epithelial cells. So less water follows them out by osmosis, and the **mucus** on those surfaces is **thick and sticky**.

| System | What the thick mucus does |
|---|---|
| **Gas exchange** | blocks bronchioles; the cilia can't clear it, so bacteria are trapped and **lung infections** are common; fewer alveoli are ventilated, so less surface for gas exchange and **less oxygen** reaches the blood |
| **Digestive** | blocks the **pancreatic duct**, so **digestive enzymes** can't reach the small intestine: food isn't fully digested or absorbed, and people struggle to gain weight. The pancreas can be damaged (sometimes causing diabetes) |
| **Reproductive** | men: the **vas deferens** may be blocked or missing, so sperm can't get out; women: thick **cervical mucus** stops sperm reaching the egg. Fertility is reduced |

:::exam Linking it up
Go from the protein to the symptom in steps: faulty CFTR → Cl⁻ not secreted → less water leaves by osmosis → thick mucus → (blocks what) → (so what).
:::
`,
    "9BN0/2.15": String.raw`
### Kinds of genetic screening
- **Carrier testing**: finds out if someone is **heterozygous** for a recessive allele (e.g. with CF in the family), so they know the chance of passing it on.
- **Pre-implantation genetic diagnosis (PGD)**: embryos made by IVF are tested by removing one cell, and only those without the allele are put into the uterus.
- **Prenatal testing**: testing a fetus during pregnancy.

| | Amniocentesis | Chorionic villus sampling (CVS) |
|---|---|---|
| Sample | amniotic fluid (containing fetal cells), through the abdomen | a small piece of the placenta (chorionic villi) |
| When | about 15 to 20 weeks | about 10 to 13 weeks |
| Risk of miscarriage | about 0.5 to 1% | slightly higher, about 1 to 2% |
| Advantage | lower risk | earlier result |

### The implications of prenatal screening
- Parents may face a decision about **ending the pregnancy**.
- A result lets them **prepare** for a child with the condition.
- The procedure carries a risk of **miscarriage**, even for a healthy fetus.
- Results can be **wrong** (false positives or negatives), and waiting causes anxiety.
`,
    "9BN0/2.16": String.raw`
Genetic screening raises hard questions. In an exam, show **more than one viewpoint**.

| Issue | Points people raise |
|---|---|
| Ending a pregnancy | some believe an embryo or fetus has a **right to life** from conception; others put the **parents' choice** first |
| PGD | discarding embryos; fears of "**designer babies**" chosen for other traits |
| Who knows the result | **confidentiality**: could insurers or employers discriminate? |
| The right not to know | a test may reveal things a person didn't want to know, or about relatives |
| Fairness | access and cost; and the view that screening implies some lives are less valuable |

### Ethical frameworks
- **Rights and duties**: some actions are right or wrong in themselves (e.g. a right to life), whatever the outcome.
- **Utilitarian**: the right choice gives the greatest good for the greatest number (e.g. preventing suffering).
- **Autonomy**: people should make informed choices about their own lives and bodies.
- **Virtue ethics**: what would a good, wise person do?

:::exam Structure
Name the issue, give an argument **for** and **against**, say which **framework** each comes from, and reach a balanced conclusion.
:::
`,
  },
};

export default notes;
