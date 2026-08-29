<p align="right"><a href="./README.en.md">English</a> | <strong>简体中文</strong></p>

# NBA Data Platform · NBA 数据平台

一个围绕 NBA 数据构建的全栈应用，包含比赛、球员、球队、赛程、排名、新闻与用户系统，并通过独立的数据同步脚本维护本地数据。

> 这个项目的重点是把“数据采集 / 同步 + 后端 API + 前端数据产品 + 用户系统”完整串起来，而不是只做一个静态展示页。

## 主要功能

- 比赛列表与比赛详情
- 球员信息与球员排名
- 球队信息与球队排名
- 赛程日历
- NBA 新闻
- 搜索
- 登录 / 用户资料
- 本地 NBA 数据同步脚本

## 技术栈

### Frontend

- React 19
- Vite 7
- React Router
- TanStack Query
- Radix UI
- Tailwind CSS
- Axios

### Backend

- Node.js
- Express 5
- Prisma
- SQLite / Better SQLite3
- JWT
- bcrypt

### Data Pipeline

`python_engine/` 中维护独立的数据同步脚本，包括：

- 比赛同步
- 比赛日志同步
- 球员资料与球员统计同步
- 球队统计同步
- 单节比分同步
- 新闻同步

## 架构

```text
NBA Data Sources
      │
      ▼
Python Sync Engine
      │
      ▼
SQLite / Prisma
      │
      ▼
Express REST API
      │
      ▼
React + TanStack Query
      │
      ├── Games
      ├── Players
      ├── Teams
      ├── Rankings
      ├── Calendar
      ├── Search
      └── User Profile
```

## 项目结构

```text
NBA/
├── frontend/        # React + Vite 前端
│   └── src/
│       ├── pages/
│       ├── components/
│       ├── api/
│       ├── context/
│       └── services/
├── backend/         # Express + Prisma API
│   ├── prisma/
│   └── src/
│       ├── controllers/
│       ├── middleware/
│       ├── routes/
│       └── utils/
├── python_engine/   # NBA 数据初始化与同步脚本
└── DEPLOY.md
```

## 本地运行

### 前端

```bash
cd frontend
npm install
npm run dev
```

### 后端

```bash
cd backend
npm install
node src/server.js
```

如果需要重新初始化或同步 NBA 数据，可进入 `python_engine/` 运行对应 Python 脚本。

## 为什么做这个项目

这个项目是我用来练习完整数据型 Web 产品的一次实践：不仅实现页面，还把数据同步、数据库设计、REST API、鉴权与前端查询缓存串在一起。

后续在这个项目上也继续探索过自然语言查询与 AI 数据助手方向，因此它也是我从传统全栈逐步走向 AI 应用开发的一个过渡项目。
