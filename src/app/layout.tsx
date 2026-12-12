import type { Metadata } from "next";
import "./globals.css";
import { getCurrentUser } from "@/lib/auth";
import { Navbar } from "@/components/Navbar";
import { ToastProvider } from "@/components/Toast";
import { validateEnvAtStartup } from "@/lib/env";
import { getEnv } from "@/lib/env";

// Fail fast on invalid env config at startup
validateEnvAtStartup();

export const metadata: Metadata = {
  title: "BrandLens | Pre-Publication Brand Governance",
  description: "Deterministic rules, BM25 retrieval, AI review with citation validation, and cryptographic audit trails.",
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  let user = null;
  try {
    user = await getCurrentUser();
  } catch {
    // Unauthenticated or invalid token
    user = null;
  }

  const env = getEnv();
  const isDemoMode = env.DEMO_MODE === "true";

  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased selection:bg-teal-500 selection:text-white flex flex-col">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:px-4 focus:py-2 focus:bg-teal-600 focus:text-white focus:rounded-md focus:shadow-md focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-teal-700 font-medium text-sm"
        >
          Skip to main content
        </a>
        <ToastProvider>
          {isDemoMode && (
            <div
              className="w-full bg-amber-50 border-b border-amber-200 py-2 px-4"
              role="status"
              aria-live="polite"
            >
              <div className="max-w-7xl mx-auto flex items-center justify-center gap-2 text-sm">
                <svg className="w-4 h-4 text-amber-600 shrink-0" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
                  <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.765 1.36-.185 2.866-1.595 2.866H4.272c-1.41 0-2.36-1.506-1.595-2.866l5.58-9.92zM10 13a.75.75 0 01.75.75v2.25a.75.75 0 01-1.5 0v-2.25A.75.75 0 0110 13zM10 7a.75.75 0 01.75.75v3.5a.75.75 0 01-1.5 0v-3.5A.75.75 0 0110 7z" clipRule="evenodd" />
                </svg>
                <span className="text-amber-900 font-medium">
                  Demo workspace: data resets periodically
                </span>
              </div>
            </div>
          )}
          <Navbar user={user} />
          <main id="main-content" tabIndex={-1} className="flex-1 outline-none">
            {children}
          </main>
        </ToastProvider>
      </body>
    </html>
  );
}
