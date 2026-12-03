import type { Project } from "./public-contract";

export function isPersonal(project: Pick<Project, "type">) {
  return project.type === "personal" || project.type === "security";
}
