import { importedPapers } from "../generated/papers";
import { chatbotPost } from "../posts/chatbot";
import { residualStudiesPost } from "../posts/residual-studies";
import type { PublicationEntry } from "../types/content";
import type { PopularArticleItem } from "../types/yarba";

export const allPublications: PublicationEntry[] = [
  ...importedPapers,
  residualStudiesPost,
  chatbotPost,
];

export const sortPublicationsByEngagement = (
  publications: readonly PublicationEntry[],
  popularMap: ReadonlyMap<string, PopularArticleItem>,
): PublicationEntry[] =>
  [...publications].sort((a, b) => {
    const aStats = popularMap.get(a.slug);
    const bStats = popularMap.get(b.slug);
    const scoreDiff = (bStats?.score ?? 0) - (aStats?.score ?? 0);
    if (scoreDiff !== 0) return scoreDiff;
    return (bStats?.views ?? 0) - (aStats?.views ?? 0);
  });

export const getDetailPath = (item: PublicationEntry): string =>
  item.kind === "paper" ? `/papers/${item.slug}` : `/posts/${item.slug}`;

export const getEntryTitle = (
  item: PublicationEntry,
  preferredLang: "en" | "tr" = item.defaultLang,
): string => {
  const variant =
    item.variants[preferredLang] ??
    item.variants[item.defaultLang] ??
    item.variants.en ??
    item.variants.tr;
  return variant?.title ?? item.slug;
};
