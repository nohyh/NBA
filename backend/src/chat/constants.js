const CURRENT_SEASON = process.env.CURRENT_SEASON || "2025-26";
const CURRENT_SEASON_TYPE = process.env.CURRENT_SEASON_TYPE || "Regular Season";

const AI_BASE_URL = process.env.AI_BASE_URL || "https://api.deepseek.com";
const AI_MODEL = process.env.AI_MODEL || "deepseek-v4-flash";

const MAX_TOOL_CALLS = 2;
const MAX_MESSAGE_LENGTH = 500;

const PLAYER_METRICS = [
  "pts",
  "reb",
  "ast",
  "stl",
  "blk",
  "min",
  "fgPct",
  "tppPct",
  "ftPct",
  "eff",
];

const TEAM_METRICS = [
  "east",
  "west",
  "pts",
  "oppPts",
  "reb",
  "ast",
  "offRating",
  "defRating",
];

module.exports = {
  AI_BASE_URL,
  AI_MODEL,
  CURRENT_SEASON,
  CURRENT_SEASON_TYPE,
  MAX_MESSAGE_LENGTH,
  MAX_TOOL_CALLS,
  PLAYER_METRICS,
  TEAM_METRICS,
};
