import { NextResponse } from "next/server";
import { QdrantClient } from "@qdrant/js-client-rest";
import env from "@/env.mjs";

// Initialize Qdrant client
const qdrantClient = new QdrantClient({
  url: env.QDRANT_URL || "http://localhost:6333",
  checkCompatibility: false,
});

export async function GET() {
  try {
    const collectionName = env.QDRANT_COLLECTION || "tvs_sops";

    // Get collection info
    const collectionInfo = await qdrantClient.getCollection(collectionName);

    // Get all documents with their metadata
    const scrollResult = await qdrantClient.scroll(collectionName, {
      limit: 1000,
      with_payload: true,
    });

    const documents = scrollResult.points.map((point) => ({
      id: point.id,
      doc_id: point.payload.doc_id,
      title: point.payload.title,
      category: point.payload.category,
      type: point.payload.type,
      intent: point.payload.intent,
      tags: point.payload.tags,
      has_resolution: !!point.payload.resolution,
      content_preview: point.payload.content?.substring(0, 100) + "...",
    }));

    return NextResponse.json({
      collection: collectionName,
      total_documents: collectionInfo.points_count,
      documents_returned: documents.length,
      documents: documents,
      collection_info: {
        points_count: collectionInfo.points_count,
        vectors_count: collectionInfo.vectors_count,
        status: collectionInfo.status,
      },
    });
  } catch (error) {
    console.error("Error fetching Qdrant documents:", error);

    return NextResponse.json(
      {
        error: "Failed to fetch documents",
        message: error.message,
        collection: env.QDRANT_COLLECTION || "tvs_sops",
      },
      { status: 500 }
    );
  }
}
