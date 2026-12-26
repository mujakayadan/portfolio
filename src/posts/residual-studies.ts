import type { PublicationEntry } from "../types/content";

export const residualStudiesPost: PublicationEntry = {
  slug: "how-long-does-an-optimizer-step-help",
  kind: "engineering",
  date: "2026-12-25",
  authors: ["Muja Kayadan"],
  tags: ["AdamW", "Optimization", "Lean 4", "PyTorch"],
  repoUrl: "https://github.com/mujakayadan/physics-informed-optimization-geometry",
  citations: [],
  defaultLang: "en",
  variants: {
    en: {
      lang: "en",
      label: "English",
      title: "How long does a better optimizer step stay better?",
      abstract:
        "I copied a training run, changed one update and gave both models the same future batches. A correction that helped after three steps often lost its advantage by step twelve. Six studies trace where the signal goes.",
      markdown: `A training step can leave the current batch's predicted loss change untouched and still change what the model learns. I wanted to know whether I could use that freedom to help examples the optimizer hadn't seen.

My first clue was a surprisingly large number. At one interface of a small CIFAR-10 network, roughly **79% of the squared AdamW movement** was perpendicular to both the batch gradient and a known weight-rescaling direction. That percentage describes one part of one network. It says nothing about how much useful learning is available there.

## One change, two futures

I copied the weights, optimizer moments and normalization buffers. I changed one step in one copy. Then both copies saw the same future examples with the same augmentations.

I used another training batch to predict which copy would do better. Only after the decision did I check separate validation examples. Across 300 CIFAR-10 decisions, the forecast picked the right answer 243 times at step three. By step twelve it was right 146 times.

When a change passed the screen and helped at step three, it still helped at step twelve in **70 of 137** cases. A good short forecast was a surprisingly weak guide to what lasted.

## Trying a turn in either direction

I borrowed two ideas from my [magnetic and foliation work](https://doi.org/10.5281/zenodo.25536964). A magnetic rotation lets me turn an update without changing its length. A smooth scaling function called a lapse makes the turn smaller when the auxiliary gradient is large compared with the main one.

I tested two opposite turns and kept the ordinary AdamW step as a third option. Each turn had to improve a separate training batch after both three and twelve updates. The test I cared about most came later, on validation examples at step 24.

On CIFAR-10, 40 of the 125 turns that passed both screens helped at all three checks. With only the first screen, 43 of 207 did. That is **32.0% versus 20.8% among accepted turns**. Both rules had the same 300 chances. The stricter screen saved me from taking many turns, but it also missed some that worked. I ended up with three fewer lasting wins.

A second warning came from the turns that looked good at both earlier checks on validation examples. Only 40 of those 85 were still helping at step 24.

## What I would run

I would use gradient averaging for these two training budgets. Over ten paired CIFAR-10 runs per method, the two-horizon policy reached 86.368% accuracy, AdamW reached 86.313% and averaging reached 86.689%. The small advantage over AdamW was uncertain. Training and scoring took 35.54 seconds per run on my RTX 5070, compared with 19.70 for AdamW and 24.78 for averaging. The extra validation audit took another 17.84 seconds.

On Fashion-MNIST, the stricter rule beat AdamW by 0.072 percentage points. Averaging still had the highest mean accuracy. I tested a single rotation construction and one scaling rule, so this experiment cannot separate what each contributed.

The Lean proofs make a useful distinction. I can prove that the turn preserves the current batch's first-order loss change. To guarantee a later benefit, I also need a bound on how much the measured benefit can drift. Training gave me a way to measure that drift after the fact. Predicting it ahead of time remains open.

## Read the experiments

1. [Orbital optimization](/papers/orbital-optimization-geometry/) tests angular momentum against ordinary optimizer baselines.
2. [Symmetry-aware decomposition](/papers/symmetry-aware-residuals/) separates rescaling, descent and residual movement.
3. [Cross-minibatch steering](/papers/cross-minibatch-residual-steering/) uses a second batch to suggest a direction.
4. [Temporal agreement](/papers/temporal-residual-steering/) asks whether history tells us when to act.
5. [Continuation-aware steering](/papers/continuation-aware-steering/) tests short forecasts on held-out examples.
6. [Residual stability](/papers/residual-stability/) tests opposite turns and a longer horizon.

The [repository](https://github.com/mujakayadan/physics-informed-optimization-geometry) includes the training scripts, per-seed results and Lean proofs. Start with the paired tables if you want to check the comparisons.`,
      headings: [
        { id: "one-change-two-futures", text: "One change, two futures", level: 2 },
        {
          id: "trying-a-turn-in-either-direction",
          text: "Trying a turn in either direction",
          level: 2,
        },
        { id: "what-i-would-run", text: "What I would run", level: 2 },
        { id: "read-the-experiments", text: "Read the experiments", level: 2 },
      ],
      readingTimeMinutes: 3,
    },
  },
};
