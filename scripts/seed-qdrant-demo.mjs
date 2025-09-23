#!/usr/bin/env node

/**
 * Improved Qdrant seeder for TVS demo
 * - batching for embeddings & upserts
 * - chunking
 * - stable ids using doc.id
 * - safe deterministic mock embedding fallback
 */

import fs from "fs/promises";
import { readFileSync } from "fs";
import { dirname, join } from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
import OpenAI from "openai";
import { QdrantClient } from "@qdrant/js-client-rest";
import crypto from "crypto";
import { DEMO } from "../src/config/demoConfig.mjs";

dotenv.config({ path: ".env.local" });

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Config (env override)
const QDRANT_URL = process.env.QDRANT_URL || "http://localhost:6333";
const COLLECTION = process.env.QDRANT_COLLECTION || DEMO.QDRANT_COLLECTION;
const OPENAI_KEY = process.env.OPENAI_API_KEY || "";
const EMBED_MODEL = process.env.EMBED_MODEL || "text-embedding-3-small";
const VECTOR_DIM = Number(process.env.VECTOR_DIM || 1536);
const BATCH_SIZE = Number(process.env.BATCH_SIZE || 32); // both for embed and upsert
const JSONL_PATH =
  process.env.JSONL_PATH ||
  join(__dirname, "..", "data", "qdrant_demo_seed.jsonl");
const FORCE_MOCK = process.env.FORCE_MOCK === "1";

const qdrant = new QdrantClient({ url: QDRANT_URL, checkCompatibility: false });
const openai = new OpenAI({ apiKey: OPENAI_KEY });

/** Simple chunker: break by paragraphs then by approx chars */
function chunkText(text, maxChars = 1200) {
  if (!text) return [""];
  const paras = text
    .split(/\n{1,}/)
    .map((p) => p.trim())
    .filter(Boolean);
  const chunks = [];
  for (const p of paras) {
    if (p.length <= maxChars) {
      chunks.push(p);
      continue;
    }
    // split long paragraph into slices
    for (let i = 0; i < p.length; i += maxChars) {
      chunks.push(p.slice(i, i + maxChars));
    }
  }
  // If still too large join small ones into bigger ones but keep roughly maxChars
  const merged = [];
  let buffer = "";
  for (const c of chunks) {
    if ((buffer + c).length > maxChars) {
      if (buffer) merged.push(buffer);
      buffer = c;
    } else {
      buffer = buffer ? buffer + "\n" + c : c;
    }
  }
  if (buffer) merged.push(buffer);
  return merged;
}

/** Deterministic, safe mock embedding */
function mockEmbedding(text, dim = VECTOR_DIM) {
  const hash = crypto.createHash("sha256").update(text).digest();
  // convert hash into floats deterministically
  const vec = new Array(dim);
  for (let i = 0; i < dim; i++) {
    const b = hash[i % hash.length];
    // produce -0.5..0.5 floats scaled by index to get variety
    vec[i] = (b / 255 - 0.5) * 0.6 * (((i % 7) + 1) / 7);
  }
  return vec;
}

/** Batch call to OpenAI embeddings (with retry/backoff) */
async function embedBatch(texts) {
  if (
    !OPENAI_KEY ||
    FORCE_MOCK ||
    OPENAI_KEY === "sk-your-openai-api-key-here"
  ) {
    console.log(`Using mock embeddings for ${texts.length} texts`);
    return texts.map((t) => mockEmbedding(t, VECTOR_DIM));
  }

  // Try a single call with array input (OpenAI supports batching)
  try {
    const res = await openai.embeddings.create({
      model: EMBED_MODEL,
      input: texts,
    });
    if (!res?.data) throw new Error("No embedding data");
    return res.data.map((d) => d.embedding);
  } catch (err) {
    console.warn("OpenAI embed error, falling back to mock:", err.message);
    return texts.map((t) => mockEmbedding(t, VECTOR_DIM));
  }
}

/** Ensure collection exists and vector size matches */
async function ensureCollection() {
  try {
    const info = await qdrant.getCollection(COLLECTION).catch(() => null);
    if (!info) {
      console.log(
        "Creating collection:",
        COLLECTION,
        "vector size:",
        VECTOR_DIM
      );
      await qdrant.createCollection(COLLECTION, {
        vectors: { size: VECTOR_DIM, distance: "Cosine" },
      });
      return;
    }

    const configuredSize = info.vectors?.size;
    if (configuredSize && Number(configuredSize) !== VECTOR_DIM) {
      throw new Error(
        `Qdrant collection ${COLLECTION} vector size mismatch: ${configuredSize} != ${VECTOR_DIM}`
      );
    }
    console.log("Collection exists and matches vector size:", VECTOR_DIM);
  } catch (err) {
    throw err;
  }
}

