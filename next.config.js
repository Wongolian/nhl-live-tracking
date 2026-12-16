// @ts-check

/** @type {import('next').NextConfig} */
const nextConfig = {
  allowedDevOrigins: ["192.168.1.100"],
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    optimizePackageImports: ["lucide-react", "date-fns", "radix-ui"],
  },
  cacheLife: {
    liveScores: {
      stale: 15,
      revalidate: 15,
      expire: 60,
    },
    gameDetails: {
      stale: 30,
      revalidate: 15,
      expire: 300,
    },
    leagueData: {
      stale: 120,
      revalidate: 120,
      expire: 900,
    },
    completed: {
      stale: 300,
      revalidate: 3600,
      expire: 86400,
    },
    wire: {
      stale: 600,
      revalidate: 3600,
      expire: 28800,
    },
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "assets.nhle.com",
      },
    ],
  },
};

module.exports = nextConfig;
