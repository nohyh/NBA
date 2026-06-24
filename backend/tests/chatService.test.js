const test = require("node:test");
const assert = require("node:assert/strict");

const {
  COMPLEXITY_FALLBACK,
  DATA_FALLBACK,
  createChatService,
} = require("../src/chat/chatService");

function createBaseMessages() {
  return [{ role: "user", content: "本赛季得分王是谁？" }];
}

test("chat service falls back when data query returns no tool call", async () => {
  const chunks = [];
  const service = createChatService({
    llmClient: {
      isConfigured: () => true,
      createChatCompletion: async () => ({
        choices: [{ message: { content: "应该是某某球员" } }],
      }),
      streamChatCompletion: async () => {
        throw new Error("should not stream");
      },
    },
    chatTools: {
      toolDefinitions: [],
      executeToolCalls: async () => [],
    },
  });

  const result = await service.streamResponse({
    messages: createBaseMessages(),
    onTextChunk: (text) => chunks.push(text),
  });

  assert.equal(result.mode, "direct");
  assert.deepEqual(chunks, [DATA_FALLBACK]);
});

test("chat service blocks more than two tool calls", async () => {
  const chunks = [];
  const service = createChatService({
    llmClient: {
      isConfigured: () => true,
      createChatCompletion: async () => ({
        choices: [
          {
            message: {
              tool_calls: [{ id: "1" }, { id: "2" }, { id: "3" }],
            },
          },
        ],
      }),
      streamChatCompletion: async () => {
        throw new Error("should not stream");
      },
    },
    chatTools: {
      toolDefinitions: [],
      executeToolCalls: async () => [],
    },
  });

  const result = await service.streamResponse({
    messages: createBaseMessages(),
    onTextChunk: (text) => chunks.push(text),
  });

  assert.equal(result.mode, "direct");
  assert.deepEqual(chunks, [COMPLEXITY_FALLBACK]);
});

test("chat service executes tools then streams the second turn", async () => {
  const streamCalls = [];
  const service = createChatService({
    llmClient: {
      isConfigured: () => true,
      createChatCompletion: async () => ({
        choices: [
          {
            message: {
              content: "",
              tool_calls: [
                {
                  id: "tool-1",
                  function: {
                    name: "get_today_mvp",
                    arguments: "{}",
                  },
                },
              ],
            },
          },
        ],
      }),
      streamChatCompletion: async ({ messages, onTextChunk }) => {
        streamCalls.push(messages);
        onTextChunk("今天的 MVP 是测试球员。");
      },
    },
    chatTools: {
      toolDefinitions: [{ type: "function", function: { name: "get_today_mvp" } }],
      executeToolCalls: async (toolCalls) => [
        {
          role: "tool",
          tool_call_id: toolCalls[0].id,
          content: JSON.stringify({ status: "ok", mvp: { fullName: "测试球员" } }),
        },
      ],
    },
  });

  const chunks = [];
  const result = await service.streamResponse({
    messages: [{ role: "user", content: "今天 MVP 是谁？" }],
    onTextChunk: (text) => chunks.push(text),
  });

  assert.equal(result.mode, "stream");
  assert.equal(streamCalls.length, 1);
  assert.equal(chunks.join(""), "今天的 MVP 是测试球员。");
  assert.equal(streamCalls[0][streamCalls[0].length - 1].role, "tool");
});
