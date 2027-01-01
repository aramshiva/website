import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // readFile paths are not traced into the serverless bundle
  outputFileTracingIncludes: {
    "/photos/p/**": ["./app/fonts/*.ttf"],
  },
  images: {
    remotePatterns: [new URL("https://live.staticflickr.com/**")],
  },
};

export default nextConfig;
