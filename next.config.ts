import type { NextConfig } from 'next';

const config: NextConfig = {
  output: 'export',
  // output: 'standalone',
  images: { unoptimized: true },
};

export default config;
