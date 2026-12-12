import type { NextConfig } from "next";

const isProd = process.env.NODE_ENV === "production";

// Generate a nonce for inline scripts (Next.js 16 automatically adds nonce to scripts when CSP includes 'nonce-*')
// The nonce is generated per-request by Next.js when using the `csp` configuration or middleware.
// Here we use a static CSP with nonce placeholder; Next.js will replace it.
const scriptSrc = isProd
  ? "script-src 'self' 'nonce-{{NONCE}}'"
  : "script-src 'self' 'unsafe-eval' 'unsafe-inline'";
const styleSrc = "style-src 'self' 'unsafe-inline'"; // Tailwind needs unsafe-inline for dev; consider extracting CSS in prod

const cspHeader = [
  "default-src 'self'",
  scriptSrc,
  styleSrc,
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "connect-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join("; ") + ";";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "X-Frame-Options",
            value: "DENY",
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "Content-Security-Policy",
            value: cspHeader,
          },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
          ...(isProd
            ? [
                {
                  key: "Strict-Transport-Security",
                  value: "max-age=63072000; includeSubDomains; preload",
                },
              ]
            : []),
        ],
      },
    ];
  },
};

export default nextConfig;
