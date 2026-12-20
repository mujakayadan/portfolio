import type { YarbaEducation } from "../../types/yarba";

export function EducationSection({ education }: { education: YarbaEducation[] }) {
  if (!education.length) return null;
  return (
    <div className="space-y-5">
      <h2>Education</h2>
      {education.map((edu) => {
        const heading = (
          <>
            <span className="block text-sm font-mono text-[#65eee1]">{edu.time}</span>
            <strong className="block text-lg font-semibold my-1">
              {[edu.degree_type, edu.degree].filter(Boolean).join(" ")}
            </strong>
            <span className="text-slate-300 text-sm">{edu.university_name}</span>
            <span className="block text-slate-400 text-sm">
              {[edu.location, edu.gpa && `GPA ${edu.gpa}`].filter(Boolean).join(" · ")}
            </span>
          </>
        );
        return (
          <article
            className="border-t border-white/15"
            key={edu.university_name + edu.degree + edu.time}
          >
            {edu.transcript.length ? (
              <details>
                <summary>{heading}</summary>
                <p className="text-sm text-slate-300 leading-relaxed">
                  {edu.transcript.join(", ")}
                </p>
              </details>
            ) : (
              <div className="py-4">{heading}</div>
            )}
          </article>
        );
      })}
    </div>
  );
}
