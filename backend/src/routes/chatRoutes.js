const express = require("express");
const authMiddleware = require("../middleware/auth");
const chatController = require("../controllers/chatController");

const router = express.Router();

router.post("/chat/stream", authMiddleware, chatController.chatStream);

module.exports = router;
