const {
  MAX_MESSAGE_LENGTH,
} = require("./constants");

const DATA_QUERY_PATTERNS = [
  /得分/,
  /篮板/,
  /助攻/,
  /抢断/,
  /盖帽/,
  /命中率/,
  /效率/,
  /排名/,
  /排行/,
  /mvp/i,
  /赛程/,
  /比赛/,
  /新闻/,
  /球队/,
  /球员/,
  /数据/,
  /本赛季/,
  /今天/,
  /最近/,
];

function validateMessages(messages) {
  if (!Array.isArray(messages) || messages.length === 0) {
    return {
      ok: false,
      status: 400,
      message: "messages must be a non-empty array",
    };
  }

  const normalized = [];

  for (const item of messages) {
    if (!item || typeof item !== "object") {
      return {
        ok: false,
        status: 400,
        message: "each message must be an object",
      };
    }

    if (item.role !== "user") {
      return {
        ok: false,
        status: 400,
        message: "message role must be user",
      };
    }

    if (typeof item.content !== "string") {
      return {
        ok: false,
        status: 400,
        message: "message content must be a string",
      };
    }

    const content = item.content.trim();
    if (!content) {
      return {
        ok: false,
        status: 400,
        message: "message content must not be empty",
      };
    }

    if (content.length > MAX_MESSAGE_LENGTH) {
      return {
        ok: false,
        status: 400,
        message: `message content must be at most ${MAX_MESSAGE_LENGTH} characters`,
      };
    }

    normalized.push({ role: item.role, content });
  }

  if (normalized[normalized.length - 1]?.role !== "user") {
    return {
      ok: false,
      status: 400,
      message: "the last message must be from the user",
    };
  }

  return {
    ok: true,
    messages: normalized.slice(-1),
  };
}

function isLikelyDataQuery(text) {
  const value = String(text || "").trim();
  if (!value) {
    return false;
  }

  // This only gates direct replies when the model skipped tools.
  return DATA_QUERY_PATTERNS.some((pattern) => pattern.test(value));
}

module.exports = {
  isLikelyDataQuery,
  validateMessages,
};
