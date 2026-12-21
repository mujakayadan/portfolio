import type { YarbaPortfolioContent, YarbaProject } from "../types/yarba";

export interface Writing {
  minutes?: number;
  tags?: string[];
  title: string;
  date: string;
  href: string;
}

export const colors = {
  Work: "#66f4df",
  Education: "#ac96ff",
  Project: "#72b8ff",
  Award: "#ffca71",
  Research: "#ff91bd",
};
export type Kind = keyof typeof colors;
interface Entry {
  kind: Kind;
  title: string;
  date: string;
  subtitle?: string;
  notes?: string[];
  project?: YarbaProject;
  href?: string;
}

// Half-open month intervals. A year is a window of uncertainty for a point
// event and only gets a duration bar if the source actually specifies a range.
function endpoint(value: string) {
  const iso = /^((?:19|20)\d\d)(?:-(0[1-9]|1[0-2])(?:-(0[1-9]|[12]\d|3[01]))?)?$/.exec(value);
  if (iso) {
    const month = Number(iso[2] || 1);
    if (Number(iso[3]) > new Date(Date.UTC(+iso[1], month, 0)).getUTCDate()) return;
    return { start: +iso[1] * 12 + month - 1, width: iso[2] ? 1 : 12, day: Number(iso[3] || 0) };
  }
  const named = /^([a-z]+)\.?,?\s+((?:19|20)\d\d)$/i.exec(value);
  if (!named) return;
  const month =
    "january february march april may june july august september october november december"
      .split(" ")
      .findIndex((m) => named[1].length >= 3 && m.startsWith(named[1].toLowerCase()));
  if (month >= 0) return { start: +named[2] * 12 + month, width: 1, day: 0 };
}
export function interval(label: string, today: Date) {
  const parts = label.trim().split(/\s+(?:-|to)\s+|\s*[–—]\s*|(?<=\d{4})-(?=\d{4}$)/i);
  const first = endpoint(parts[0]);
  if (!first || parts.length > 2) return null;
  const current = /^(present|current|now)$/i.test(parts[1]);
  const last = current
    ? { start: today.getUTCFullYear() * 12 + today.getUTCMonth(), width: 1, day: 0 }
    : parts[1]
      ? endpoint(parts[1])
      : first;
  if (!last || last.start + last.width <= first.start) return null;
  return {
    start: first.start,
    end: last.start + last.width,
    current,
    range: parts.length === 2,
    day: last.day,
    annual: last.width === 12,
  };
}

export function chronology(data: YarbaPortfolioContent, writing: Writing[], today: Date) {
  const entries: Entry[] = [];
  for (const j of data.work_experience)
    entries.push({
      kind: "Work",
      title: j.company,
      subtitle: [j.job_title, j.location].filter(Boolean).join(" · "),
      date: j.time,
      notes: j.responsibilities,
    });
  for (const e of data.education)
    entries.push({
      kind: "Education",
      title: e.university_name,
      subtitle: [e.degree_type, e.degree].filter(Boolean).join(" "),
      date: e.time,
      notes: [
        [e.location, e.gpa && `GPA ${e.gpa}`].filter(Boolean).join(" · "),
        e.transcript.join(", "),
      ].filter(Boolean),
    });
  for (const project of data.projects)
    entries.push({ kind: "Project", title: project.name, date: project.date, project });
  for (const a of data.awards) {
    const suffix = /\(([^()]+)\)\s*$/.exec(a.explanation);
    const date = suffix && interval(suffix[1], today) ? suffix[1] : "";
    entries.push({
      kind: "Award",
      title: a.name,
      date,
      notes: [date ? a.explanation.slice(0, suffix?.index).trim() : a.explanation],
    });
  }
  for (const p of data.publications)
    entries.push({
      kind: "Research",
      title: p.name,
      date: p.time,
      subtitle: p.publisher,
      href: p.link,
    });
  for (const p of writing) {
    if (
      !data.publications.some(
        (pub) => pub.name.trim().toLowerCase() === p.title.trim().toLowerCase(),
      )
    )
      entries.push({ ...p, kind: "Research" });
  }

  const records = entries.map((entry, id) => ({
    ...entry,
    id,
    span: interval(entry.date, today),
    lane: -1,
  }));
  const ends: number[] = [];
  for (const r of records.slice().sort((a, b) => (a.span?.start ?? 0) - (b.span?.start ?? 0))) {
    const span = r.span;
    if (!span?.range) continue;
    const lane = ends.findIndex((end) => end <= span.start);
    r.lane = lane < 0 ? ends.length : lane;
    ends[r.lane] = span.end;
  }
  const rank = (s: ReturnType<typeof interval>) =>
    !s ? -1 : s.current ? Infinity : s.annual ? (s.end - 12) * 32 - 1 : (s.end - 1) * 32 + s.day;
  records.sort((a, b) => rank(b.span) - rank(a.span));
  const dated = records.flatMap((r) => (r.span ? [r.span] : []));
  const first = Math.floor(Math.min(...dated.map((s) => s.start)) / 12);
  const last = Math.floor((Math.max(...dated.map((s) => s.end)) - 1) / 12);
  const years = dated.length ? Array.from({ length: last - first + 1 }, (_, i) => first + i) : [];
  return { records, years, lanes: ends.length };
}
export type RecordItem = ReturnType<typeof chronology>["records"][number];
export function inYear(r: RecordItem, year: number) {
  return !!r.span && r.span.start < (year + 1) * 12 && r.span.end > year * 12;
}
