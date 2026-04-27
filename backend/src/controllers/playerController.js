const prisma = require("../utils/prisma");
const httpError = require("../utils/httpError");
const { cnDateToEtGameDate, etGameDateToCnDate, getChinaTodayYmd } = require("../utils/dateCn");
const CURRENT_SEASON = process.env.CURRENT_SEASON || "2025-26";
const CURRENT_SEASON_TYPE = process.env.CURRENT_SEASON_TYPE || "Regular Season";
const ALL_TYPES = [
    'pts', 'reb', 'ast', 'stl', 'blk', 'tov', 'min',
    'fgPct', 'tppPct', 'ftPct', 'fgm', 'fga', 'fg3m', 'fg3a', 'ftm', 'fta',
    'oreb', 'dreb', 'eff', 'astTov', 'stlTov'
]
const getPlayers = async (req, res) => {
    const { limit = 20, offset = 0, search = "" } = req.query;
    //if search exists then search in name
    const where = search ? {
        fullName: {
            contains: search,
        }
    } : {};
    const players = await prisma.player.findMany({
        where,
        orderBy: { fullName: 'asc' },
        take: parseInt(limit),
        skip: parseInt(offset),
        include: {
            seasonStats: true,
            team: true
        }
    })
    const totalPlayers = await prisma.player.count({ where });
    return res.status(200).json({ players, totalPlayers });
}
const getPlayerById = async (req, res) => {
    const player = await prisma.player.findUnique({
        where: { id: parseInt(req.params.id) },
        include: {
            seasonStats: {
                where: {
                    season: CURRENT_SEASON,
                    seasonType: CURRENT_SEASON_TYPE,
                },
                orderBy: {
                    updatedAt: "desc",
                },
                take: 1,
            },
            team: true,
            gameLogs: {
                orderBy: {
                    gameDate: "desc"
                },
                take: 5
            }
        }
    })
    if (!player) {
        throw httpError(404, "No player found", "PLAYER_NOT_FOUND");
    }

    // Normalize recent game logs date for China UI.
    // gameDate is now a plain YYYY-MM-DD string (ET date).
    if (player.gameLogs?.length) {
        player.gameLogs = player.gameLogs.map((log) => ({
            ...log,
            gameDate: etGameDateToCnDate(log.gameDate) || log.gameDate,
            gameDateEt: log.gameDate,
        }));
    }
    return res.status(200).json({ player });
}

const getLeaders = async (req, res) => {
    const { type, limit: rawLimit, season = CURRENT_SEASON, seasonType = CURRENT_SEASON_TYPE } = req.query;
    if (!type || !rawLimit) {
        throw httpError(400, "Missing type or limit", "MISSING_QUERY");
    }
    const limit = Number(rawLimit);
    if (!Number.isInteger(limit)) {
        throw httpError(400, "limit must be an integer", "INVALID_LIMIT");
    }
    const safeLimit = Math.min(Math.max(limit, 1), 100);
    let types;
    if (type === 'all') {
        types = ALL_TYPES;
    }
    else {
        types = type.split(",");
        if (types.some(t => !ALL_TYPES.includes(t))) {
            throw httpError(400, "Invalid type", "INVALID_TYPE");
        }
    }
    const leaders = await Promise.all(
        types.map(async (type) => {
            const leader = await prisma.playerSeasonStat.findMany({
                where: {
                    season,
                    seasonType,
                },
                orderBy: {
                    [type]: "desc"
                },
                take: safeLimit,
                include: {
                    player: true
                }
            })
            return { type, leader }
        })
    )
    return res.status(200).json({ leaders });
}
const mvpOfToday = async (req, res) => {
    // China-only contract:
    // - "Today" is Asia/Shanghai calendar date.
    // - MVP is computed from the ET game date that maps to China "today".
    const cnToday = getChinaTodayYmd();
    const etDateStr = cnDateToEtGameDate(cnToday);
    if (!etDateStr) {
        throw httpError(500, "Failed to compute ET date", "DATE_COMPUTE_FAILED");
    }

    // Match by calendar date to support both YYYY-MM-DD and DateTime-like storage.
    let queryEtDate = etDateStr;
    let playerOfToday = await prisma.$queryRaw`
        SELECT pgl.*, p.id as player_id, p.firstName, p.lastName, p.fullName, p.headshotUrl, p.position, p.jersey
        FROM PlayerGameLog pgl
        JOIN Player p ON pgl.playerId = p.id
        WHERE substr(pgl.gameDate, 1, 10) = ${queryEtDate}
    `;

    // Fallback to latest available game date if today's ET date has no logs yet.
    if (playerOfToday.length === 0) {
        const latestDateRows = await prisma.$queryRaw`
            SELECT substr(gameDate, 1, 10) as latestDate
            FROM PlayerGameLog
            WHERE substr(gameDate, 1, 10) <= ${etDateStr}
            ORDER BY substr(gameDate, 1, 10) DESC
            LIMIT 1
        `;
        const latestDate = latestDateRows?.[0]?.latestDate;
        if (latestDate) {
            queryEtDate = latestDate;
            playerOfToday = await prisma.$queryRaw`
                SELECT pgl.*, p.id as player_id, p.firstName, p.lastName, p.fullName, p.headshotUrl, p.position, p.jersey
                FROM PlayerGameLog pgl
                JOIN Player p ON pgl.playerId = p.id
                WHERE substr(pgl.gameDate, 1, 10) = ${queryEtDate}
            `;
        }
    }

    if (playerOfToday.length === 0) {
        return res.status(200).json({ mvp: null, message: "No player found" });
    }
    const mvpRaw = playerOfToday.reduce((prev, curr) => {
        const getScore = (p) => (p.pts || 0) + (p.ast || 0) * 1.2 + (p.reb || 0) + ((p.stl || 0) + (p.blk || 0)) * 2 - (p.tov || 0) * 1.5;
        return getScore(curr) > getScore(prev) ? curr : prev;
    }, playerOfToday[0]);

    // Format to match expected structure
    const mvp = {
        id: mvpRaw.id,
        gameId: mvpRaw.gameId,
        // Return China date for UI while keeping ET date for debugging.
        gameDate: etGameDateToCnDate(queryEtDate) || cnToday,
        gameDateEt: queryEtDate,
        matchup: mvpRaw.matchup,
        pts: mvpRaw.pts,
        reb: mvpRaw.reb,
        ast: mvpRaw.ast,
        stl: mvpRaw.stl,
        blk: mvpRaw.blk,
        player: {
            id: mvpRaw.player_id,
            firstName: mvpRaw.firstName,
            lastName: mvpRaw.lastName,
            fullName: mvpRaw.fullName,
            headshotUrl: mvpRaw.headshotUrl,
            position: mvpRaw.position,
            jersey: mvpRaw.jersey
        }
    };
    return res.status(200).json({ mvp });
}

