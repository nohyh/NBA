const OpenAI = require("openai");
const { AI_BASE_URL, AI_MODEL } = require("./constants");

class LlmClientError extends Error {
  constructor(message, status) {
    super(message);
    this.name = "LlmClientError";
    this.status = status;
  }
}

class ChatLlmClient {
  constructor({
    apiKey = process.env.AI_API_KEY,
    baseUrl = process.env.AI_BASE_URL || AI_BASE_URL,
    model = process.env.AI_MODEL || AI_MODEL,
    client,
  } = {}) {
    this.apiKey = apiKey;
    this.baseUrl = baseUrl;
    this.model = model;
    this.client = client || (apiKey ? new OpenAI({ apiKey, baseURL: baseUrl }) : null);
  }

  isConfigured() {
    return Boolean(this.client);
  }

  async createChatCompletion({ messages, tools, signal }) {
    return this.#request({
      messages,
      tools,
      stream: false,
      signal,
    });
  }

  async streamChatCompletion({ messages, signal, onTextChunk }) {
    const stream = await this.#request({
      messages,
      stream: true,
      signal,
    });

    for await (const chunk of stream) {
      const delta = chunk?.choices?.[0]?.delta?.content;
      if (delta) {
        onTextChunk(delta);
      }
    }
  }

  async #request({ messages, tools, stream, signal }) {
    if (!this.isConfigured()) {
      throw new LlmClientError("AI service is not configured", 503);
    }

    const payload = {
      model: this.model,
      messages,
      stream: Boolean(stream),
      temperature: 0.1,
    };

    if (Array.isArray(tools) && tools.length > 0) {
      payload.tools = tools;
      payload.tool_choice = "auto";
    }

    try {
      return await this.client.chat.completions.create(payload, { signal });
    } catch (error) {
      if (error?.name === "AbortError" || error?.name === "APIUserAbortError") {
        throw error;
      }

      if (error?.status) {
        throw new LlmClientError(
          `AI service request failed: ${error.message || "unknown error"}`,
          error.status
        );
      }

      throw new LlmClientError("Failed to reach AI service", 503);
    }
  }
}

module.exports = {
  ChatLlmClient,
  LlmClientError,
};
