import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: ['@office/contracts', '@office/database', '@office/ui'],
};

export default nextConfig;