const getTopPlayer = async (req, res) => {
    const page = Number(req.query.page);
    const limit = Number(req.query.limit);
    if (!Number.isInteger(page) || !Number.isInteger(limit)) {
        throw httpError(400, "page and limit must be integers", "INVALID_PAGINATION");
    }
    const safePage = Math.max(page, 1);
    const safeLimit = Math.min(Math.max(limit, 1), 100);
    //确保limit 和page 是安全的数字
    const season = req.query.season;
    const seasonType = req.query.seasonType;
    if(!ALL_TYPES.includes(req.query.dataType)){
        throw httpError(400, "Invalid type", "INVALID_TYPE");
    }
    const dataType = req.query.dataType;
    const players = await prisma.playerSeasonStat.findMany({
        where: {
            season: season,
            seasonType: seasonType
        },
        orderBy: {
            [dataType]: "desc"
        },
        include: {
            player: {
                include: {
                    team: true
                }
            }
        },
        take: safeLimit,
        skip: (safePage - 1) * safeLimit
    })
    const totalPlayers = await prisma.playerSeasonStat.count({
        where: {
            season: season,
            seasonType: seasonType
        }
    })
    return res.status(200).json({ players, totalPlayers });
}

const getPlayerByTeam = async (req, res) => {
    const teamId = parseInt(req.params.teamId);
    const players = await prisma.player.findMany({
        where: {
            teamId: teamId
        },
        include: {
            seasonStats: {
                where: {
                    season: CURRENT_SEASON,
                    seasonType: CURRENT_SEASON_TYPE,
                },
                orderBy: {
                    updatedAt: "desc",
                },
                take: 1,
            },
            team: true,
        },
        orderBy: {
            fullName: "asc",
        },
    })
    return res.status(200).json({ players });
}

const searchPlayer = async (req, res) => {
    const search = String(req.query.search || "").trim();
    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 20);
    if (!Number.isInteger(page) || !Number.isInteger(limit)) {
        throw httpError(400, "page and limit must be integers", "INVALID_PAGINATION");
    }
    if (!search) {
        return res.status(200).json({ players: [], totalPlayers: 0 });
    }
    const safePage = Math.max(page, 1);
    const safeLimit = Math.min(Math.max(limit, 1), 100);
    const where = {
        fullName: {
            contains: search
        }
    };
    const players = await prisma.player.findMany({
        where,
        take:safeLimit,
        skip:(safePage-1)*safeLimit,
        include: {
            team: true
        },
        orderBy: {
            fullName: "asc"
        }
    })
    const  totalPlayers = await prisma.player.count({
        where
    }) 
    return res.status(200).json({ players ,totalPlayers});
}

module.exports = { getPlayers, getPlayerById, getLeaders, mvpOfToday, getTopPlayer, getPlayerByTeam, searchPlayer }
