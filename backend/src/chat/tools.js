const {
  CURRENT_SEASON,
  CURRENT_SEASON_TYPE,
  PLAYER_METRICS,
  TEAM_METRICS,
} = require("./constants");
const { z } = require("zod");
const { cnDateToEtGameDate, etGameDateToCnDate, getChinaTodayYmd } = require("../utils/dateCn");

function clampLimit(limit, fallback = 5, max = 10) {
  const value = Number.parseInt(limit, 10);
  if (Number.isNaN(value) || value < 1) {
    return fallback;
  }
  return Math.min(value, max);
}

function normalizeString(value) {
  return String(value || "").trim().toLowerCase();
}

function summarizeGame(game) {
  const cnDate = etGameDateToCnDate(game.gameDate) || game.gameDate;
  return {
    id: game.id,
    date: cnDate,
    status: game.status,
    homeTeam: game.homeTeam?.abbreviation || game.homeTeam?.fullName || "-",
    awayTeam: game.awayTeam?.abbreviation || game.awayTeam?.fullName || "-",
    score:
      game.homeTeamScore == null || game.awayTeamScore == null
        ? null
        : `${game.homeTeamScore}-${game.awayTeamScore}`,
  };
}

function buildToolContent(result) {
  return JSON.stringify(result);
}

function safeParseArgs(args) {
  if (!args) {
    return {};
  }

  if (typeof args === "object") {
    return args;
  }

  try {
    return JSON.parse(args);
  } catch (error) {
    return null;
  }
}

const toolSchemas = {
  get_today_mvp: z.object({}).strict(),
  get_games_by_date: z.object({
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  }).strict(),
  get_player_rankings: z.object({
    metric: z.string().optional(),
    season: z.string().optional(),
    seasonType: z.string().optional(),
    limit: z.number().int().optional(),
  }).strict(),
  get_team_rankings: z.object({
    metric: z.string().optional(),
    season: z.string().optional(),
    limit: z.number().int().optional(),
  }).strict(),
  get_latest_news: z.object({
    limit: z.number().int().optional(),
  }).strict(),
  get_player_detail: z.object({
    name: z.string().trim().min(1),
  }).strict(),
  get_team_detail: z.object({
    name: z.string().trim().min(1),
  }).strict(),
  get_team_games: z.object({
    name: z.string().trim().min(1),
  }).strict(),
};

function toToolParameters(schema) {
  const jsonSchema = z.toJSONSchema(schema);
  delete jsonSchema.$schema;
  return jsonSchema;
}

function validateToolArgs(toolName, rawArgs) {
  const args = safeParseArgs(rawArgs);
  if (args == null) {
    return {
      ok: false,
      message: "工具参数不是合法 JSON",
    };
  }

  const result = toolSchemas[toolName].safeParse(args);
  if (!result.success) {
    return {
      ok: false,
      message: "工具参数无效",
    };
  }

  return {
    ok: true,
    args: result.data,
  };
}

async function resolvePlayerByName(prisma, name) {
  const query = normalizeString(name);
  if (!query) {
    return { status: "not_found" };
  }

  const players = await prisma.player.findMany({
    where: {
      fullName: {
        contains: String(name || "").trim(),
      },
    },
    orderBy: { fullName: "asc" },
    take: 6,
    include: {
      team: true,
    },
  });

  // Match exact full names first so short queries can stay ambiguous.
  const exactMatches = players.filter(
    (player) => normalizeString(player.fullName) === query
  );

  if (exactMatches.length === 1) {
    return { status: "ok", entity: exactMatches[0] };
  }

  if (exactMatches.length > 1) {
    return {
      status: "ambiguous",
      candidates: exactMatches.slice(0, 5).map((player) => ({
        id: player.id,
        fullName: player.fullName,
        team: player.team?.abbreviation || player.team?.fullName || null,
      })),
    };
  }

  const fuzzyMatches = players.filter((player) =>
    normalizeString(player.fullName).includes(query)
  );

  if (fuzzyMatches.length === 1) {
    return { status: "ok", entity: fuzzyMatches[0] };
  }

  if (fuzzyMatches.length > 1) {
    return {
      status: "ambiguous",
      candidates: fuzzyMatches.slice(0, 5).map((player) => ({
        id: player.id,
        fullName: player.fullName,
        team: player.team?.abbreviation || player.team?.fullName || null,
      })),
    };
  }

  return { status: "not_found" };
}

