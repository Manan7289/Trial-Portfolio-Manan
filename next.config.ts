import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // the immersive prototype was reviewed at /v4 before it became the home page
  async redirects() {
    return [{ source: '/v4', destination: '/', permanent: false }];
  },
};

export default nextConfig;
