const {
  CURRENT_SEASON,
  CURRENT_SEASON_TYPE,
  MAX_TOOL_CALLS,
} = require("./constants");
const { buildSystemPrompt } = require("./prompt");
const { isLikelyDataQuery } = require("./validators");
const { getChinaTodayYmd } = require("../utils/dateCn");

const COMPLEXITY_FALLBACK = "这个问题可能需要组合过多数据，请拆分后再问。";
const DATA_FALLBACK = "这个问题需要先查询具体数据。请尽量提供更明确的球员、球队或日期。";
const GENERAL_FALLBACK = "我目前只能帮助查询 NBA 数据。你可以问我球员、球队、比赛、排行、新闻或今天的 MVP。";

function createChatService({
  llmClient,
  chatTools,
  now = () => new Date(),
  currentSeason = CURRENT_SEASON,
  currentSeasonType = CURRENT_SEASON_TYPE,
} = {}) {
  if (!llmClient) {
    throw new Error("llmClient is required");
  }

  if (!chatTools) {
    throw new Error("chatTools is required");
  }

  function isConfigured() {
    return llmClient.isConfigured();
  }

  async function streamResponse({ messages, signal, onTextChunk }) {
    const today = getChinaTodayYmd(now());
    const systemPrompt = buildSystemPrompt({
      today,
      currentSeason,
      currentSeasonType,
    });

    const firstTurnMessages = [{ role: "system", content: systemPrompt }, ...messages];

    // Round 1 only decides whether tool data is needed.
    const firstTurnResponse = await llmClient.createChatCompletion({
      messages: firstTurnMessages,
      tools: chatTools.toolDefinitions,
      signal,
    });

    const assistantMessage = firstTurnResponse?.choices?.[0]?.message || {};
    const toolCalls = Array.isArray(assistantMessage.tool_calls)
      ? assistantMessage.tool_calls
      : [];

    if (!toolCalls.length) {
      const directText = resolveDirectReply(
        messages[messages.length - 1]?.content,
        assistantMessage.content
      );
      if (directText) {
        onTextChunk(directText);
      }
      return { mode: "direct" };
    }

    if (toolCalls.length > MAX_TOOL_CALLS) {
      onTextChunk(COMPLEXITY_FALLBACK);
      return { mode: "direct" };
    }

    const limitedToolCalls = toolCalls.slice(0, MAX_TOOL_CALLS);
    const toolMessages = await chatTools.executeToolCalls(limitedToolCalls);

    // v1 stops after a single tool round and a single final generation round.
    await llmClient.streamChatCompletion({
      messages: [
        ...firstTurnMessages,
        {
          role: "assistant",
          content: assistantMessage.content || "",
          tool_calls: limitedToolCalls,
        },
        ...toolMessages,
      ],
      signal,
      onTextChunk,
    });

    return {
      mode: "stream",
      toolCount: limitedToolCalls.length,
    };
  }

  return {
    isConfigured,
    streamResponse,
  };
}

function resolveDirectReply(userMessage, assistantText) {
  const cleanText = String(assistantText || "").trim();

  // Data questions must go through tools instead of direct model guesses.
  if (isLikelyDataQuery(userMessage)) {
    return DATA_FALLBACK;
  }

  if (cleanText) {
    return cleanText;
  }

  return GENERAL_FALLBACK;
}

module.exports = {
  COMPLEXITY_FALLBACK,
  DATA_FALLBACK,
  GENERAL_FALLBACK,
  createChatService,
  resolveDirectReply,
};