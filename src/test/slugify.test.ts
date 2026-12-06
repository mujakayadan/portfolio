import { describe, expect, it } from "vitest";

import { slugify } from "../utils/slugify";

describe("slugify", () => {
  it("converts project names into lowercase kebab-case slugs", () => {
    expect(slugify("Wildlife Detector")).toBe("wildlife-detector");
    expect(slugify("  EnvMasker: Privacy & AI!  ")).toBe("envmasker-privacy-ai");
    expect(slugify("RF_Energy---Harvesting")).toBe("rf-energy-harvesting");
  });
});
