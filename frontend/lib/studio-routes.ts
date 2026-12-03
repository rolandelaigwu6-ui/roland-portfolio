export const modules = {
  profile: "Profile",
  projects: "Projects",
  experience: "Experience",
  clients: "Clients",
  skills: "Skills",
  achievements: "Achievements",
  articles: "Articles",
  research: "Research",
  services: "Services",
  media: "Media",
  messages: "Messages",
  settings: "Settings",
  security: "Security",
} as const;

export type ModuleName = keyof typeof modules;
