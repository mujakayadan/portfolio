export interface GithubRepo {
  name: string;
  description: string | null;
  html_url: string;
  language: string | null;
  stargazers_count: number;
  size?: number;
  pushed_at: string;
  topics: string[];
  fork: boolean;
}

export interface GithubActivity {
  id: string;
  repo: string;
  action: string;
  href: string;
  time: string;
}
export interface GithubFeed {
  items: GithubActivity[];
  checked: string;
}
