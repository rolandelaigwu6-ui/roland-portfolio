import Link from "next/link";

export default function NotFound() {
  return <div className="wrap page-heading"><p className="eyebrow">404</p><h1>Page not found</h1><Link className="pill" href="/">Return home</Link></div>;
}
