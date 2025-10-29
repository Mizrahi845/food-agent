import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    ppr: true,
  },
  images: {
    remotePatterns: [
      {
        hostname: "avatar.vercel.sh",
      },
      {
        hostname: "rcbqcpg6cj9ukppi.public.blob.vercel-storage.com",
      },
    ],
  },
};

export default nextConfig;
