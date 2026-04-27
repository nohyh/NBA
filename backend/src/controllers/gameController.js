const prisma = require("../utils/prisma");
const httpError = require("../utils/httpError");
const { cnDateToEtGameDate, etGameDateToCnDate } = require("../utils/dateCn");

const mapGameToCn = (game) => {
    return {
        ...game,
        gameDate: etGameDateToCnDate(game.gameDate) || game.gameDate,
        gameDateEt: game.gameDate,
    };
};

const getGameByDate = async (req, res) => {
    const { date } = req.query;
    if (!date) {
        throw httpError(400, "Missing date", "MISSING_DATE");
    }

    // China-only contract:
    // - Client sends China calendar date (YYYY-MM-DD).
    // - DB stores ET game date (YYYY-MM-DD).
    // - cnDate corresponds to etDate = cnDate - 1 day.
    const etDateStr = cnDateToEtGameDate(date);
    if (!etDateStr) {
        throw httpError(400, "Invalid date format, expected YYYY-MM-DD", "INVALID_DATE_FORMAT");
    }

    const games = await prisma.game.findMany({
        where: { gameDate: etDateStr },
        include: { homeTeam: true, awayTeam: true },
        orderBy: { id: "asc" },
    });

    const formattedGames = games.map(mapGameToCn);
    if (!formattedGames.length) {
        throw httpError(404, "No game found", "GAME_NOT_FOUND");
    }
    return res.status(200).json({ games: formattedGames });
}

const getGameByTeam = async (req, res) => {
    const teamId = parseInt(req.params.teamId);
    if (Number.isNaN(teamId)) {
        throw httpError(400, "Invalid teamId", "INVALID_TEAM_ID");
    }

    const games = await prisma.game.findMany({
        where: {
            OR: [
                { homeTeamId: teamId },
                { awayTeamId: teamId }
            ]
        },
        include: {
            homeTeam: true,
            awayTeam: true
        },
        orderBy: {
            gameDate: "asc"
        }
    })
    if (!games || !games.length) {
        throw httpError(404, "No game found", "GAME_NOT_FOUND");
    }

    const formatted = games.map(mapGameToCn);

    return res.status(200).json({ games: formatted });
}

const getGameDetail = async (req, res) => {
    const { gameId } = req.params;
    const parsedGameId = parseInt(gameId);
    if (Number.isNaN(parsedGameId)) {
        throw httpError(400, "Invalid gameId", "INVALID_GAME_ID");
    }

    const game = await prisma.game.findUnique({
        where: {
            id: parsedGameId
        },
        include: {
            homeTeam: true,
            awayTeam: true,
        }
    })
    if (!game) {
        throw httpError(404, "No game found", "GAME_NOT_FOUND");
    }
    const formattedGame = mapGameToCn(game);
    const playerLog = await prisma.playerGameLog.findMany({
        where: {
            gameId: game.gameId
        },
        include: {
            player: { include: { team: true } }
        }
    })
    const homePlayers = playerLog.filter(log => log.player.teamId === game.homeTeamId);
    const awayPlayers = playerLog.filter(log => log.player.teamId === game.awayTeamId);
    return res.status(200).json({ game: formattedGame, homePlayers, awayPlayers });
}

module.exports = {
    getGameByDate,
    getGameByTeam,
    getGameDetail
}
