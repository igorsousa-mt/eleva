import type { NextConfig } from "next";

const config: NextConfig = process.env.STATIC_EXPORT ? { output: "export", images: { unoptimized: true } } : {};
export default config;
