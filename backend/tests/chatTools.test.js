const test = require("node:test");
const assert = require("node:assert/strict");

const { createChatTools } = require("../src/chat/tools");

function createMockPrisma() {
  return {
    $queryRaw: async () => [],
    news: {
      findMany: async () => [],
    },
    game: {
      findMany: async () => [],
    },
    player: {
      findMany: async () => [
        {
          id: 1,
          fullName: "LeBron James",
          team: { abbreviation: "LAL", fullName: "Los Angeles Lakers" },
        },
        {
          id: 2,
          fullName: "James Harden",
          team: { abbreviation: "LAC", fullName: "Los Angeles Clippers" },
        },
      ],
      findUnique: async ({ where }) => ({
        id: where.id,
        fullName: "LeBron James",
        position: "F",
        jersey: "23",
        country: "USA",
        team: { fullName: "Los Angeles Lakers" },
        seasonStats: [
          {
            season: "2025-26",
            seasonType: "Regular Season",
            pts: 25.3,
            reb: 7.2,
            ast: 8.1,
            stl: 1.3,
            blk: 0.7,
            eff: 28.4,
          },
        ],
        gameLogs: [
          {
            gameDate: "2026-03-20",
            matchup: "LAL vs BOS",
            wl: "W",
            pts: 31,
            reb: 8,
            ast: 9,
          },
        ],
      }),
    },
    playerSeasonStat: {
      findMany: async () => [
        {
          pts: 33.4,
          player: {
            fullName: "Shai Gilgeous-Alexander",
            team: { abbreviation: "OKC" },
          },
        },
        {
          pts: 31.8,
          player: {
            fullName: "Giannis Antetokounmpo",
            team: { abbreviation: "MIL" },
          },
        },
      ],
    },
    team: {
      findMany: async () => [
        {
          id: 10,
          fullName: "Los Angeles Lakers",
          name: "Lakers",
          abbreviation: "LAL",
          conference: "West",
        },
        {
          id: 11,
          fullName: "Los Angeles Clippers",
          name: "Clippers",
          abbreviation: "LAC",
          conference: "West",
        },
      ],
      findUnique: async () => null,
    },
    teamSeasonStat: {
      findMany: async () => [],
    },
  };
}

test("get_player_detail returns ok for exact player name", async () => {
  const chatTools = createChatTools({ prisma: createMockPrisma() });
  const result = await chatTools.handlers.get_player_detail({ name: "LeBron James" });

  assert.equal(result.status, "ok");
  assert.equal(result.player.fullName, "LeBron James");
  assert.equal(result.player.team, "Los Angeles Lakers");
  assert.equal(result.player.season.pts, 25.3);
});

test("get_player_detail returns ambiguous for fuzzy player name", async () => {
  const chatTools = createChatTools({ prisma: createMockPrisma() });
  const result = await chatTools.handlers.get_player_detail({ name: "James" });

  assert.equal(result.status, "ambiguous");
  assert.equal(result.candidates.length, 2);
  assert.deepEqual(result.candidates.map((item) => item.fullName).sort(), [
    "James Harden",
    "LeBron James",
  ]);
});

test("get_team_detail returns not_found when no team exists", async () => {
  const chatTools = createChatTools({ prisma: createMockPrisma() });
  const result = await chatTools.handlers.get_team_detail({ name: "Warriors" });

  assert.equal(result.status, "not_found");
});

test("get_player_rankings returns compact ranking rows", async () => {
  const chatTools = createChatTools({ prisma: createMockPrisma() });
  const result = await chatTools.handlers.get_player_rankings({ metric: "pts", limit: 2 });

  assert.equal(result.status, "ok");
  assert.equal(result.rankings.length, 2);
  assert.deepEqual(result.rankings[0], {
    rank: 1,
    fullName: "Shai Gilgeous-Alexander",
    team: "OKC",
    value: 33.4,
  });
});

test("executeToolCalls rejects invalid tool arguments before running handlers", async () => {
  const chatTools = createChatTools({ prisma: createMockPrisma() });
  const [message] = await chatTools.executeToolCalls([
    {
      id: "tool-1",
      function: {
        name: "get_player_detail",
        arguments: JSON.stringify({ name: "" }),
      },
    },
  ]);

  const content = JSON.parse(message.content);
  assert.equal(content.status, "error");
  assert.equal(content.message, "工具参数无效");
});
