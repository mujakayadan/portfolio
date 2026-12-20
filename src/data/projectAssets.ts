export interface ProjectAsset {
  src: string;
}

interface ProjectAssetRule {
  keywords: readonly string[];
  asset: ProjectAsset;
}

const DEFAULT_PROJECT_ASSET: ProjectAsset = {
  src: "/projects/default-system.svg",
};

const PROJECT_ASSET_RULES: readonly ProjectAssetRule[] = [
  {
    keywords: ["yarba", "resume", "portfolio"],
    asset: {
      src: "/projects/yarba.svg",
    },
  },
  {
    keywords: ["genoformer", "genomic", "genome", "cross-chip", "dna"],
    asset: {
      src: "/projects/genoformer.svg",
    },
  },
  {
    keywords: ["wildlife", "fairfield", "yolov8", "yolo", "bytetrack"],
    asset: {
      src: "/projects/fairfield-wildlife.svg",
    },
  },
  {
    keywords: ["rectenna", "greinacher", "energy harvest", "harvester", "2.45", "rf "],
    asset: {
      src: "/projects/rf-energy-harvesting.svg",
    },
  },
  {
    keywords: ["egg", "sexing", "incubation", "morphology", "ovo"],
    asset: {
      src: "/projects/egg-sexing.svg",
    },
  },
  {
    keywords: ["foliation", "orbifold", "brane", "5d", "11d", "spacetime"],
    asset: {
      src: "/projects/foliation-physics.svg",
    },
  },
  {
    keywords: ["monarchy", "democracy", "governance", "causal", "random forest", "regime"],
    asset: {
      src: "/projects/monarchy-vs-democracy.svg",
    },
  },
];

export function getProjectAsset(projectName: string): ProjectAsset {
  const normalized = projectName.trim().toLowerCase();
  if (!normalized) {
    return DEFAULT_PROJECT_ASSET;
  }

  for (const rule of PROJECT_ASSET_RULES) {
    if (rule.keywords.some((keyword) => normalized.includes(keyword))) {
      return rule.asset;
    }
  }

  return DEFAULT_PROJECT_ASSET;
}
