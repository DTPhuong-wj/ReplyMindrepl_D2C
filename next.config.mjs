/** @type {import('next').NextConfig} */
const nextConfig = {
  async redirects() {
    return [
      { source: "/workspace", destination: "/admin", permanent: false },
      { source: "/customer", destination: "/store", permanent: false },
    ];
  },
};
export default nextConfig;

