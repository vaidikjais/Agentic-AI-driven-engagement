// src/lib/summarizer.mjs
import OpenAI from 'openai';
import env from '../env.mjs';

class Summarizer {
  constructor() {
    this.openai = null;
    this.mockMode = env.MOCK_MODE === "true" || !env.OPENAI_API_KEY;
    
    if (!this.mockMode && env.OPENAI_API_KEY && env.OPENAI_API_KEY !== "sk-your-openai-api-key-here") {
      this.openai = new OpenAI({ apiKey: env.OPENAI_API_KEY });
    }
  }

  async summarizeConversation({ text, maxTokens = 500 }) {
    if (this.mockMode || !this.openai) {
      // Mock summarization - return first few sentences
      const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 0);
      return sentences.slice(0, 3).join('. ') + (sentences.length > 3 ? '...' : '');
    }

    try {
      const response = await this.openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [
          {
            role: "system",
            content: "Summarize the following conversation in 2-3 sentences, focusing on the main issues and resolutions. Keep it concise and factual."
          },
          {
            role: "user",
            content: text
          }
        ],
        max_tokens: maxTokens,
        temperature: 0.1
      });

      return response.choices[0].message.content.trim();
    } catch (error) {
      console.error("Error summarizing conversation:", error);
      // Fallback to mock summarization
      const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 0);
      return sentences.slice(0, 3).join('. ') + (sentences.length > 3 ? '...' : '');
    }
  }
}

export const summarizer = new Summarizer();

