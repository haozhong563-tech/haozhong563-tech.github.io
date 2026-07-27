import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // GitHub Pages serves this project as a fully static H5 game.
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
};

export default nextConfig;
