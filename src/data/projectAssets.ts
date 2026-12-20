export interface ProjectAsset {
  src: string;
  alt: string;
  accent: string;
  codeTag: string;
}

interface ProjectAssetRule {
  keywords: readonly string[];
  asset: ProjectAsset;
}

const DEFAULT_PROJECT_ASSET: ProjectAsset = {
  src: "/projects/default-system.svg",
  alt: "Systems architecture and distributed compute graph schematic",
  accent: "#00E5FF",
  codeTag: "SYS://ARCH.TOPOLOGY",
};

const PROJECT_ASSET_RULES: readonly ProjectAssetRule[] = [
  {
    keywords: ["yarba", "resume", "portfolio"],
    asset: {
      src: "/projects/yarba.svg",
      alt: "Yarba distributed AI resume and portfolio pipeline schematic",
      accent: "#00E5FF",
      codeTag: "SYS://YARBA.PIPELINE",
    },
  },
  {
    keywords: ["genoformer", "genomic", "genome", "cross-chip", "dna"],
    asset: {
      src: "/projects/genoformer.svg",
      alt: "Genoformer cross-chip genomic transformer schematic with DNA helix and attention arcs",
      accent: "#8B5CF6",
      codeTag: "BIO://GENOFORMER.XCHIP",
    },
  },
  {
    keywords: ["wildlife", "fairfield", "yolov8", "yolo", "bytetrack"],
    asset: {
      src: "/projects/fairfield-wildlife.svg",
      alt: "Fairfield Wildlife edge YOLOv8 and ByteTrack radar tracking schematic",
      accent: "#10B981",
      codeTag: "EDGE://WILDLIFE.RADAR",
    },
  },
  {
    keywords: ["rectenna", "greinacher", "energy harvest", "harvester", "2.45", "rf "],
    asset: {
      src: "/projects/rf-energy-harvesting.svg",
      alt: "2.45 GHz rectenna and Greinacher RF energy harvester radiation and circuit schematic",
      accent: "#F59E0B",
      codeTag: "RF://RECTENNA.2450MHZ",
    },
  },
  {
    keywords: ["egg", "sexing", "incubation", "morphology", "ovo"],
    asset: {
      src: "/projects/egg-sexing.svg",
      alt: "Pre-incubation egg morphology ellipsoid metrology and CNN sorter schematic",
      accent: "#00E5FF",
      codeTag: "CV://OVO.MORPH.CNN",
    },
  },
  {
    keywords: ["foliation", "orbifold", "brane", "5d", "11d", "spacetime"],
    asset: {
      src: "/projects/foliation-physics.svg",
      alt: "5D and 11D static foliation warped brane lattice and orbifold geometry schematic",
      accent: "#8B5CF6",
      codeTag: "GR://FOLIATION.5D-11D",
    },
  },
  {
    keywords: ["monarchy", "democracy", "governance", "causal", "random forest", "regime"],
    asset: {
      src: "/projects/monarchy-vs-democracy.svg",
      alt: "Comparative governance random forest ensemble and causal inference DAG schematic",
      accent: "#10B981",
      codeTag: "POL://CAUSAL.FOREST",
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
