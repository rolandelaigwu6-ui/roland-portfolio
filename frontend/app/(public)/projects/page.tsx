import { pageMetadata } from "../../../lib/seo";
import { PageTitle } from "../../../components/public-ui";
import { ProjectFilter } from "../../../components/public-controls";
import { getCollection } from "../../../lib/public-api";

export const metadata = pageMetadata("Projects", "/projects");
export default async function Projects() {
  const projects = await getCollection("projects");
  return <div className="wrap projects"><PageTitle label="Work" title="Project exhibition">Selected work across software engineering and cybersecurity.</PageTitle><ProjectFilter projects={projects} /></div>;
}
