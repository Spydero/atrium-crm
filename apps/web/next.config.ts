import type { NextConfig } from "next";
import path from "node:path";
import { fileURLToPath } from "node:url";

const dir = path.dirname(fileURLToPath(import.meta.url));

const apiOrigin = process.env.API_ORIGIN;
const nextConfig: NextConfig = {
  env: { NEXT_PUBLIC_UPLOAD_LIMIT_MB: process.env.VERCEL === "1" ? "4" : "" },
  async rewrites() {
    return apiOrigin ? [{ source: "/api/:path*", destination: `${apiOrigin}/api/:path*` }] : [];
  },
  turbopack: {
    root: path.resolve(dir, "../.."),
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