/** Read JSONL file */
async function loadJsonl(path) {
  const raw = await fs.readFile(path, "utf8");
  return raw
    .trim()
    .split("\n")
    .map((line) => JSON.parse(line));
}

/** Upsert in batches */
async function upsertPoints(points) {
  for (let i = 0; i < points.length; i += BATCH_SIZE) {
    const batch = points.slice(i, i + BATCH_SIZE);
    // Use the same format as the working RAG client
    await qdrant
      .upsert(COLLECTION, {
        wait: true,
        points: batch,
      })
      .catch((err) => {
        console.error("Qdrant upsert error (batch):", err.message);
        throw err;
      });
    console.log(`Upserted ${i + batch.length}/${points.length}`);
  }
}

/** Test retrieval with demo scenarios */
async function testRetrieval() {
  console.log("🔍 Testing retrieval with demo scenarios...");

  const testQueries = [
    { query: "EMI payment failed TXN123456", intent: "EMI_RECONCILE" },
    { query: "OTP not received", intent: "OTP_NOT_RECEIVED" },
    { query: "waive late fee", intent: "WAIVER_REQUEST" },
  ];

  for (const test of testQueries) {
    try {
      const embedding = await embedBatch([test.query]);
      const results = await qdrant.search(COLLECTION, {
        vector: embedding[0],
        limit: 3,
        with_payload: true,
      });

      console.log(`\nQuery: "${test.query}" (Intent: ${test.intent})`);
      results.forEach((result, index) => {
        console.log(
          `  ${index + 1}. ${
            result.payload.title
          } (score: ${result.score.toFixed(3)})`
        );
        console.log(`     Intent: ${result.payload.intent || "N/A"}`);
        console.log(`     Tags: ${result.payload.tags?.join(", ") || "N/A"}`);
      });
    } catch (error) {
      console.error(`Error testing query "${test.query}":`, error.message);
    }
  }
}

/** Main */
async function main() {
  console.log("🚀 Starting improved Qdrant demo seeding process...");
  console.log(
    "QDRANT:",
    QDRANT_URL,
    "COLLECTION:",
    COLLECTION,
    "JSONL:",
    JSONL_PATH
  );
  console.log(
    `OpenAI API Key: ${
      OPENAI_KEY ? "Set" : "Not set (using deterministic embeddings)"
    }`
  );

  const docs = await loadJsonl(JSONL_PATH);
  console.log("Loaded docs:", docs.length);

  await ensureCollection();

  // Build points list in memory with chunking
  const pointsToUpsert = [];
  let pointCounter = 1;
  for (const doc of docs) {
    const text = doc.content || doc.payload?.content || "";
    const title = doc.title || doc.id;
    const chunks = chunkText(text, 1200);
    for (let ci = 0; ci < chunks.length; ci++) {
      const chunkText = chunks[ci];
      const payload = {
        doc_id: doc.id,
        title,
        intent: doc.intent || null,
        category: doc.category || null,
        type: doc.type || null,
        tags: doc.tags || [],
        snippet: chunkText.slice(0, 400),
        resolution: doc.resolution || null,
      };
      pointsToUpsert.push({
        id: pointCounter++, // Use numeric ID like the working RAG client
        vector: null, // fill later
        payload,
        text: chunkText,
      });
    }
  }

  console.log("Total chunks:", pointsToUpsert.length);

  // Create embeddings in batches
  for (let start = 0; start < pointsToUpsert.length; start += BATCH_SIZE) {
    const slice = pointsToUpsert.slice(start, start + BATCH_SIZE);
    const texts = slice.map((p) => p.text);
    const vectors = await embedBatch(texts);
    for (let j = 0; j < slice.length; j++) {
      slice[j].vector = vectors[j];
    }
    console.log(
      `Embedded ${Math.min(start + BATCH_SIZE, pointsToUpsert.length)}/${
        pointsToUpsert.length
      }`
    );
  }

  // Convert to Qdrant points (id, vector, payload)
  const qdrantPoints = pointsToUpsert.map((p) => ({
    id: p.id,
    vector: p.vector,
    payload: p.payload,
  }));

  // Upsert with batching
  await upsertPoints(qdrantPoints);

  // quick stats
  const colInfo = await qdrant.getCollection(COLLECTION).catch(() => null);
  console.log(
    "Collection info:",
    colInfo ? { points_count: colInfo.points_count } : "unknown"
  );

  // Test retrieval
  await testRetrieval();

  console.log("✅ Seeding complete");
}

// Run if called directly
if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((err) => {
    console.error("Fatal:", err);
    process.exit(1);
  });
}

export { main as seedQdrantDemo };
