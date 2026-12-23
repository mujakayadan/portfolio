import { expect, it } from "vitest";
import { allPublications, getDetailPath } from "../data/publications";
import { previewPath, publicationPreview, serializeSchema } from "../lib/discovery";

it("maps each article to a unique image with or without a trailing slash", () => {
  const paths = allPublications.map(getDetailPath);
  expect(new Set(paths.map(previewPath)).size).toBe(paths.length);
  for (const path of paths) expect(previewPath(path)).toBe(previewPath(`${path}/`));
  expect(previewPath("/")).toBe("/social/home.png");
});

it("uses a complete short first sentence for a new paper", () => {
  const entry = { ...allPublications[0], slug: "test-paper" };
  const lang = entry.defaultLang;
  const first = "An example result provides enough context to stand alone.";
  entry.variants = {
    ...entry.variants,
    [lang]: { ...entry.variants[lang], abstract: `${first} Another sentence.` },
  };
  expect(publicationPreview(entry).description).toBe(first);
});

it("keeps article content inside the JSON data block", () => {
  const record = { name: "</script><script>example</script>" };
  const json = serializeSchema(record);
  expect(json).not.toContain("<");
  expect(JSON.parse(json)).toEqual(record);
});
