const prisma = require("../utils/prisma");
const httpError = require("../utils/httpError");
const bcrypt = require("bcryptjs");
const { signToken } = require("../utils/jwt");

const CURRENT_SEASON = process.env.CURRENT_SEASON || "2025-26";
const CURRENT_SEASON_TYPE = process.env.CURRENT_SEASON_TYPE || "Regular Season";

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const withWriteRetry = async (fn, retries = 2) => {
  let attempt = 0;
  while (true) {
    try {
      return await fn();
    } catch (error) {
      const msg = String(error?.message || "").toLowerCase();
      const isLocked = msg.includes("database is locked") || msg.includes("sqlite_busy");
      if (!isLocked || attempt >= retries) {
        throw error;
      }
      attempt += 1;
      await sleep(120 * attempt);
    }
  }
};

const signUp = async (req, res) => {
  const { username, password } = req.body.user;
  const isUserExist = await prisma.user.findFirst({
    where: { username },
  });
  if (isUserExist) {
    throw httpError(400, "User already exists", "USER_ALREADY_EXISTS");
  }

  const hashedPassword = await bcrypt.hash(password, 10);
  const user = await prisma.user.create({
    data: { username, password: hashedPassword },
  });
  const token = signToken(user.id);
  return res.status(201).json({ user: { username: user.username }, token });
};

const signIn = async (req, res) => {
  const { username, password } = req.body.user;
  const user = await prisma.user.findUnique({ where: { username } });
  if (!user) {
    throw httpError(404, "User not found", "USER_NOT_FOUND");
  }

  const isPasswordValid = await bcrypt.compare(password, user.password);
  if (!isPasswordValid) {
    throw httpError(401, "Invalid credentials", "INVALID_CREDENTIALS");
  }

  const token = signToken(user.id);
  return res.status(200).json({ user: { username: user.username }, token });
};

const signOut = async (req, res) => {
  return res.status(200).json({ message: "User logged out" });
};

const getUser = async (req, res) => {
  const user = await prisma.user.findUnique({
    where: { id: req.user.id },
    include: {
      favoritePlayers: {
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
      },
      favoriteTeams: true,
    },
  });

  if (!user) {
    throw httpError(404, "User not found", "USER_NOT_FOUND");
  }

  delete user.password;
  return res.status(200).json({ user });
};

const checkUsername = async (req, res) => {
  const user = await prisma.user.findUnique({
    where: { username: req.query.username },
  });
  return res.json({ exists: !!user });
};

const favoritePlayer = async (req, res) => {
  const playerId = Number.parseInt(req.params.playerId, 10);
  if (Number.isNaN(playerId)) {
    throw httpError(400, "Invalid playerId", "INVALID_PLAYER_ID");
  }

  const exists = await prisma.user.findFirst({
    where: {
      id: req.user.id,
      favoritePlayers: { some: { id: playerId } },
    },
    select: { id: true },
  });

  if (!exists) {
    await withWriteRetry(() =>
      prisma.user.update({
        where: { id: req.user.id },
        data: { favoritePlayers: { connect: { id: playerId } } },
      })
    );
  }

  const player = await prisma.player.findUnique({
    where: { id: playerId },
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
  });

  return res.status(200).json({ player });
};

const unfavoritePlayer = async (req, res) => {
  const playerId = Number.parseInt(req.params.playerId, 10);
  if (Number.isNaN(playerId)) {
    throw httpError(400, "Invalid playerId", "INVALID_PLAYER_ID");
  }

  const exists = await prisma.user.findFirst({
    where: {
      id: req.user.id,
      favoritePlayers: { some: { id: playerId } },
    },
    select: { id: true },
  });

  if (exists) {
    await withWriteRetry(() =>
      prisma.user.update({
        where: { id: req.user.id },
        data: { favoritePlayers: { disconnect: { id: playerId } } },
      })
    );
  }

  return res.status(200).json({ message: "Player unfavorited" });
};

const favoriteTeam = async (req, res) => {
  const teamId = Number.parseInt(req.params.teamId, 10);
  if (Number.isNaN(teamId)) {
    throw httpError(400, "Invalid teamId", "INVALID_TEAM_ID");
  }

  const exists = await prisma.user.findFirst({
    where: {
      id: req.user.id,
      favoriteTeams: { some: { id: teamId } },
    },
    select: { id: true },
  });

  if (!exists) {
    await withWriteRetry(() =>
      prisma.user.update({
        where: { id: req.user.id },
        data: { favoriteTeams: { connect: { id: teamId } } },
      })
    );
  }

  const team = await prisma.team.findUnique({ where: { id: teamId } });
  return res.status(200).json({ team });
};

const unfavoriteTeam = async (req, res) => {
  const teamId = Number.parseInt(req.params.teamId, 10);
  if (Number.isNaN(teamId)) {
    throw httpError(400, "Invalid teamId", "INVALID_TEAM_ID");
  }

  const exists = await prisma.user.findFirst({
    where: {
      id: req.user.id,
      favoriteTeams: { some: { id: teamId } },
    },
    select: { id: true },
  });

  if (exists) {
    await withWriteRetry(() =>
      prisma.user.update({
        where: { id: req.user.id },
        data: { favoriteTeams: { disconnect: { id: teamId } } },
      })
    );
  }

  return res.status(200).json({ message: "Team unfavorited" });
};

const updateUser = async (req, res) => {
  const { username, password, newPassword } = req.body;
  if (typeof username !== "string" || username.trim().length === 0) {
    throw httpError(400, "Invalid userName", "INVALID_USERNAME");
  }

  const nextUsername = username.trim();
  const isUserExist = await prisma.user.findFirst({
    where: { username: nextUsername, NOT: { id: req.user.id } },
  });
  if (isUserExist) {
    throw httpError(409, "username conflict", "USERNAME_CONFLICT");
  }
  if (newPassword && !password) {
    throw httpError(400, "Missing current password", "MISSING_CURRENT_PASSWORD");
  }
  if (newPassword && password) {
    const rightPassword = (await prisma.user.findFirst({
      where: { id: req.user.id },
      select: { password: true }
    })).password;
    const isPasswordValid = await bcrypt.compare(password, rightPassword);
    if (!isPasswordValid) {
      throw httpError(400, "Current password is incorrect", "INVALID_CURRENT_PASSWORD");
    }
  }

  const user = await prisma.user.update({
    where: { id: req.user.id },
    data: {
      username: nextUsername,
      ...(newPassword && { password: await bcrypt.hash(newPassword, 10) }),
    },
  });

  return res.status(200).json({ user: { username: user.username } });
};

module.exports = {
  signUp,
  signIn,
  signOut,
  getUser,
  checkUsername,
  favoritePlayer,
  unfavoritePlayer,
  favoriteTeam,
  unfavoriteTeam,
  updateUser,
};
