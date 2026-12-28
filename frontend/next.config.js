/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    unoptimized: true,
  },
  basePath: "",
  reactStrictMode: false,
  typescript: {
    ignoreBuildErrors: false,
  },
};

module.exports = nextConfig;
