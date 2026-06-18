import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: ['192.168.15.2', '192.168.15.3', '192.168.15.*'],
};

export default nextConfig;

