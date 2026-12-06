import { useEffect } from "react";
import { Link, useParams } from "react-router-dom";

import { github } from "../assets";
import { usePortfolio } from "../context/PortfolioContext";
import { slugify } from "../utils/slugify";
import Navbar from "./Navbar";

const ProjectDetail = () => {
  const { slug } = useParams<{ slug: string }>();
  const { projects } = usePortfolio();

  const project = projects.find((item) => slugify(item.name) === slug);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <div className="relative z-0 bg-primary min-h-screen">
      <Navbar />
      <main className="max-w-4xl mx-auto px-6 sm:px-16 pt-28 pb-16">
        <Link
          to="/#projects"
          className="inline-flex items-center gap-2 text-secondary hover:text-white text-[15px] font-medium transition-colors mb-8"
        >
          ← Back to Projects
        </Link>

        {!project ? (
          <section className="bg-tertiary rounded-2xl p-8 text-center">
            <h1 className="text-white font-bold text-[28px]">Project not found</h1>
            <p className="mt-3 text-secondary text-[16px]">
              The project you are looking for does not exist or has been moved.
            </p>
            <Link
              to="/#projects"
              className="inline-block mt-6 bg-primary hover:bg-primary-dark text-white px-5 py-2.5 rounded-md font-medium transition-colors"
            >
              Browse All Projects
            </Link>
          </section>
        ) : (
          <article className="bg-tertiary rounded-2xl p-6 sm:p-8">
            <img
              src={project.image}
              alt={project.name}
              className="w-full max-h-[460px] object-cover rounded-2xl mb-8"
            />

            <h1 className="text-white font-black text-[30px] sm:text-[42px] leading-tight">
              {project.name}
            </h1>

            <div className="mt-4 flex flex-wrap gap-3">
              {project.tags.map((tag) => (
                <span key={tag.name} className={`text-[14px] ${tag.color}`}>
                  #{tag.name}
                </span>
              ))}
            </div>

            <p className="mt-6 text-secondary text-[16px] sm:text-[17px] leading-relaxed whitespace-pre-line">
              {project.description}
            </p>

            {(project.live_project_link || project.source_code_link) && (
              <div className="mt-8 flex flex-wrap gap-4">
                {project.live_project_link && (
                  <a
                    href={project.live_project_link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="bg-primary hover:bg-primary-dark text-white px-5 py-2.5 rounded-md font-medium transition-colors"
                  >
                    Live Project
                  </a>
                )}
                {project.source_code_link && (
                  <a
                    href={project.source_code_link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 border border-white/20 hover:border-white/50 text-white px-5 py-2.5 rounded-md font-medium transition-colors"
                  >
                    <img src={github} alt="" className="w-5 h-5 object-contain" />
                    Source Code
                  </a>
                )}
              </div>
            )}
          </article>
        )}
      </main>
    </div>
  );
};

export default ProjectDetail;
