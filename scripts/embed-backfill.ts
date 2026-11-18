import "dotenv/config";
import { db } from "../src/lib/db";
import { defaultEmbeddingClient } from "../src/lib/retrieval/embeddings";

async function backfillEmbeddings() {
  console.log("=== BrandLens Embedding Backfill ===");

  if (!defaultEmbeddingClient.isAvailable()) {
    throw new Error(
      `Embedding client unavailable (provider: "${defaultEmbeddingClient.getProviderName()}"). Configure EMBEDDING_PROVIDER, EMBEDDING_MODEL, and EMBEDDING_API_KEY before backfilling.`
    );
  }

  const model = defaultEmbeddingClient.getModelName();
  const provider = defaultEmbeddingClient.getProviderName();
  console.log(`Provider: ${provider}`);
  console.log(`Target model: ${model}`);

  // Find all chunks from active, non-expired sources matching the current source version
  // that are missing an embedding or were embedded with a different model.
  const chunksToEmbed = (await db.$queryRawUnsafe(
    `SELECT c.id, c.text
     FROM chunks c
     JOIN sources s ON c."sourceId" = s.id
     WHERE s.status = 'active'
       AND (s."expiresAt" IS NULL OR s."expiresAt" > NOW())
       AND c."sourceVersion" = s.version
       AND (c.embedding IS NULL OR c."embeddingModel" IS NULL OR c."embeddingModel" != $1)
     ORDER BY c."createdAt" ASC;`,
    model
  )) as Array<{ id: string; text: string }>;

  console.log(`Found ${chunksToEmbed.length} active chunk(s) requiring embedding.`);

  if (chunksToEmbed.length === 0) {
    console.log("All active chunks are already embedded with the current model. Exiting.");
    process.exit(0);
  }

  const BATCH_SIZE = 10;
  let successCount = 0;
  let failCount = 0;

  for (let i = 0; i < chunksToEmbed.length; i += BATCH_SIZE) {
    const batch = chunksToEmbed.slice(i, i + BATCH_SIZE);
    const texts = batch.map((c) => c.text);

    console.log(
      `Embedding batch ${Math.floor(i / BATCH_SIZE) + 1}/${Math.ceil(
        chunksToEmbed.length / BATCH_SIZE
      )} (${batch.length} chunks)...`
    );

    const vectors = await defaultEmbeddingClient.embedBatch(texts);

    for (let j = 0; j < batch.length; j++) {
      const chunk = batch[j];
      const vec = vectors[j];

      if (vec && Array.isArray(vec) && vec.length > 0) {
        const vectorStr = `[${vec.join(",")}]`;
        await db.$executeRawUnsafe(
          `UPDATE chunks SET embedding = $1::vector, "embeddingModel" = $2 WHERE id = $3`,
          vectorStr,
          model,
          chunk.id
        );
        successCount++;
      } else {
        failCount++;
      }
    }
  }

  console.log(
    `Backfill completed: ${successCount} chunk(s) embedded, ${failCount} failed.`
  );

  const remaining = (await db.$queryRawUnsafe(
    `SELECT COUNT(*)::int AS count
     FROM chunks c
     JOIN sources s ON c."sourceId" = s.id
     WHERE s.status = 'active'
       AND (s."expiresAt" IS NULL OR s."expiresAt" > NOW())
       AND c."sourceVersion" = s.version
       AND (c.embedding IS NULL OR c."embeddingModel" IS DISTINCT FROM $1);`,
    model
  )) as Array<{ count: number }>;
  const remainingCount = remaining[0]?.count ?? 0;
  console.log(`Active chunks still missing the configured model: ${remainingCount}.`);
  if (failCount > 0 || remainingCount > 0) {
    throw new Error("Embedding backfill is incomplete; see counts above and retry after fixing provider availability.");
  }
}

backfillEmbeddings()
  .catch((err) => {
    console.error("Backfill failed with error:", err.message);
    process.exit(1);
  })
  .finally(async () => {
    await db.$disconnect();
  });
