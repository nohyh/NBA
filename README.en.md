<p align="right"><strong>English</strong> | <a href="./README.md">简体中文</a></p>

# NBA Data Platform

A full-stack NBA data application covering games, players, teams, schedules, rankings, news, and user accounts, backed by a dedicated local data synchronization pipeline.

> The goal of this project is to connect the full chain of data ingestion, backend APIs, frontend data products, and user features rather than building a static dashboard.

## Features

- Game list and game details
- Player profiles and player rankings
- Team profiles and team rankings
- Schedule calendar
- NBA news
- Search
- Login and user profile
- Local NBA data synchronization scripts

## Tech Stack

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

The `python_engine/` directory contains scripts for:

- game synchronization
- game-log synchronization
- player profiles and player statistics
- team statistics
- quarter scores
- news synchronization

## Architecture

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

## Project Structure

```text
NBA/
├── frontend/        # React + Vite frontend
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
├── python_engine/   # NBA data initialization and sync scripts
└── DEPLOY.md
```

## Local Development

### Frontend

```bash
cd frontend
npm install
npm run dev
```

### Backend

```bash
cd backend
npm install
node src/server.js
```

To rebuild or refresh NBA data, run the corresponding scripts under `python_engine/`.

## Why This Project

This project was built as a practical exercise in shipping a complete data-driven web product: not only UI pages, but also data synchronization, database design, REST APIs, authentication, and frontend query caching.

I later used this project as a base for exploring natural-language data querying and AI-assisted analytics, making it a bridge between my earlier full-stack work and later AI application development.
