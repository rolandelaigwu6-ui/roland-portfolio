"use client";

import { isPersonal } from "../lib/project-categories";
import { motion } from "motion/react";
import { useState, type FormEvent } from "react";
import type { Article, ContactInput, Project } from "../lib/public-contract";
import { ProjectPanel } from "./public-ui";
import { useReduced } from "./public-motion";
import { ArticleFeature } from "./article-feature";

const systems = [
  ["Frontend", "The interface accepts input, calls the API and shows the result."],
  ["API", "The API validates the request and applies the application’s rules."],
  ["Database", "The database stores records and retrieves them for the API."],
];

export function Architecture() {
  const [selected, setSelected] = useState(0);
  return <section className="architecture"><h2>How a request travels</h2><div className="architecture-nodes">{systems.map(([name], index) => <button key={name} type="button" aria-pressed={selected === index} onClick={() => setSelected(index)}>{name}</button>)}</div><p aria-live="polite">{systems[selected][1]}</p></section>;
}

const filters = ["all", "client", "personal", "security"] as const;

export function ProjectFilter({ projects }: { projects: Project[] }) {
  const reduced = useReduced();
  const [filter, setFilter] = useState<(typeof filters)[number]>("all");
  const visible = projects.filter(project => filter === "all" || (filter === "personal" ? isPersonal(project) : project.type === filter));
  return <><div className="filter-bar" role="group" aria-label="Project type">{filters.map(type => <button key={type} type="button" aria-pressed={filter === type} onClick={() => setFilter(type)}>{type}</button>)}</div><p className="sr-only" aria-live="polite">{visible.length} projects</p>{visible.length ? <div className="exhibition">{visible.map(project => <motion.div key={project.slug} layout={!reduced}><ProjectPanel project={project} /></motion.div>)}</div> : <p className="empty">No projects in this category.</p>}</>;
}

export function JournalFilter({ articles }: { articles: Article[] }) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const categories = [...new Set(articles.map(article => article.category))];
  const visible = articles.filter(article => (!category || article.category === category) && `${article.title} ${article.excerpt} ${article.tags.join(" ")}`.toLowerCase().includes(query.trim().toLowerCase()));
  if (!articles.length) return <p className="empty">No other articles have been published yet. New writing will appear here when it is ready.</p>;
  return <><div className="journal-filters"><label>Search articles<input type="search" value={query} onChange={event => setQuery(event.target.value)} /></label><label>Category<select value={category} onChange={event => setCategory(event.target.value)}><option value="">All categories</option>{categories.map(item => <option key={item}>{item}</option>)}</select></label></div>{visible.length ? <ul className="journal-list">{visible.map(article => <li key={article.slug}><ArticleFeature article={article} label="Article" compact /></li>)}</ul> : <p className="empty" role="status">No matching articles.</p>}</>;
}

export function ContactForm() {
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setStatus("sending");
    try {
      const entries = new FormData(form);
      const payload: ContactInput = {
        name: String(entries.get("name") ?? ""), email: String(entries.get("email") ?? ""),
        subject: String(entries.get("subject") ?? ""), message: String(entries.get("message") ?? ""),
        website: String(entries.get("website") ?? ""),
      };
      const response = await fetch("/api/v1/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (response.status !== 201) throw new Error("The enquiry could not be saved.");
      form.reset();
      setStatus("sent");
    } catch {
      setStatus("error");
    }
  }
  return <form className="contact-form" onSubmit={submit}>
    <label>Name<input name="name" autoComplete="name" required maxLength={120} /></label>
    <label>Email<input name="email" type="email" autoComplete="email" required maxLength={254} /></label>
    <label>Subject<input name="subject" required maxLength={160} /></label>
    <label>Message<textarea name="message" rows={6} required minLength={10} maxLength={5000} /></label>
    <div hidden><label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
    <button type="submit" className="pill pill--primary" disabled={status === "sending"}>{status === "sending" ? "Sending…" : "Send enquiry"}</button>
    <p role="status">{status === "sent" ? "Your enquiry was received." : status === "error" ? "Your enquiry could not be sent. Please try again." : ""}</p>
  </form>;
}
