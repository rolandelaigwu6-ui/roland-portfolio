// Generated from FastAPI OpenAPI by scripts/generate-public-contract.py.

export interface Achievement {
  certificate: Asset | null;
  credential_id: string | null;
  credential_url: string | null;
  date: string | null;
  description: string;
  issuer: string | null;
  sort_order: number;
  status: string | null;
  title: string;
  type: "credential" | "milestone";
}

export interface AchievementPage {
  items: Array<Achievement>;
  next_offset: number | null;
}

export interface Article {
  author: string;
  blocks: Array<ArticleBlock>;
  category: string;
  content: string;
  cover: Asset | null;
  date: string | null;
  destinations: Array<"journal" | "engineering" | "cybersecurity">;
  excerpt: string;
  seo_description: string | null;
  seo_title: string | null;
  slug: string;
  sort_order: number;
  tags: Array<string>;
  title: string;
}

export interface ArticleBlock {
  caption: string;
  image: Asset | null;
  kind: "paragraph" | "heading" | "subheading" | "bullets" | "numbered" | "code" | "image" | "markdown";
  language: string;
  text: string;
}

export interface ArticlePage {
  items: Array<Article>;
  next_offset: number | null;
}

export interface Asset {
  alt: string;
  caption: string;
  height: number | null;
  mime: string;
  responsive_widths: Array<number>;
  url: string;
  width: number | null;
}

export interface Client {
  name: string;
  organization: string | null;
  photo: Asset | null;
  role: string | null;
}

export interface ContactInput {
  email: string;
  message: string;
  name: string;
  subject: string;
  website?: string;
}

export interface ContactReceipt {
  status: "received";
}

export interface Experience {
  client: Client | null;
  description: string;
  end_date: string | null;
  project: ProjectReference | null;
  role: string;
  sort_order: number;
  start_date: string | null;
}

export interface ExperiencePage {
  items: Array<Experience>;
  next_offset: number | null;
}

export interface Profile {
  availability: string | null;
  biography: Array<string>;
  biography_photo: Asset | null;
  contact_links: Record<string, string>;
  contact_photo: Asset | null;
  cv: Asset | null;
  education: Array<string>;
  headline: string;
  journey_photo: Asset | null;
  name: string;
  portrait: Asset | null;
  professional_summary: string | null;
  public_email: string | null;
  public_phone: string | null;
  sort_order: number;
  tagline: string;
}

export interface Project {
  approach: string | null;
  challenge: string | null;
  client: Client | null;
  end_date: string | null;
  featured: boolean;
  features: Array<string>;
  links: Record<string, string>;
  live_url: string | null;
  outcome: string | null;
  roadmap: Array<string>;
  role: string | null;
  scope: string;
  screenshots: Array<Asset>;
  slug: string;
  sort_order: number;
  stack: Array<string>;
  start_date: string | null;
  status: string | null;
  summary: string;
  title: string;
  type: "client" | "personal" | "security";
}

export interface ProjectPage {
  items: Array<Project>;
  next_offset: number | null;
}

export interface ProjectReference {
  slug: string;
  title: string;
}

export interface Research {
  author: string;
  category: string;
  content: string;
  cover: Asset | null;
  date: string | null;
  disclosure: string;
  excerpt: string;
  findings: string;
  methodology: string;
  remediation: string;
  scope: string;
  slug: string;
  sort_order: number;
  tags: Array<string>;
  title: string;
}

export interface ResearchPage {
  items: Array<Research>;
  next_offset: number | null;
}

export interface Service {
  cta: string | null;
  deliverables: string;
  description: string | null;
  scope: string;
  sort_order: number;
  title: string;
}

export interface ServicePage {
  items: Array<Service>;
  next_offset: number | null;
}

export interface Settings {
  brand_asset?: Asset | null;
  contact_enabled: boolean;
  navigation?: Array<string>;
  seo_description?: string | null;
  seo_title?: string | null;
  social_links?: Record<string, string>;
  theme?: "dark" | "light";
}

export interface Skill {
  category: string;
  icon: string | null;
  name: string;
  proficiency: string | null;
  sort_order: number;
}

export interface SkillPage {
  items: Array<Skill>;
  next_offset: number | null;
}
