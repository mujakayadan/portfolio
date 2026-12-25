import { importedPapers } from "../generated/papers";
import { chatbotPost } from "../posts/chatbot";
import { residualStudiesPost } from "../posts/residual-studies";
import type { PublicationEntry } from "../types/content";

export const allPublications: PublicationEntry[] = [
  ...importedPapers,
  residualStudiesPost,
  chatbotPost,
];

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
