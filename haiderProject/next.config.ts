import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Pin the project root (avoids picking up a stray lockfile in a parent folder).
  outputFileTracingRoot: path.resolve(process.cwd()),
};

export default nextConfig;
