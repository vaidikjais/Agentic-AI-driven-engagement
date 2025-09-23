/**
 * RAG (Retrieval Augmented Generation) wrapper for Qdrant
 *
 * Handles document storage and retrieval for SOPs and knowledge base.
 */

import { Api as QdrantClient } from "qdrant-client";
import env from "../env.mjs";

class RAGClient {
  constructor() {
    this.client = null;
    this.collectionName = env.QDRANT_COLLECTION || "tvs_reference_demo";
    this.initialized = false;

    this.initialize();
  }

  async initialize() {
    try {
      const qdrantUrl = env.QDRANT_URL || "http://localhost:6333";
      this.client = new QdrantClient({ url: qdrantUrl });

      // Test connection
      await this.client.getCollections();
      console.log("✅ Qdrant client initialized");

      // Ensure collection exists
      await this.ensureCollection();
      this.initialized = true;
    } catch (error) {
      console.error("❌ Failed to initialize Qdrant client:", error.message);
      console.log("🤖 RAG will run in mock mode");
      this.initialized = false;
    }
  }

  /**
   * Ensure the collection exists, create if not
   */
  async ensureCollection() {
    if (!this.client) return;

    try {
      const collections = await this.client.getCollections();
      const collectionExists = collections.collections.some(
        (col) => col.name === this.collectionName
      );

      if (!collectionExists) {
        await this.client.createCollection(this.collectionName, {
          vectors: { size: 1536, distance: "Cosine" }, // OpenAI embedding size
        });
        console.log(`✅ Created Qdrant collection: ${this.collectionName}`);
      }
    } catch (error) {
      console.error("Error ensuring collection:", error);
    }
  }

  /**
   * Seed documents into the vector database
   * @param {Array} documents - Array of document objects
   */
  async seedDocuments(documents) {
    if (!this.initialized) {
      console.log("🤖 RAG in mock mode - skipping document seeding");
      return { success: true, count: documents.length };
    }

    try {
      await this.ensureCollection();

      const points = await Promise.all(
        documents.map(async (doc, index) => ({
          id: index + 1,
          vector: await this.generateEmbedding(doc.content),
          payload: {
            title: doc.title,
            content: doc.content,
            category: doc.category || "general",
            doc_id: doc.id || `doc_${index + 1}`,
            created_at: new Date().toISOString(),
          },
        }))
      );

      await this.client.upsert(this.collectionName, {
        wait: true,
        points,
      });

      console.log(`✅ Seeded ${documents.length} documents to Qdrant`);
      return { success: true, count: documents.length };
    } catch (error) {
      console.error("Error seeding documents:", error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Retrieve relevant documents for a query
   * @param {string} query - Search query
   * @param {number} topK - Number of results to return
   * @returns {Promise<Array>} - Retrieved documents with scores
   */
  async retrieve(query, topK = 3) {
    if (!this.initialized) {
      return this.mockRetrieve(query, topK);
    }

    try {
      const queryVector = await this.generateEmbedding(query);

      const searchResult = await this.client.search(this.collectionName, {
        vector: queryVector,
        limit: topK,
        with_payload: true,
      });

      return searchResult.map((result) => ({
        doc_id: result.payload.doc_id,
        title: result.payload.title,
        snippet: this.extractSnippet(result.payload.content, query),
        score: result.score,
        category: result.payload.category,
      }));
    } catch (error) {
      console.error("Error retrieving documents:", error);
      return this.mockRetrieve(query, topK);
    }
  }

  /**
   * Generate embedding for text using OpenAI
   * @param {string} text - Text to embed
   * @returns {Promise<Array>} - Embedding vector
   */
  async generateEmbedding(text) {
    // In a real implementation, you'd use OpenAI's embedding API
    // For now, return a mock embedding
    const mockEmbedding = new Array(1536)
      .fill(0)
      .map(() => Math.random() - 0.5);
    return mockEmbedding;
  }

  /**
   * Extract relevant snippet from content
   * @param {string} content - Full content
   * @param {string} query - Original query
   * @returns {string} - Relevant snippet
   */
  extractSnippet(content, query) {
    const words = query.toLowerCase().split(" ");
    const sentences = content.split(/[.!?]+/);

    // Find sentence with most query word matches
    let bestSentence = sentences[0];
    let maxMatches = 0;

    sentences.forEach((sentence) => {
      const sentenceLower = sentence.toLowerCase();
      const matches = words.filter((word) =>
        sentenceLower.includes(word)
      ).length;
      if (matches > maxMatches) {
        maxMatches = matches;
        bestSentence = sentence;
      }
    });

    return bestSentence.trim().substring(0, 200) + "...";
  }

  /**
   * Mock retrieval for development/testing
   * @param {string} query - Search query
   * @param {number} topK - Number of results
   * @returns {Array} - Mock results
   */
  mockRetrieve(query, topK) {
    const mockDocs = [
      {
        doc_id: "sop_payment_001",
        title: "Payment Processing SOP",
        snippet:
          "Standard operating procedure for processing customer payments and handling payment failures.",
        score: 0.85,
        category: "payment",
      },
      {
        doc_id: "sop_emi_002",
        title: "EMI Management Guidelines",
        snippet:
          "Guidelines for EMI calculations, modifications, and customer support procedures.",
        score: 0.78,
        category: "emi",
      },
      {
        doc_id: "sop_refund_003",
        title: "Refund Processing Policy",
        snippet:
          "Policy and procedures for processing refunds and handling refund requests.",
        score: 0.72,
        category: "refund",
      },
    ];

    // Filter based on query keywords
    const queryLower = query.toLowerCase();
    const relevantDocs = mockDocs.filter(
      (doc) =>
        doc.title.toLowerCase().includes(queryLower) ||
        doc.snippet.toLowerCase().includes(queryLower) ||
        doc.category.includes(queryLower)
    );

    return relevantDocs.slice(0, topK);
  }

  /**
   * Get collection statistics
   * @returns {Promise<Object>} - Collection info
   */
  async getCollectionInfo() {
    if (!this.initialized) {
      return { points_count: 0, status: "mock_mode" };
    }

    try {
      const info = await this.client.getCollection(this.collectionName);
      return {
        points_count: info.points_count,
        status: info.status,
        vectors_count: info.vectors_count,
      };
    } catch (error) {
      console.error("Error getting collection info:", error);
      return { error: error.message };
    }
  }
}

export default RAGClient;
