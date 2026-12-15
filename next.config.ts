import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async redirects() {
    return [
      { source: "/ios", destination: "/", permanent: false },
      { source: "/brand-preview", destination: "/", permanent: false },
    ];
  },
};

export default nextConfig;
