import type { APIRoute } from "astro";
import sharp from "sharp";
import { allPublications, getDetailPath } from "../../data/publications";
import { publicationPreview } from "../../lib/discovery";

export function getStaticPaths() {
  return [
    ["home", "Engineering", "AI agents and computer vision"],
    ["papers", "Research", "Research and engineering"],
    ["arcade", "CS Arcade", "Play with algorithms"],
    ["system", "Architecture", "How this site works"],
    ...allPublications.map((entry) => [
      getDetailPath(entry).slice(1),
      entry.kind === "paper" ? "Research" : "Engineering",
      publicationPreview(entry).headline,
    ]),
  ].map(([path, section, headline]) => ({ params: { path }, props: { section, headline } }));
}

export const GET: APIRoute = async ({ props }) => {
  const { section, headline } = props as { section: string; headline: string };
  const lines: string[] = [];
  for (const word of headline.split(/\s+/)) {
    const last = lines.at(-1);
    if (last && last.length + word.length < 24) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  const font = Math.min(
    68,
    Math.floor(304 / lines.length),
    Math.floor(1150 / Math.max(...lines.map((line) => line.length))),
  );
  const safe = (s: string) =>
    s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
  const strokes = Array.from(
    { length: 24 },
    (_, i) =>
      `<path d="M 824 ${560 - i * 9} Q ${880 + i * 10} ${80 + i * 12} 1270 ${160 + i * 13}" fill="none" stroke="#55dfcf" stroke-width="2" opacity="${0.3 + i / 40}"/>`,
  ).join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">
 <rect width="1200" height="630" fill="#091528"/>${strokes}
 <g font-family="sans-serif" fill="#f2f6ff">
 <text x="68" y="91" font-size="24" fill="#55dfcf" letter-spacing="4">${safe(section.toUpperCase())}</text>
 ${lines.map((line, i) => `<text x="64" y="${320 + (i - (lines.length - 1) / 2) * font * 1.17}" font-weight="bold" font-size="${font}">${safe(line)}</text>`).join("")}
 <path d="M68 504 H750" stroke="#485971"/>
 <text x="68" y="565" font-size="30">Muja Kayadan</text>
 <text x="735" y="565" text-anchor="end" font-size="24" fill="#adbbd4">mujakayadan.com</text></g></svg>`;
  const png = await sharp(Buffer.from(svg)).png().toBuffer();
  return new Response(new Uint8Array(png), { headers: { "Content-Type": "image/png" } });
};
