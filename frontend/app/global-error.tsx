"use client";

export default function GlobalError({ reset }: { reset: () => void }) {
  return <html lang="en"><body><main><h1>RE is temporarily unavailable</h1><p>The portfolio could not load. Please try again.</p><button type="button" onClick={reset}>Try again</button></main></body></html>;
}
