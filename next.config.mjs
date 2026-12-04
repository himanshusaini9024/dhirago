/** @type {import('next').NextConfig} */
const BASE_URL = process.env.NEXT_PUBLIC_API_URL;
const nextConfig = {
  turbopack: {},
  images: {
    // Custom loader returns CDN URLs directly (no Sharp /api/img serverless).
    // /api/img was burning Fluid Active CPU and paused the deployment.
    loader: "custom",
    loaderFile: "./src/lib/imageLoader.js",
    formats: ["image/avif", "image/webp"],
    deviceSizes: [640, 750, 828, 1080, 1200, 1920],
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384],
    remotePatterns: [
      {
        protocol: "https",
        hostname: "res.cloudinary.com",
      },
      {
        protocol: "https",
        hostname: "pub-f4b2c7f0b6174bbdb5e18f57a2251298.r2.dev",
      },
      {
        protocol: "https",
        hostname: "pub-f4b2c7f0b6f74bbdb5e18f57a2251298.r2.dev",
      },
      {
        protocol: "https",
        hostname: "dhirago-images-761186487122-eu-north-1-an.s3.eu-north-1.amazonaws.com",
      },
      {
        protocol: "https",
        hostname: "images.dhirago.com",
        pathname: "/**",
      },
    ],
  },

  async headers() {
    // Permissive enough for GTM, Meta Pixel, Razorpay, CDNs, and camera try-on;
    // still satisfies common SEO/security header checks.
    const contentSecurityPolicy = [
      "default-src 'self'",
      "base-uri 'self'",
      "object-src 'none'",
      "frame-ancestors 'self'",
      "form-action 'self' https:",
      "script-src 'self' 'unsafe-inline' 'unsafe-eval' https: blob:",
      "style-src 'self' 'unsafe-inline' https:",
      "img-src 'self' data: blob: https:",
      "font-src 'self' data: https:",
      `connect-src 'self' ${BASE_URL}   https: wss: blob:`,
      "frame-src 'self' https:",
      "media-src 'self' https: blob:",
      "worker-src 'self' blob:",
      "manifest-src 'self'",
    ].join("; ");

    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "Permissions-Policy",
            value: "camera=(self), microphone=(), geolocation=()",
          },
          {
            key: "Content-Security-Policy",
            value: contentSecurityPolicy,
          },
        ],
      },
    ];
  },
};

export default nextConfig;
