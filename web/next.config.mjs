/** @type {import('next').NextConfig} */
const nextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // The dashboard's pages wait for their data on purpose instead of showing a placeholder (see app/app/layout.tsx).
  experimental: { instantInsights: { validationLevel: "manual-warning" } },
  // Development only: Next's own button would lie over the corner of the menu. Errors are still shown.
  devIndicators: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
