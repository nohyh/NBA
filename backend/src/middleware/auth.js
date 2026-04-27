const { verifyToken } = require("../utils/jwt");
const prisma = require("../utils/prisma");
const httpError = require("../utils/httpError");

const authMiddleware = async (req, res, next) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
        throw httpError(401, "Unauthorized", "UNAUTHORIZED");
    }

    const token = authHeader.split(" ")[1];
    let decoded;
    try {
        decoded = verifyToken(token);
    } catch {
        throw httpError(401, "Unauthorized", "UNAUTHORIZED");
    }

    if (!decoded) {
        throw httpError(401, "Unauthorized", "UNAUTHORIZED");
    }

    const user = await prisma.user.findUnique({
        where: {
            id: decoded.id
        },
        select: {
            id: true,
            username: true,
        }
    })

    if (!user) {
        throw httpError(401, "Unauthorized", "UNAUTHORIZED");
    }

    req.user = user;
    return next();
}

module.exports = authMiddleware;
