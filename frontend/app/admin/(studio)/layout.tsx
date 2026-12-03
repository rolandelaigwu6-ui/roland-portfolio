import type { ReactNode } from "react";
import { StudioShell } from "../../../components/studio-shell";
import { requireOwner } from "../../../lib/admin-server";

export default async function StudioLayout({ children }: { children: ReactNode }) {
  return <StudioShell auth={await requireOwner()}>{children}</StudioShell>;
}
