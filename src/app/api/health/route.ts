import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export const runtime = "nodejs";

export async function GET() {
  const start = Date.now();

  try {
    // Simple query to verify database connectivity
    await db.$queryRaw`SELECT 1`;

    const latencyMs = Date.now() - start;

    return NextResponse.json(
      {
        status: "healthy",
        version: process.env.npm_package_version || "0.1.0",
        database: "connected",
        latencyMs,
        timestamp: new Date().toISOString(),
      },
      { status: 200 }
    );
  } catch (error) {
    const latencyMs = Date.now() - start;

    return NextResponse.json(
      {
        status: "unhealthy",
        version: process.env.npm_package_version || "0.1.0",
        database: "disconnected",
        error: error instanceof Error ? error.message : "Unknown error",
        latencyMs,
        timestamp: new Date().toISOString(),
      },
      { status: 503 }
    );
  }
}