import { faArrowDown } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { github } from "../assets";
import type { ProjectEntry } from "../constants";
import { usePortfolio } from "../context/PortfolioContext";
import { SectionWrapper } from "../hoc";
import { trackActivity } from "../services/activityLogger";
import { styles } from "../styles";
import { slugify } from "../utils/slugify";

type ProjectCardProps = ProjectEntry;

const READ_MORE_CHAR_THRESHOLD = 160;

const ProjectCard = ({
  name,
  description,
  tags,
  image,
  source_code_link,
  live_project_link,
}: ProjectCardProps) => {
  const descriptionRef = useRef<HTMLParagraphElement>(null);
  const [isOverflowing, setIsOverflowing] = useState(false);

  useEffect(() => {
    const checkOverflow = () => {
      const element = descriptionRef.current;
      if (element) {
        setIsOverflowing(element.scrollHeight > element.clientHeight);
      }
    };

    checkOverflow();
    window.addEventListener("resize", checkOverflow);
    return () => window.removeEventListener("resize", checkOverflow);
  }, []);

  const showReadMore = isOverflowing || description.length > READ_MORE_CHAR_THRESHOLD;

  return (
    <div className="w-full sm:w-[360px] flex">
      <div className="bg-tertiary p-5 rounded-2xl w-full h-full flex flex-col transition-transform duration-300 hover:[transform:perspective(1000px)_rotateX(4deg)_rotateY(-4deg)]">
        <div className="relative w-full h-[230px] shrink-0">
          <img src={image} alt={name} className="w-full h-full object-cover rounded-2xl" />

          {source_code_link && (
            <div className="absolute inset-0 flex justify-end m-3 card-img_hover">
              <button
                type="button"
                onClick={() => {
                  trackActivity({
                    event: "project_click",
                    target: slugify(name),
                    metadata: { kind: "repo", name },
                  });
                  window.open(source_code_link, "_blank");
                }}
                className="black-gradient w-10 h-10 rounded-full flex justify-center items-center cursor-pointer border-0"
                aria-label={`View ${name} source code`}
              >
                <img src={github} alt="github" className="w-1/2 h-1/2 object-contain" />
              </button>
            </div>
          )}
        </div>

        <div className="mt-5 flex-1 flex flex-col">
          <h3 className="text-white font-bold text-[24px]">{name}</h3>
          <p ref={descriptionRef} className="mt-2 text-secondary text-[14px] line-clamp-4">
            {description}
          </p>
          {showReadMore && (
            <Link
              to={`/projects/${slugify(name)}`}
              onClick={() =>
                trackActivity({
                  event: "project_click",
                  target: slugify(name),
                  metadata: { kind: "detail", name },
                })
              }
              className="mt-2 inline-flex items-center gap-1 text-[14px] font-medium text-[#915EFF] hover:text-white transition-colors self-start"
            >
              Read more →
            </Link>
          )}
        </div>

        <div className="mt-auto pt-4">
          <div className="flex flex-wrap gap-2">
            {tags.map((tag) => (
              <p key={tag.name} className={`text-[14px] ${tag.color}`}>
                #{tag.name}
              </p>
            ))}
          </div>

          {live_project_link && (
            <a
              href={live_project_link}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() =>
                trackActivity({
                  event: "project_click",
                  target: slugify(name),
                  metadata: { kind: "live", name },
                })
              }
              className="inline-block mt-3"
            >
              <button
                type="button"
                className="bg-primary hover:bg-primary-dark text-white px-4 py-2 rounded-md font-medium transition-all duration-300"
              >
                Live Project
              </button>
            </a>
          )}
        </div>
      </div>
    </div>
  );
};

const Projects = () => {
  const { projects } = usePortfolio();
  const [visibleProjects, setVisibleProjects] = useState(6);

  const hasMoreProjects = visibleProjects < projects.length;

  const loadMore = () => {
    setVisibleProjects((current) => Math.min(current + 6, projects.length));
  };

  return (
    <div className="relative z-0">
      <div className="text-center">
        <h2 className={styles.sectionHeadText}>Projects.</h2>
        <p className={styles.sectionSubText}>My work</p>
      </div>

      <div className="mt-20 flex flex-wrap gap-7 justify-center items-stretch">
        {projects.slice(0, visibleProjects).map((project) => (
          <ProjectCard key={project.name} {...project} />
        ))}
      </div>

      {hasMoreProjects && (
        <motion.div
          className="relative z-10 flex justify-center mt-10"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <button
            type="button"
            onClick={loadMore}
            className="group bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 text-white px-8 py-4 rounded-xl font-bold text-lg shadow-lg transition-all duration-300 transform hover:scale-105 hover:shadow-xl flex items-center gap-3"
          >
            Load More Projects
            <FontAwesomeIcon
              icon={faArrowDown}
              className="transition-transform duration-300 group-hover:translate-y-1"
            />
          </button>
        </motion.div>
      )}
    </div>
  );
};

export default SectionWrapper(Projects, "projects");
