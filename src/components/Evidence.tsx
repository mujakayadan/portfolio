import type { YarbaWorkExperience } from "../types/yarba";

interface Props {
  jobs: YarbaWorkExperience[];
  projects: number;
  papers: number;
}
export function Evidence({ jobs, projects, papers }: Props) {
  const results = jobs.flatMap((job, index) => {
    const text = job.responsibilities.join(" ");
    const score = text.match(/activation PR-AUC from ([\d.]+) to (\d+\.\d+)/i);
    const detection = text.match(/object detection from ([\d.]+)%.*?to ([\d.]+)%/i);
    const team = text.match(/Led a (\w+)-engineer team/i);
    const item = score
      ? {
          label: "Activation PR-AUC",
          value: score[1] + " → " + score[2],
          note: "LightGBM · rolling time windows",
          ratio: Number(score[1]) / Number(score[2]),
        }
      : detection
        ? {
            label: "Object detection",
            value: detection[1] + "% → " + detection[2] + "%",
            note: "Cross-modal distillation · YOLO",
            ratio: Number(detection[1]) / Number(detection[2]),
          }
        : team
          ? {
              label: "Engineering leadership",
              value: team[1] === "five" ? "5 engineers" : team[1] + " engineers",
              note: "Distributed product team · release ownership",
              ratio: 0,
            }
          : null;
    return item ? [{ ...item, company: job.company, index }] : [];
  });
  return (
    <aside className="evidence" aria-label="Engineering results">
      <div className="readout">
        <span>◉ &nbsp; YARBA / PROFILE</span>
        <span>MK—01</span>
      </div>
      {results.length ? (
        results.map((r) => (
          <a href={`#job-${r.index}`} key={r.company}>
            <div>
              {r.company} <span> / {r.label}</span> <i>↘</i>
            </div>
            <strong>{r.value}</strong>
            {r.ratio > 0 && (
              <div className="meter" aria-hidden="true">
                <span style={{ width: `${r.ratio * 100}%` }} />
              </div>
            )}
            <small>{r.note}</small>
          </a>
        ))
      ) : (
        <img src="/logo.webp" alt="Muja's owl logo" width={215} height={215} />
      )}
      <div className="readout">
        <a href="#experience">{jobs.length} roles</a>
        <a href="#projects">{projects} projects</a>
        <a href="/papers">{papers} papers</a>
      </div>
    </aside>
  );
}
