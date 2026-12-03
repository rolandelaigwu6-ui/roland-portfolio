import { pageMetadata } from "../../../lib/seo";
import { PageTitle } from "../../../components/public-ui";
import { getProfile } from "../../../lib/public-api";
import { AssetImage } from "../../../components/asset";
import { notFound } from "next/navigation";

export const metadata = pageMetadata("About", "/about");
const chapters = ["A different direction", "An unfinished chapter", "Rediscovering technology", "Building with purpose"];

export default async function About() {
  const profile = await getProfile();
  if (!profile) notFound();
  return <article className="wrap about"><PageTitle label="My journey" title="From uncertainty to purpose" />{(profile.professional_summary || profile.cv) && <section className="section">
    <h2>Professional profile</h2>{profile.professional_summary && <p>{profile.professional_summary}</p>}
    {profile.cv && <a className="pill" href={profile.cv.url} download>Download CV (PDF)</a>}
  </section>}{profile.portrait && <AssetImage asset={profile.portrait} className="about-portrait" eager />}<ol className="chapters">{profile.biography.map((chapter, index) => <li key={index}><p className="eyebrow">Chapter {index + 1}</p><h2>{chapters[index] ?? `Chapter ${index + 1}`}</h2><p>{chapter}</p>{index === Math.min(2, profile.biography.length - 1) && profile.biography_photo && <AssetImage asset={profile.biography_photo} className="biography-photo" />}{index === profile.biography.length - 1 && profile.journey_photo && <AssetImage asset={profile.journey_photo} className="biography-photo" />}</li>)}</ol>{profile.education.length > 0 && <section className="section"><h2 className="section-title">Education</h2><ul className="security-prose">{profile.education.map((item, index) => <li key={index}>{item}</li>)}</ul></section>}</article>;
}
