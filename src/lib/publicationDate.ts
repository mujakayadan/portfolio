export interface DatedPublication {
  date: string;
  updatedAt?: string;
}

const ISO_DAY = /^(\d{4}-\d{2})-\d{2}$/;
const ISO_MONTH = /^\d{4}-\d{2}$/;
const ISO_YEAR = /^\d{4}$/;

/** Display YYYY-MM (dropping the day) while preserving YYYY or non-ISO labels. */
export function formatPublicationDate(value: string): string {
  const trimmed = value.trim();
  const match = ISO_DAY.exec(trimmed);
  return match ? match[1] : trimmed;
}

/** Full-precision YYYY-MM-DD sort key used under the hood for chronological ordering. */
export function publicationSortKey(entry: DatedPublication): string {
  const date = entry.date.trim();
  if (ISO_DAY.test(date)) return date;
  if (ISO_MONTH.test(date)) {
    const updated = entry.updatedAt?.trim();
    if (updated && ISO_DAY.test(updated) && updated.startsWith(`${date}-`)) {
      return updated;
    }
    return `${date}-00`;
  }
  if (ISO_YEAR.test(date)) return `${date}-00-00`;
  return date;
}

export function comparePublicationDatesDesc(a: DatedPublication, b: DatedPublication): number {
  const keyDiff = publicationSortKey(b).localeCompare(publicationSortKey(a));
  if (keyDiff !== 0) return keyDiff;
  return (b.updatedAt ?? "").localeCompare(a.updatedAt ?? "");
}
