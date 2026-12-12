/** @type {import('next').NextConfig} */
const nextConfig = {
  // Allow isolated builds while a development server uses the default .next directory.
  ...(process.env.REPLYMIND_BUILD_DIR ? { distDir: process.env.REPLYMIND_BUILD_DIR } : {}),
  async redirects() {
    return [
      { source: "/workspace", destination: "/admin", permanent: false },
      { source: "/customer", destination: "/store", permanent: false },
    ];
  },
};
export default nextConfig;

