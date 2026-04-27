const express = require('express')
const cors = require('cors')
const helmet = require('helmet')
const rateLimit = require('express-rate-limit')
const app = express();

// ── 安全 & 基础中间件 ──
app.use(helmet());
app.use(cors());
app.use(express.json({ limit: '1mb' }));

// ── 限流：登录 / 注册 / AI 聊天 ──
const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 20 });
app.use('/api/users/signin', authLimiter);
app.use('/api/users/signup', authLimiter);
app.use('/api/chat', rateLimit({ windowMs: 60 * 1000, max: 30 }));

// ── 健康检查 ──
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', uptime: process.uptime() });
});

// ── 路由 ──
const teamRoutes = require('./routes/teamRoutes');
const playerRoutes = require('./routes/playerRoutes');
const userRoutes = require('./routes/userRoutes');
const gameRoutes = require('./routes/gameRoutes');
const newsRoutes = require('./routes/newsRoutes');
const chatRoutes = require('./routes/chatRoutes');
const errorHandler = require('./middleware/errorHandler');
app.use('/api', teamRoutes);
app.use('/api', playerRoutes);
app.use('/api', userRoutes);
app.use('/api', gameRoutes);
app.use('/api', newsRoutes);
app.use('/api', chatRoutes);
app.use(errorHandler);
module.exports = app;