async function resolveTeamByName(prisma, name) {
  const query = normalizeString(name);
  if (!query) {
    return { status: "not_found" };
  }

  const teams = await prisma.team.findMany({
    where: {
      OR: [
        { fullName: { contains: String(name || "").trim() } },
        { name: { contains: String(name || "").trim() } },
        { abbreviation: { contains: String(name || "").trim().toUpperCase() } },
      ],
    },
    orderBy: { fullName: "asc" },
    take: 6,
  });

  // Teams support exact matches for full name, short name, and abbreviation.
  const exactMatches = teams.filter((team) => {
    return (
      normalizeString(team.fullName) === query ||
      normalizeString(team.name) === query ||
      normalizeString(team.abbreviation) === query
    );
  });

  if (exactMatches.length === 1) {
    return { status: "ok", entity: exactMatches[0] };
  }

  if (exactMatches.length > 1) {
    return {
      status: "ambiguous",
      candidates: exactMatches.slice(0, 5).map((team) => ({
        id: team.id,
        fullName: team.fullName,
        abbreviation: team.abbreviation,
      })),
    };
  }

  const fuzzyMatches = teams.filter((team) => {
    return (
      normalizeString(team.fullName).includes(query) ||
      normalizeString(team.name).includes(query) ||
      normalizeString(team.abbreviation).includes(query)
    );
  });

  if (fuzzyMatches.length === 1) {
    return { status: "ok", entity: fuzzyMatches[0] };
  }

  if (fuzzyMatches.length > 1) {
    return {
      status: "ambiguous",
      candidates: fuzzyMatches.slice(0, 5).map((team) => ({
        id: team.id,
        fullName: team.fullName,
        abbreviation: team.abbreviation,
      })),
    };
  }

  return { status: "not_found" };
}

