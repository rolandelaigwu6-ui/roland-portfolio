const backend = new URL(process.env.API_INTERNAL_URL ?? "http://127.0.0.1:8000");

if (!["http:", "https:"].includes(backend.protocol) || backend.username || backend.password) {
  throw new Error("API_INTERNAL_URL must be an HTTP(S) origin without credentials.");
}

/** @type {import("next").NextConfig} */
const config = {
  poweredByHeader: false,
  agentRules: false,
  async rewrites() {
    return [{ source: "/api/v1/:path*", destination: `${backend.origin}/api/v1/:path*` }];
  },
};

export default config;
