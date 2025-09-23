/**
 * Enhanced RAG Client for TVS Credit Agentic Ticketing
 *
 * This client provides a wrapper around Qdrant for RAG retrieval
 * with enhanced functionality for the orchestrator.
 */

import { QdrantClient } from "@qdrant/js-client-rest";
import OpenAI from "openai";
import env from "../env.mjs";

class RAGClient {
  constructor() {
    this.client = null;
    this.openai = null;
    this.collectionName = env.QDRANT_COLLECTION || "tvs_reference_demo";
    this.initialized = false;

    this.initialize();
  }

  /**
   * Initialize the RAG client
   */
  async initialize() {
    try {
      const qdrantUrl = env.QDRANT_URL || "http://localhost:6333";
      this.client = new QdrantClient({
        url: qdrantUrl,
        checkCompatibility: false,
      });

      // Test connection
      await this.client.getCollections();
      console.log("✅ RAG Client initialized");

      // Initialize OpenAI if API key is available
      if (
        env.OPENAI_API_KEY &&
        env.OPENAI_API_KEY !== "test-key-that-will-fail"
      ) {
        this.openai = new OpenAI({ apiKey: env.OPENAI_API_KEY });
        console.log("✅ OpenAI client initialized for embeddings");
      } else {
        console.log("⚠️ OpenAI API key not available, using mock embeddings");
      }

      // Ensure collection exists
      await this.ensureCollection();
      this.initialized = true;
    } catch (error) {
      console.error("❌ Failed to initialize RAG client:", error.message);
      console.log("🤖 RAG will run in mock mode");
      this.initialized = false;
    }
  }

  /**
   * Ensure the collection exists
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
          vectors: { size: 1536, distance: "Cosine" },
        });
        console.log(`✅ Created collection: ${this.collectionName}`);
      }
    } catch (error) {
      console.error("Error ensuring collection:", error);
    }
  }

  /**
   * Generate embedding using OpenAI
   */
  async generateEmbedding(text) {
    if (!this.openai) {
      // Return mock embedding if OpenAI is not available
      return new Array(1536).fill(0).map(() => Math.random() - 0.5);
    }

    try {
      const response = await this.openai.embeddings.create({
        model: "text-embedding-3-small",
        input: text,
      });
      return response.data[0].embedding;
    } catch (error) {
      console.error("Error generating embedding:", error.message);
      // Return mock embedding as fallback
      return new Array(1536).fill(0).map(() => Math.random() - 0.5);
    }
  }

