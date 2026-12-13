export interface YarbaPersonalInfo {
  fullName: string | null;
  email: string | null;
  phone: string | null;
  linkedin: string | null;
  github: string | null;
  website: string | null;
  profilePictureUrl?: string | null;
}

export interface YarbaCareerSummary {
  jobTitles: string[];
  defaultJobTitle: string;
  defaultSummary: string;
  yearsOfExperience: string;
}

export interface YarbaWorkExperience {
  jobTitle: string;
  company: string;
  location: string;
  time: string;
  responsibilities: string[];
}

export interface YarbaEducation {
  degreeType: string;
  degree: string;
  universityName: string;
  time: string;
  location: string;
  gpa: string;
  transcript: string[];
}

export interface YarbaSkillCategory {
  category: string;
  skills: string[];
}

export interface YarbaProject {
  name: string;
  bulletPoints: string[];
  date: string;
  link: string | null;
}

export interface YarbaAward {
  name: string;
  explanation: string;
}

export interface YarbaPublication {
  name: string;
  publisher: string;
  link: string;
  time: string;
}

export interface YarbaPortfolioContent {
  personal: YarbaPersonalInfo;
  careerSummary: YarbaCareerSummary;
  lifeStory: string | null;
  workExperience: YarbaWorkExperience[];
  education: YarbaEducation[];
  skills: YarbaSkillCategory[];
  projects: YarbaProject[];
  awards: YarbaAward[];
  publications: YarbaPublication[];
}
