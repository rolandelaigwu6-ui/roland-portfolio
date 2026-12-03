"use client";

export default function StudioErrorBoundary({ reset }: { reset: () => void }) {
  return <section><h1>The Studio could not load</h1><button type="button" onClick={reset}>Try again</button></section>;
}
