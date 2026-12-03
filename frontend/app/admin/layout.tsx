import type { ReactNode } from "react";
import "./studio.css";

export const metadata = { title: "RE Portfolio Studio", robots: { index: false, follow: false } };
export default function AdminLayout({ children }: { children: ReactNode }) {
  return children;
}
