// Generated from FastAPI OpenAPI by scripts/generate-public-contract.py.

export interface Achievement {
  title: string;
  type: "credential" | "milestone";
  description: string;
  issuer: string | null;
  date: string | null;
  credential_url: string | null;
  credential_id: string | null;
  certificate: Asset | null;
  status: string | null;
  sort_order: number;
}

export interface AchievementPage {
  items: Array<Achievement>;
  next_offset: number | null;
}

export interface Article {
  slug: string;
  title: string;
  excerpt: string;
  content: string;
  category: string;
  tags: Array<string>;
  author: string;
  date: string | null;
  cover: Asset | null;
  sort_order: number;
  blocks: Array<ArticleBlock>;
  destinations: Array<"journal" | "engineering" | "cybersecurity">;
  featured: boolean;
  seo_title: string | null;
  seo_description: string | null;
}

export interface ArticleBlock {
  kind: "paragraph" | "heading" | "subheading" | "bullets" | "numbered" | "code" | "image" | "markdown";
  text: string;
  language: string;
  image: Asset | null;
  caption: string;
}

export interface ArticlePage {
  items: Array<Article>;
  next_offset: number | null;
}

export interface Asset {
  url: string;
  alt: string;
  caption: string;
  width: number | null;
  height: number | null;
  mime: string;
  responsive_widths: Array<number>;
}

export interface Client {
  name: string;
  organization: string | null;
  role: string | null;
  photo: Asset | null;
}

export interface ContactInput {
  name: string;
  email: string;
  subject: string;
  message: string;
  website?: string;
}

export interface ContactReceipt {
  status: "received";
}

export interface Experience {
  role: string;
  description: string;
  start_date: string | null;
  end_date: string | null;
  client: Client | null;
  project: ProjectReference | null;
  sort_order: number;
}

export interface ExperiencePage {
  items: Array<Experience>;
  next_offset: number | null;
}

export interface Profile {
  name: string;
  headline: string;
  tagline: string;
  public_email: string | null;
  public_phone: string | null;
  professional_summary: string | null;
  education: Array<string>;
  cv: Asset | null;
  biography: Array<string>;
  contact_links: Record<string, string>;
  availability: string | null;
  biography_photo: Asset | null;
  journey_photo: Asset | null;
  contact_photo: Asset | null;
  portrait: Asset | null;
  sort_order: number;
}

export interface Project {
  slug: string;
  title: string;
  type: "client" | "personal" | "security";
  status: string | null;
  summary: string;
  scope: string;
  role: string | null;
  start_date: string | null;
  end_date: string | null;
  challenge: string | null;
  approach: string | null;
  features: Array<string>;
  outcome: string | null;
  links: Record<string, string>;
  roadmap: Array<string>;
  live_url: string | null;
  featured: boolean;
  client: Client | null;
  screenshots: Array<Asset>;
  stack: Array<string>;
  sort_order: number;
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
  slug: string;
  title: string;
  excerpt: string;
  content: string;
  category: string;
  tags: Array<string>;
  author: string;
  date: string | null;
  cover: Asset | null;
  sort_order: number;
  scope: string;
  methodology: string;
  findings: string;
  remediation: string;
  references: Array<string>;
  disclosure: string;
}

export interface ResearchPage {
  items: Array<Research>;
  next_offset: number | null;
}

export interface Service {
  title: string;
  description: string | null;
  scope: string;
  deliverables: string;
  cta: string | null;
  sort_order: number;
}

export interface ServicePage {
  items: Array<Service>;
  next_offset: number | null;
}

export interface Settings {
  brand_asset?: Asset | null;
  seo_title?: string | null;
  seo_description?: string | null;
  social_links?: Record<string, string>;
  navigation?: Array<string>;
  theme?: "dark" | "light";
  contact_enabled: boolean;
}

export interface Skill {
  category: string;
  name: string;
  proficiency: string | null;
  icon: string | null;
  sort_order: number;
}

export interface SkillPage {
  items: Array<Skill>;
  next_offset: number | null;
}
