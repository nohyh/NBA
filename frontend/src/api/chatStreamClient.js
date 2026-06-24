import { createParser } from "eventsource-parser";

const BASE_URL = import.meta.env.VITE_API_BASE || "/api";

async function readErrorResponse(response) {
  const contentType = response.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    const data = await response.json();
    return data?.message || "请求失败";
  }

  const text = await response.text();
  return text || "请求失败";
}

export async function streamChatCompletion(messages, { signal, onChunk } = {}) {
  const token = localStorage.getItem("token");
  const response = await fetch(`${BASE_URL}/chat/stream`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ messages }),
    signal,
  });

  if (!response.ok) {
    throw new Error(await readErrorResponse(response));
  }

  if (!response.body) {
    throw new Error("聊天服务未返回流式数据");
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let isDone = false;
  let streamError = null;
  const parser = createParser({
    maxBufferSize: 1024 * 1024,
    onEvent(event) {
      const payload = JSON.parse(event.data);

      if (payload.type === "chunk" && payload.text) {
        onChunk?.(payload.text);
      }
      if (payload.type === "error") {
        streamError = new Error(payload.message || "AI 回复失败");
      }
      if (payload.type === "done") {
        isDone = true;
      }
    },
    onError(error) {
      streamError = error;
    },
  });

  while (true) {
    const { done, value } = await reader.read();
    const chunk = decoder.decode(value || new Uint8Array(), { stream: !done });
    if (chunk) {
      parser.feed(chunk);
    }

    if (streamError) {
      throw streamError;
    }

    if (isDone) {
      return;
    }

    if (done) {
      parser.reset({ consume: true });
      if (streamError) {
        throw streamError;
      }
      if (isDone) {
        return;
      }
      throw new Error("聊天服务连接中断，请重试。");
    }
  }
}
