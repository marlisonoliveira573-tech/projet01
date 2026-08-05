import type { NextConfig } from "next";

import os from "os";

function getLocalIps() {
  const ips: string[] = [];
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const net of nets[name]!) {
      if (net.family === 'IPv4' && !net.internal) {
        ips.push(`${net.address}:3000`);
        ips.push(`${net.address}:3002`);
        ips.push(`${net.address}`);
      }
    }
  }
  return ips;
}

const nextConfig: NextConfig = {
  allowedDevOrigins: [...getLocalIps().map(ip => ip.replace(/:.*/, '')), "strong-weeks-laugh.loca.lt", "some-towns-agree.loca.lt", "loca.lt"],
  experimental: {
    serverActions: {
      allowedOrigins: ['localhost:3000', 'localhost:3002', 'localhost', ...getLocalIps()],
    }
  }
};

export default nextConfig;