function createChatTools({
  prisma,
  currentSeason = CURRENT_SEASON,
  currentSeasonType = CURRENT_SEASON_TYPE,
  now = () => new Date(),
} = {}) {
  if (!prisma) {
    throw new Error("prisma is required");
  }

  const handlers = {
    async get_today_mvp() {
      const cnToday = getChinaTodayYmd(now());
      const etDateStr = cnDateToEtGameDate(cnToday);

      if (!etDateStr) {
        return {
          status: "not_found",
          message: "无法计算今天对应的比赛日",
        };
      }

      let queryEtDate = etDateStr;
      let rows = await prisma.playerGameLog.findMany({
        where: {
          gameDate: {
            startsWith: queryEtDate,
          },
        },
        include: {
          player: true,
        },
      });

      if (!rows.length) {
        const latestLog = await prisma.playerGameLog.findFirst({
          where: {
            gameDate: {
              lte: etDateStr,
            },
          },
          orderBy: {
            gameDate: "desc",
          },
          select: {
            gameDate: true,
          },
        });

        const latestDate = latestLog?.gameDate?.slice(0, 10);
        if (latestDate) {
          queryEtDate = latestDate;
          rows = await prisma.playerGameLog.findMany({
            where: {
              gameDate: {
                startsWith: queryEtDate,
              },
            },
            include: {
              player: true,
            },
          });
        }
      }
      if (!rows.length) {
        return {
          status: "not_found",
          message: "数据库里没有今天可用的 MVP 数据",
        };
      }

      const mvp = rows.reduce((best, current) => {
        const score = (item) =>
          (item.pts || 0) +
          (item.ast || 0) * 1.2 +
          (item.reb || 0) +
          ((item.stl || 0) + (item.blk || 0)) * 2 -
          (item.tov || 0) * 1.5;

        return score(current) > score(best) ? current : best;
      }, rows[0]);

      return {
        status: "ok",
        date: etGameDateToCnDate(queryEtDate) || cnToday,
        mvp: {
          fullName: mvp.player.fullName,
          matchup: mvp.matchup,
          pts: mvp.pts,
          reb: mvp.reb,
          ast: mvp.ast,
          stl: mvp.stl,
          blk: mvp.blk,
        },
      };
    },

    async get_games_by_date({ date }) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(String(date || ""))) {
        return {
          status: "not_found",
          message: "日期格式无效，请使用 YYYY-MM-DD",
        };
      }

      const etDate = cnDateToEtGameDate(date);
      if (!etDate) {
        return {
          status: "not_found",
          message: "日期格式无效，请使用 YYYY-MM-DD",
        };
      }

      const games = await prisma.game.findMany({
        where: {
          gameDate: etDate,
        },
        include: {
          homeTeam: true,
          awayTeam: true,
        },
        orderBy: {
          id: "asc",
        },
      });

      if (!games.length) {
        return {
          status: "not_found",
          date,
          message: "这一天没有比赛数据",
        };
      }

      return {
        status: "ok",
        date,
        games: games.map(summarizeGame),
      };
    },

    async get_player_rankings({
      metric = "pts",
      season = currentSeason,
      seasonType = currentSeasonType,
      limit = 5,
    }) {
      const normalizedMetric = PLAYER_METRICS.includes(metric) ? metric : "pts";
      const safeLimit = clampLimit(limit, 5, 10);

      const leaders = await prisma.playerSeasonStat.findMany({
        where: {
          season,
          seasonType,
        },
        orderBy: {
          [normalizedMetric]: "desc",
        },
        take: safeLimit,
        include: {
          player: {
            include: {
              team: true,
            },
          },
        },
      });

      if (!leaders.length) {
        return {
          status: "not_found",
          metric: normalizedMetric,
          season,
          seasonType,
          message: "数据库里没有对应的球员排行数据",
        };
      }

      return {
        status: "ok",
        metric: normalizedMetric,
        season,
        seasonType,
        rankings: leaders.map((item, index) => ({
          rank: index + 1,
          fullName: item.player.fullName,
          team: item.player.team?.abbreviation || null,
          value: item[normalizedMetric],
        })),
      };
    },

    async get_team_rankings({
      metric = "east",
      season = currentSeason,
      limit = 5,
    }) {
      const normalizedMetric = TEAM_METRICS.includes(metric) ? metric : "east";
      const safeLimit = clampLimit(limit, 5, 10);

      let teams;
      if (normalizedMetric === "east" || normalizedMetric === "west") {
        teams = await prisma.teamSeasonStat.findMany({
          where: {
            season,
            team: {
              conference: normalizedMetric === "east" ? "East" : "West",
            },
          },
          take: safeLimit,
          include: {
            team: true,
          },
          orderBy: {
            winRate: "desc",
          },
        });
      } else {
        teams = await prisma.teamSeasonStat.findMany({
          where: {
            season,
          },
          take: safeLimit,
          include: {
            team: true,
          },
          orderBy: {
            [normalizedMetric]: "desc",
          },
        });
      }

      if (!teams.length) {
        return {
          status: "not_found",
          metric: normalizedMetric,
          season,
          message: "数据库里没有对应的球队排行数据",
        };
      }

      return {
        status: "ok",
        metric: normalizedMetric,
        season,
        rankings: teams.map((item, index) => ({
          rank: index + 1,
          fullName: item.team.fullName,
          abbreviation: item.team.abbreviation,
          wins: item.wins,
          losses: item.losses,
          value:
            normalizedMetric === "east" || normalizedMetric === "west"
              ? item.winRate
              : item[normalizedMetric],
        })),
      };
    },

    async get_latest_news({ limit = 5 }) {
      const safeLimit = clampLimit(limit, 5, 10);
      const news = await prisma.news.findMany({
        orderBy: {
          createdAt: "desc",
        },
        take: safeLimit,
      });

      if (!news.length) {
        return {
          status: "not_found",
          message: "数据库里没有新闻数据",
        };
      }

      return {
        status: "ok",
        news: news.map((item) => ({
          title: item.title,
          source: item.source,
          date:
            item.createdAt instanceof Date
              ? item.createdAt.toISOString().slice(0, 10)
              : String(item.createdAt).slice(0, 10),
          url: item.url,
        })),
      };
    },

    async get_player_detail({ name }) {
      const resolved = await resolvePlayerByName(prisma, name);
      if (resolved.status !== "ok") {
        return resolved;
      }

      const player = await prisma.player.findUnique({
        where: {
          id: resolved.entity.id,
        },
        include: {
          team: true,
          seasonStats: {
            where: {
              season: currentSeason,
              seasonType: currentSeasonType,
            },
            orderBy: {
              updatedAt: "desc",
            },
            take: 1,
          },
          gameLogs: {
            orderBy: {
              gameDate: "desc",
            },
            take: 5,
          },
        },
      });

      if (!player) {
        return {
          status: "not_found",
          message: "数据库里没有该球员详情",
        };
      }

      const latestSeason = player.seasonStats?.[0];
      return {
        status: "ok",
        player: {
          fullName: player.fullName,
          team: player.team?.fullName || null,
          position: player.position || null,
          jersey: player.jersey || null,
          country: player.country || null,
          season: latestSeason
            ? {
                season: latestSeason.season,
                seasonType: latestSeason.seasonType,
                pts: latestSeason.pts,
                reb: latestSeason.reb,
                ast: latestSeason.ast,
                stl: latestSeason.stl,
                blk: latestSeason.blk,
                eff: latestSeason.eff,
              }
            : null,
          recentGames: (player.gameLogs || []).map((log) => ({
            date: etGameDateToCnDate(log.gameDate) || log.gameDate,
            matchup: log.matchup,
            wl: log.wl,
            pts: log.pts,
            reb: log.reb,
            ast: log.ast,
          })),
        },
      };
    },

    async get_team_detail({ name }) {
      const resolved = await resolveTeamByName(prisma, name);
      if (resolved.status !== "ok") {
        return resolved;
      }

      const team = await prisma.team.findUnique({
        where: {
          id: resolved.entity.id,
        },
        include: {
          seasonStats: {
            where: {
              season: currentSeason,
            },
            take: 1,
          },
        },
      });

      if (!team) {
        return {
          status: "not_found",
          message: "数据库里没有该球队详情",
        };
      }

      const currentStats = team.seasonStats?.[0];
      return {
        status: "ok",
        team: {
          fullName: team.fullName,
          abbreviation: team.abbreviation,
          conference: team.conference,
          wins: team.wins,
          losses: team.losses,
          rank: team.rank,
          yearFounded: team.yearFounded || null,
          championship: team.championship || null,
          season: currentStats
            ? {
                season: currentStats.season,
                pts: currentStats.pts,
                oppPts: currentStats.oppPts,
                reb: currentStats.reb,
                ast: currentStats.ast,
                offRating: currentStats.offRating,
                defRating: currentStats.defRating,
              }
            : null,
        },
      };
    },

    async get_team_games({ name }) {
      const resolved = await resolveTeamByName(prisma, name);
      if (resolved.status !== "ok") {
        return resolved;
      }

      const team = resolved.entity;
      const games = await prisma.game.findMany({
        where: {
          OR: [{ homeTeamId: team.id }, { awayTeamId: team.id }],
        },
        include: {
          homeTeam: true,
          awayTeam: true,
        },
        orderBy: {
          gameDate: "asc",
        },
      });

      if (!games.length) {
        return {
          status: "not_found",
          message: "数据库里没有该球队的比赛数据",
        };
      }

      const todayCn = getChinaTodayYmd(now());
      const upcoming = games.filter((game) => {
        const cnDate = etGameDateToCnDate(game.gameDate) || game.gameDate;
        return cnDate >= todayCn;
      });

      // Prefer upcoming games; otherwise fall back to the most recent results.
      const selected = upcoming.length > 0 ? upcoming.slice(0, 5) : games.slice(-5).reverse();

      return {
        status: "ok",
        team: team.fullName,
        mode: upcoming.length > 0 ? "upcoming" : "recent",
        games: selected.map(summarizeGame),
      };
    },
  };

  const toolDefinitions = [
    {
      type: "function",
      function: {
        name: "get_today_mvp",
        description: "查询今天可用的 NBA 今日 MVP 数据。",
        parameters: toToolParameters(toolSchemas.get_today_mvp),
      },
    },
    {
      type: "function",
      function: {
        name: "get_games_by_date",
        description: "按中国日期查询当天的比赛列表。",
        parameters: toToolParameters(toolSchemas.get_games_by_date),
      },
    },
    {
      type: "function",
      function: {
        name: "get_player_rankings",
        description: "查询球员排行。支持的 metric: pts, reb, ast, stl, blk, min, fgPct, tppPct, ftPct, eff。",
        parameters: toToolParameters(toolSchemas.get_player_rankings),
      },
    },
    {
      type: "function",
      function: {
        name: "get_team_rankings",
        description: "查询球队排行。支持的 metric: east, west, pts, oppPts, reb, ast, offRating, defRating。",
        parameters: toToolParameters(toolSchemas.get_team_rankings),
      },
    },
    {
      type: "function",
      function: {
        name: "get_latest_news",
        description: "查询最新 NBA 新闻。",
        parameters: toToolParameters(toolSchemas.get_latest_news),
      },
    },
    {
      type: "function",
      function: {
        name: "get_player_detail",
        description: "按球员姓名查询详情和最近比赛。",
        parameters: toToolParameters(toolSchemas.get_player_detail),
      },
    },
    {
      type: "function",
      function: {
        name: "get_team_detail",
        description: "按球队名称或缩写查询球队详情。",
        parameters: toToolParameters(toolSchemas.get_team_detail),
      },
    },
    {
      type: "function",
      function: {
        name: "get_team_games",
        description: "按球队名称或缩写查询该球队最近或即将到来的比赛。",
        parameters: toToolParameters(toolSchemas.get_team_games),
      },
    },
  ];

  async function executeToolCalls(toolCalls) {
    return Promise.all(
      toolCalls.map(async (toolCall) => {
        const toolName = toolCall?.function?.name;

        if (!toolName || !handlers[toolName]) {
          return {
            role: "tool",
            tool_call_id: toolCall?.id,
            content: buildToolContent({
              status: "error",
              message: "不支持的工具调用",
            }),
          };
        }

        const validation = validateToolArgs(toolName, toolCall?.function?.arguments);
        if (!validation.ok) {
          return {
            role: "tool",
            tool_call_id: toolCall.id,
            content: buildToolContent({
              status: "error",
              message: validation.message,
            }),
          };
        }

        try {
          const result = await handlers[toolName](validation.args);
          return {
            role: "tool",
            tool_call_id: toolCall.id,
            content: buildToolContent(result),
          };
        } catch (error) {
          return {
            role: "tool",
            tool_call_id: toolCall.id,
            content: buildToolContent({
              status: "error",
              message: "查询工具执行失败",
            }),
          };
        }
      })
    );
  }

  return {
    executeToolCalls,
    handlers,
    resolvePlayerByName: (name) => resolvePlayerByName(prisma, name),
    resolveTeamByName: (name) => resolveTeamByName(prisma, name),
    toolDefinitions,
  };
}

module.exports = {
  createChatTools,
  resolvePlayerByName,
  resolveTeamByName,
};
