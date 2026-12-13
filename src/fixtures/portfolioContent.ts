import type { YarbaPortfolioContent } from "../types/yarbaPortfolio";

export const mockYarbaPortfolioContent: YarbaPortfolioContent = {
  personal: {
    fullName: "Muja Kayadan",
    email: "mujakayadan@outlook.com",
    phone: "(641) 233-9607",
    linkedin: "https://www.linkedin.com/in/muja-kayadan/",
    github: "https://github.com/mujakayadan",
    website: "https://mujakayadan.com",
    profilePictureUrl: null,
  },
  careerSummary: {
    jobTitles: ["Software Engineer", "Machine Learning Engineer"],
    defaultJobTitle: "Software Engineer",
    defaultSummary:
      "I'm a Software Engineer with experience in software development, machine learning, and computer vision.",
    yearsOfExperience: "4+",
  },
  lifeStory: null,
  workExperience: [
    {
      jobTitle: "AI/ML Engineer",
      company: "Tesla Inc.",
      location: "Palo Alto, CA",
      time: "Aug 2025 - Present",
      responsibilities: ["Building perception systems for in-cabin driver monitoring."],
    },
  ],
  education: [
    {
      degreeType: "Master's Degree in",
      degree: "Computer Science",
      universityName: "Maharishi International University",
      time: "2023 - 2025",
      location: "Iowa, USA",
      gpa: "3.83",
      transcript: ["Machine Learning", "Cloud Computing"],
    },
  ],
  skills: [
    {
      category: "programming_languages",
      skills: ["Python", "Java", "C++"],
    },
  ],
  projects: [
    {
      name: "Yet Another Resume Builder App (YARBA)",
      bulletPoints: ["FastAPI backend with MongoDB and React frontend."],
      date: "2024",
      link: "https://www.yarba.app/",
    },
  ],
  awards: [
    {
      name: "Chess Championship",
      explanation: "Regional chess championship winner.",
    },
  ],
  publications: [],
};
