import { getEntryTitle } from "../data/publications";
import type { PublicationEntry } from "../types/content";

const summaries: Record<string, [string, string]> = {
  "skill-lora-bench": [
    "When should an AI agent skip a tool call?",
    "Compare tool selection, latency and prompt costs across 9,408 traces. See where retrieval helps and where agents struggle to decline a tool call.",
  ],
  "plenum-evidence-exchange": [
    "Does debate improve AI decisions?",
    "Explore how AI committees exchange evidence and when a chair can correct a mistaken majority without debate.",
  ],
  "fairfield-wildlife": [
    "Reviewing wildlife camera events",
    "Follow a wildlife camera pipeline from edge detection and object tracking to a dashboard for human review.",
  ],
  "residual-stability": [
    "Which optimizer corrections keep helping?",
    "Test whether comparing opposite rotations at two points in training identifies changes that still help held-out examples after 24 updates.",
  ],
  "continuation-aware-steering": [
    "How far can an optimizer see ahead?",
    "A three-step forecast classified 81% of held-out gains correctly on CIFAR-10. At twelve steps, accuracy fell to 48.7%.",
  ],
  "temporal-residual-steering": [
    "When should AdamW change direction?",
    "Test whether agreement with earlier gradients can guide the timing of a correction. Gradient averaging won on both image datasets.",
  ],
  "cross-minibatch-residual-steering": [
    "Can another batch guide AdamW?",
    "A second batch can improve immediate validation loss while preserving the first batch's loss derivative. Follow the effect through training.",
  ],
  "symmetry-aware-residuals": [
    "What happens inside an AdamW step?",
    "Separate a scale symmetry, a loss gradient and the remaining motion. Measure how much each changes predictions on unseen images.",
  ],
  "orbital-optimization-geometry": [
    "Angular momentum in neural optimization",
    "Follow optimizer trajectories on synthetic landscapes and test when controlling angular momentum helps or hinders training.",
  ],
  "physics-informed-optimization-geometry": [
    "Geometry for machine learning optimizers",
    "Explore physics-inspired optimization methods through Lean proofs and multi-seed PyTorch experiments.",
  ],
  "egg-sexing-shape-index": [
    "Can egg shape predict chick sex?",
    "Examine how egg shape measurements relate to chick sex in a published study of pre-incubation classification.",
  ],
  "egg-sexing-cnn-sorter": [
    "From egg images to a hardware sorter",
    "Compare image classification with shape measurements and follow the design of a pre-incubation egg sorting prototype.",
  ],
  "cinema-narrative-gnn": [
    "Character graphs in film",
    "Explore a graph model for tracking how relationships between characters evolve over the course of a film.",
  ],
  "crowns-and-ballots": [
    "Crowns and ballots",
    "Compare government systems, freedom and quality of life across 200 countries, with data and methods for examining the associations.",
  ],
  genoformer: [
    "Comparing DNA data across genotyping chips",
    "Explore a model for working with genetic data from different genotyping arrays, including imputation and phasing tasks.",
  ],
  "rf-energy-harvesting": [
    "Harvesting ambient radio energy",
    "Follow the design and simulation of an antenna, rectifier and power management circuit for low-power sensors.",
  ],
  "llm-token-economy": [
    "What if AI inference were a currency?",
    "Explore a proposed economy based on language model inference tokens through a protocol design and economic simulator.",
  ],
  "antarctica-mu-hypothesis": [
    "The legend of Mu",
    "A speculative study asks what evidence could support or rule out a proposed link between Antarctica and the legend of Mu.",
  ],
  "foliation-light-5d-sfed": [
    "Light in five dimensions",
    "Examine the assumptions and testable predictions of a proposed five-dimensional model of electrodynamics.",
  ],
  "foliation-unification-11d": [
    "Exploring higher-dimensional geometry",
    "Explore a theoretical model of higher-dimensional geometry, its assumptions and the open questions it raises.",
  ],
  "virtual-chatbot-assistant": [
    "Building a chat assistant",
    "Walk through an example chat application using the OpenAI Assistants API, from thread creation to displaying a response.",
  ],
};

export function publicationPreview(entry: PublicationEntry) {
  const title = getEntryTitle(entry);
  const [headline, description] = summaries[entry.slug] ?? [
    title,
    entry.variants[entry.defaultLang]?.abstract?.trim().match(/^.{30,165}?[.!?](?=\s|$)/u)?.[0] ??
      title,
  ];
  return { headline, description };
}

export function previewPath(path: string) {
  return `/social/${path.replace(/^\/|\/$/g, "") || "home"}.png`;
}

export function serializeSchema(value: unknown) {
  return JSON.stringify(value).replaceAll("<", "\\u003c");
}
