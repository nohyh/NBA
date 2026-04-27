const prisma = require("../utils/prisma");
const httpError = require("../utils/httpError");
const validtypes = ['pts', 'oppPts', 'offRating', 'defRating', 'reb', 'ast', 'east', 'west'];
const getTeams = async (req, res) => {
    const teams = await prisma.team.findMany({
        include: {
            players: true
        }
    })
    if (!teams) {
        throw httpError(404, "No teams found", "TEAMS_NOT_FOUND");
    }
    return res.status(200).json({ teams });
}
const getTeamById = async (req, res) => {
    const team = await prisma.team.findUnique({
        where: {
            id: parseInt(req.params.id)
        },
        include: {
            players: true,
            seasonStats: true
        }
    })
    if (!team) {
        throw httpError(404, "No team found", "TEAM_NOT_FOUND");
    }
    return res.status(200).json({ team });
}
const getTopTeam = async (req, res) => {
    const type = req.query.type;
    const season = req.query.season;
    if (!validtypes.includes(type)) {
        throw httpError(400, "Invalid type", "INVALID_TYPE");
    }
    let limit =  req.query.limit
    if(limit){
        const parsed = Number(limit);
        if(!Number.isInteger(parsed)){
            throw httpError(400, "limit must be an integer", "INVALID_LIMIT");
        }
        limit = Math.min(Math.max(1, parsed), 28);
    }
    if (type === 'east') {
        const east = await prisma.teamSeasonStat.findMany({
            where: {
                season: season,
                team: {
                    conference: "East"
                }
            },
            include: {
                team: true
            },
            orderBy: {
                winRate: "desc"
            },
            ...(limit && { take: limit }),
        })
        if (!east) {
            throw httpError(404, "No teams found", "TEAMS_NOT_FOUND");
        }
        return res.status(200).json({ teams: east });
    }
    if (type === 'west') {
        const west = await prisma.teamSeasonStat.findMany({
            where: {
                season: season,
                team: {
                    conference: "West"
                }
            },
            include: {
                team: true
            },
            orderBy: {
                winRate: "desc"
            },
            ...(limit && { take: limit }),
        })
        if (!west) {
            throw httpError(404, "No teams found", "TEAMS_NOT_FOUND");
        }
        return res.status(200).json({ teams: west });
    }
    else {
        const rank = await prisma.teamSeasonStat.findMany({
            where: {
                season: season
            },
            orderBy: {
                [type]: "desc"
            },
            ...(limit && { take: limit }),
            include: {
                team: true
            }
        })
        if (!rank) {
            throw httpError(404, "No teams found", "TEAMS_NOT_FOUND");
        }
        return res.status(200).json({ teams: rank });
    }
}

module.exports = { getTeams, getTeamById, getTopTeam };
