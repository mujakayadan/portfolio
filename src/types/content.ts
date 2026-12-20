export interface CitationItem {
  number: number;
  key: string;
  authors: string;
  title: string;
  venue: string;
  year: string;
  url?: string;
}

export interface TocHeading {
  id: string;
  text: string;
  level: 2 | 3;
}

export interface PaperLanguageVariant {
  lang: "en" | "tr";
  label: string;
  title: string;
  subtitle?: string;
  abstract: string;
  markdown: string;
  headings: TocHeading[];
  readingTimeMinutes: number;
  pdfUrl?: string;
}

export interface PublicationEntry {
  slug: string;
  kind: "paper" | "engineering";
  date: string;
  updatedAt?: string;
  revision?: string;
  authors: string[];
  tags: string[];
  repoUrl?: string;
  doi?: string;
  bibtex?: string;
  citations: CitationItem[];
  defaultLang: "en" | "tr";
  variants: Partial<Record<"en" | "tr", PaperLanguageVariant>>;
}
