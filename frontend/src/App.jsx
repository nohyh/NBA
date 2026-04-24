import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import Home from './pages/Home'
import Layout from './components/Layout'
import Search from './pages/search'
import Gamecalendar from './pages/Gamecalendar'
import TeamRank from './pages/teamRank'
import PlayerRank from './pages/playerRank'
import Profile from './pages/Profile'
import Player from './pages/Player'
import {AuthProvider}  from './context/AuthContext.jsx'
import Team from './pages/Team'
import Game from './pages/Game'
function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
      <Routes>
        <Route element={<Layout/>}>
          <Route path="/" element={<Home />} />
          <Route path="/search" element={<Search />} />
          <Route path="/calendar" element={<Gamecalendar />} />
          <Route path="/team-rank" element={<TeamRank />} />
          <Route path="/player-rank" element={<PlayerRank />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/player/:playerId" element={<Player/>} />
          <Route path="/team/:teamId" element={<Team/>} />
          <Route path="/game/:gameId" element={<Game/>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
      </AuthProvider>
    </BrowserRouter>
  )
}

export default App
