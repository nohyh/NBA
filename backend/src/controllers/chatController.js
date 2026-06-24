const { createChatService } = require("../chat/chatService");
const { ChatLlmClient } = require("../chat/llmClient");
const { createChatTools } = require("../chat/tools");
const { validateMessages } = require("../chat/validators");
const prisma = require("../utils/prisma");
const httpError = require("../utils/httpError");

function openSse(res) {
  res.status(200);
  res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  if (typeof res.flushHeaders === "function") {
    res.flushHeaders();
  }
}

function writeSse(res, payload) {
  res.write(`data: ${JSON.stringify(payload)}\n\n`);
}

function createChatController({ chatService } = {}) {
  if (!chatService) {
    throw new Error("chatService is required");
  }

  async function chatStream(req, res) {
    if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
      throw httpError(400, "request body must be an object with messages", "INVALID_CHAT_BODY");
    }

    const keys = Object.keys(req.body);
    if (keys.length !== 1 || keys[0] !== "messages") {
      throw httpError(400, "request body only accepts messages", "INVALID_CHAT_BODY");
    }

    const validation = validateMessages(req.body.messages);
    if (!validation.ok) {
      throw httpError(validation.status || 400, validation.message, "INVALID_CHAT_MESSAGES");
    }

    if (!chatService.isConfigured()) {
      throw httpError(503, "AI 服务暂不可用，请先配置 AI_API_KEY。", "AI_SERVICE_UNAVAILABLE");
    }

    openSse(res);

    const abortController = new AbortController();
    let closed = false;
    const handleClose = () => {
      closed = true;
      abortController.abort();
    };

    // Abort the upstream model call when the client disconnects.
    req.on("close", handleClose);
    req.on("aborted", handleClose);

    try {
      await chatService.streamResponse({
        messages: validation.messages,
        signal: abortController.signal,
        onTextChunk: (text) => {
          if (!closed && text) {
            writeSse(res, { type: "chunk", text });
          }
        },
      });

      if (!closed) {
        writeSse(res, { type: "done" });
        res.end();
      }
    } catch (error) {
      if (closed || error?.name === "AbortError") {
        return;
      }

      const message =
        error?.status === 503
          ? "AI 服务暂时不可用，请稍后再试。"
          : "AI 回复失败，请稍后再试。";

      writeSse(res, {
        type: "error",
        message,
      });
      res.end();
    }
  }

  return {
    chatStream,
  };
}

const defaultChatService = createChatService({
  llmClient: new ChatLlmClient(),
  chatTools: createChatTools({ prisma }),
});

module.exports = {
  ...createChatController({ chatService: defaultChatService }),
  createChatController,
};