  /**
   * Retrieve relevant documents for a query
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
        type: result.payload.type,
        resolution: result.payload.resolution,
      }));
    } catch (error) {
      console.error("Error retrieving documents:", error);
      return this.mockRetrieve(query, topK);
    }
  }

  /**
   * Retrieve documents with intent-based filtering and score threshold
   * @param {string} queryText - Query text
   * @param {Object} options - Options including intent and topK
   * @returns {Object} - Results with topScore and weakEvidence flag
   */
  async retrieveDocs(
    queryText,
    { intent, topK = 3, scoreThreshold = 0.4 } = {}
  ) {
    if (!this.initialized) {
      const mockResults = this.mockRetrieve(queryText, topK);
      const topScore =
        mockResults.length > 0
          ? Math.max(...mockResults.map((doc) => doc.score))
          : 0;
      return {
        docs: mockResults,
        topScore,
        weakEvidence: topScore < 0.65,
      };
    }

    try {
      const queryVector = await this.generateEmbedding(queryText);

      // Build filter for intent-based filtering
      let filter = {};
      if (intent) {
        filter = {
          must: [
            {
              key: "intent",
              match: { value: intent },
            },
          ],
        };
      }

      const searchResult = await this.client.search(this.collectionName, {
        vector: queryVector,
        limit: topK * 2, // Get more results to filter
        with_payload: true,
        filter: Object.keys(filter).length > 0 ? filter : undefined,
      });

      // Filter by tags if intent filtering didn't work
      let filteredResults = searchResult;
      if (intent && searchResult.length === 0) {
        // Fallback to tag-based filtering
        const tagFilter = {
          must: [
            {
              key: "tags",
              match: { value: intent.toLowerCase() },
            },
          ],
        };

        const tagSearchResult = await this.client.search(this.collectionName, {
          vector: queryVector,
          limit: topK * 2,
          with_payload: true,
          filter: tagFilter,
        });

        filteredResults = tagSearchResult;
      }

      // Filter by score threshold and deduplicate by doc_id
      const seenIds = new Set();
      const docs = filteredResults
        .filter((result) => result.score >= scoreThreshold)
        .filter((result) => {
          const docId = result.payload.doc_id;
          if (seenIds.has(docId)) {
            return false;
          }
          seenIds.add(docId);
          return true;
        })
        .slice(0, topK)
        .map((result) => ({
          id: result.payload.doc_id,
          title: result.payload.title,
          snippet: this.extractSnippet(result.payload.content, queryText),
          score: result.score,
          category: result.payload.category,
          type: result.payload.type,
          tags: result.payload.tags || [],
          intent: result.payload.intent || null,
          resolution: result.payload.resolution,
        }));

      const topScore =
        docs.length > 0 ? Math.max(...docs.map((doc) => doc.score)) : 0;
      const weakEvidence = topScore < 0.65;

      return {
        docs,
        topScore,
        weakEvidence,
      };
    } catch (error) {
      console.error("Error retrieving documents with filters:", error);
      const mockResults = this.mockRetrieve(queryText, topK);
      const topScore =
        mockResults.length > 0
          ? Math.max(...mockResults.map((doc) => doc.score))
          : 0;
      return {
        docs: mockResults,
        topScore,
        weakEvidence: true,
      };
    }
  }

  /**
   * Extract relevant snippet from content
   */
  extractSnippet(content, query) {
    if (!content || !query) return content || "";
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
   */
  mockRetrieve(query, topK) {
    const mockDocs = [
      {
        doc_id: "sop_payment_001",
        title: "Payment Processing Standard Operating Procedure",
        snippet:
          "Standard operating procedure for processing customer payments and handling payment failures. When a payment fails, first verify the customer's account status, check for sufficient funds, and attempt retry.",
        score: 0.85,
        category: "payment",
        type: "sop",
        resolution: null,
      },
      {
        doc_id: "sop_emi_002",
        title: "EMI Management Guidelines",
        snippet:
          "Guidelines for EMI calculations, modifications, and customer support procedures. EMI amounts are calculated based on principal, interest rate, and tenure.",
        score: 0.78,
        category: "emi",
        type: "sop",
        resolution: null,
      },
      {
        doc_id: "sop_otp_004",
        title: "OTP Generation and Verification",
        snippet:
          "Standard procedure for OTP generation, delivery, and verification. OTPs are sent via SMS to registered mobile numbers. Customers can request OTP resend if not received within 2 minutes.",
        score: 0.72,
        category: "otp",
        type: "sop",
        resolution: null,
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

  /**
   * Search with filters
   */
  async searchWithFilters(query, filters = {}, topK = 3) {
    if (!this.initialized) {
      return this.mockRetrieve(query, topK);
    }

    try {
      const queryVector = await this.generateEmbedding(query);

      const searchResult = await this.client.search(this.collectionName, {
        vector: queryVector,
        limit: topK,
        with_payload: true,
        filter: filters,
      });

      return searchResult.map((result) => ({
        doc_id: result.payload.doc_id,
        title: result.payload.title,
        snippet: this.extractSnippet(result.payload.content, query),
        score: result.score,
        category: result.payload.category,
        type: result.payload.type,
        resolution: result.payload.resolution,
      }));
    } catch (error) {
      console.error("Error searching with filters:", error);
      return this.mockRetrieve(query, topK);
    }
  }

  /**
   * Get documents by category
   */
  async getDocumentsByCategory(category, topK = 5) {
    return this.searchWithFilters("", { category }, topK);
  }

  /**
   * Get documents by type
   */
  async getDocumentsByType(type, topK = 5) {
    return this.searchWithFilters("", { type }, topK);
  }
}

export default RAGClient;
