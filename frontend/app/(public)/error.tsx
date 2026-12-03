"use client";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return <div className="wrap page-heading"><h1>This page could not load</h1><button className="pill" onClick={reset}>Try again</button></div>;
}
