import { headers } from "next/headers";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "RE | Roland Elaigwu",
  description: "Software Engineer & Cybersecurity Professional",
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  await headers();
  return <html lang="en"><body>{children}</body></html>;
}
