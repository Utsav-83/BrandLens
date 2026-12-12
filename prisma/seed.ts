import "dotenv/config";
import { ensureSeeded, seedHistory } from "../src/lib/seed";
import { db } from "../src/lib/db";

async function main() {
  const args = process.argv.slice(2);
  const withHistory = args.includes("--history");

  console.log("Starting Aurora Pay database seed...");
  try {
    const result = await ensureSeeded();
    if (result.seeded) {
      console.log(`Successfully seeded workspace 'Aurora Pay' (${result.workspaceId})`);
    } else {
      console.log(`Database already seeded. Workspace ID: ${result.workspaceId}`);
    }

    if (withHistory) {
      console.log("Seeding 30-day historical data...");
      await seedHistory();
      console.log("Historical data seeded successfully");
    }
  } catch (error) {
    console.error("Error during seed execution:", error);
    process.exitCode = 1;
  } finally {
    await db.$disconnect();
  }
}

void main();
