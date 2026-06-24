const test = require("node:test");
const assert = require("node:assert/strict");

const { ChatLlmClient, LlmClientError } = require("../src/chat/llmClient");

test("llm client sends non-stream chat completions through the SDK", async () => {
  const expected = { choices: [{ message: { content: "ok" } }] };
  const signal = new AbortController().signal;
  const calls = [];
  const llm = new ChatLlmClient({
    client: {
      chat: {
        completions: {
          create: async (payload, options) => {
            calls.push({ payload, options });
            return expected;
          },
        },
      },
    },
    model: "test-model",
  });

  const result = await llm.createChatCompletion({
    messages: [{ role: "user", content: "hello" }],
    tools: [{ type: "function", function: { name: "get_latest_news" } }],
    signal,
  });

  assert.equal(result, expected);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].payload.model, "test-model");
  assert.equal(calls[0].payload.stream, false);
  assert.equal(calls[0].payload.tool_choice, "auto");
  assert.equal(calls[0].options.signal, signal);
});

test("llm client streams chat completion chunks through the SDK", async () => {
  const llm = new ChatLlmClient({
    client: {
      chat: {
        completions: {
          create: async () => [
            { choices: [{ delta: { content: "你" } }] },
            { choices: [{ delta: { content: "好" } }] },
            { choices: [{ delta: {} }] },
          ],
        },
      },
    },
    model: "test-model",
  });

  const chunks = [];
  await llm.streamChatCompletion({
    messages: [{ role: "user", content: "hello" }],
    onTextChunk: (text) => chunks.push(text),
  });

  assert.deepEqual(chunks, ["你", "好"]);
});

test("llm client maps SDK status errors to LlmClientError", async () => {
  const llm = new ChatLlmClient({
    client: {
      chat: {
        completions: {
          create: async () => {
            const error = new Error("rate limited");
            error.status = 429;
            throw error;
          },
        },
      },
    },
  });

  await assert.rejects(
    () => llm.createChatCompletion({ messages: [] }),
    (error) =>
      error instanceof LlmClientError &&
      error.status === 429 &&
      /rate limited/.test(error.message)
  );
});
