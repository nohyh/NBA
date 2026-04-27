import { useTopTeam } from "../hooks/useTeam"
import { useNavigate } from "react-router-dom"
import { Button } from "@/components/ui/button"
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { useState } from 'react'
import { Trophy, TrendingUp } from "lucide-react"
import SafeImage from "@/components/SafeImage"
import StateBlock from "@/components/StateBlock"

const SEASONS = ['2025-26', '2024-25', '2023-24', '2022-23', '2021-22']
const STAT_TYPES = [
  { value: 'pts', label: '得分' },
  { value: 'oppPts', label: '失分' },
  { value: 'reb', label: '篮板' },
  { value: 'ast', label: '助攻' },
  { value: 'offRating', label: '进攻效率' },
  { value: 'defRating', label: '防守效率' },
]

const ConferenceTable = ({ teams, navigate }) => (
  <Table className="text-xs sm:text-sm">
    <TableHeader>
      <TableRow>
        <TableHead className="w-12">#</TableHead>
        <TableHead>球队</TableHead>
        <TableHead className="text-right">战绩</TableHead>
        <TableHead className="text-right">胜率</TableHead>
      </TableRow>
    </TableHeader>
    <TableBody>
      {teams.map((item, index) => (
        <TableRow
          key={item.id}
          className="cursor-pointer hover:bg-muted"
          onClick={() => navigate(`/team/${item.team?.id || item.id}`)}
        >
          <TableCell className="font-medium">{index + 1}</TableCell>
          <TableCell>
            <div className="flex items-center gap-2">
              <SafeImage
                src={item.team?.logoUrl || item.logoUrl}
                alt={item.team?.name || item.name}
                fallback="team"
                className="w-8 h-8 object-contain"
                loading="lazy"
              />
              <span className="font-medium">{item.team?.name || item.name}</span>
            </div>
          </TableCell>
          <TableCell className="text-right">
            {item.wins}-{item.losses}
          </TableCell>
          <TableCell className="text-right font-bold">
            {(item.winRate * 100).toFixed(1)}%
          </TableCell>
        </TableRow>
      ))}
    </TableBody>
  </Table>
)

const StatTable = ({ teams, statType, navigate }) => (
  <Table className="text-xs sm:text-sm">
    <TableHeader>
      <TableRow>
        <TableHead className="w-12">#</TableHead>
        <TableHead>球队</TableHead>
        <TableHead className="text-right">
          {STAT_TYPES.find(s => s.value === statType)?.label}
        </TableHead>
      </TableRow>
    </TableHeader>
    <TableBody>
      {teams.map((item, index) => (
        <TableRow
          key={item.id}
          className="cursor-pointer hover:bg-muted"
          onClick={() => navigate(`/team/${item.team?.id || item.id}`)}
        >
          <TableCell className="font-medium">{index + 1}</TableCell>
          <TableCell>
            <div className="flex items-center gap-2">
              <SafeImage
                src={item.team?.logoUrl || item.logoUrl}
                alt={item.team?.name || item.name}
                fallback="team"
                className="w-8 h-8 object-contain"
                loading="lazy"
              />
              <span className="font-medium">{item.team?.name || item.name}</span>
            </div>
          </TableCell>
          <TableCell className="text-right font-bold text-primary">
            {item[statType]}
          </TableCell>
        </TableRow>
      ))}
    </TableBody>
  </Table>
)

const TeamRank = () => {
  const navigate = useNavigate()
  const [season, setSeason] = useState('2025-26')
  const [statType, setStatType] = useState('pts')

  const eastQuery = useTopTeam('east', season)
  const westQuery = useTopTeam('west', season)
  const statQuery = useTopTeam(statType, season)
  const east = eastQuery.data?.teams || []
  const west = westQuery.data?.teams || []
  const statTeams = statQuery.data?.teams || []

  return (
    <div className="space-y-6">
      {/* 赛季选择器 */}
      <Card className="border bg-white/85 shadow-sm">
        <CardContent className="p-4">
          <div className="flex items-center gap-2">
            <span className="text-sm text-muted-foreground">赛季:</span>
            <Select value={season} onValueChange={setSeason}>
              <SelectTrigger className="w-[120px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {SEASONS.map((s) => (
                  <SelectItem key={s} value={s}>{s}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* 战绩排名 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="border bg-white/85 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <Trophy className="w-4 h-4" />
              东部战绩
            </CardTitle>
          </CardHeader>
          <CardContent>
            {eastQuery.isLoading ? (
              <StateBlock type="loading" title="东部战绩加载中..." />
            ) : eastQuery.isError ? (
              <StateBlock
                type="error"
                title="东部战绩加载失败"
                onRetry={eastQuery.refetch}
              />
            ) : east.length ? (
              <ConferenceTable teams={east} navigate={navigate} />
            ) : (
              <StateBlock title="暂无东部战绩数据" />
            )}
          </CardContent>
        </Card>

        <Card className="border bg-white/85 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <Trophy className="w-4 h-4" />
              西部战绩
            </CardTitle>
          </CardHeader>
          <CardContent>
            {westQuery.isLoading ? (
              <StateBlock type="loading" title="西部战绩加载中..." />
            ) : westQuery.isError ? (
              <StateBlock
                type="error"
                title="西部战绩加载失败"
                onRetry={westQuery.refetch}
              />
            ) : west.length ? (
              <ConferenceTable teams={west} navigate={navigate} />
            ) : (
              <StateBlock title="暂无西部战绩数据" />
            )}
          </CardContent>
        </Card>
      </div>

      {/* 数据排名 */}
      <Card className="border bg-white/85 shadow-sm">
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base flex items-center gap-2">
              <TrendingUp className="w-4 h-4" />
              数据排名
            </CardTitle>
            <Select value={statType} onValueChange={setStatType}>
              <SelectTrigger className="w-[120px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {STAT_TYPES.map((s) => (
                  <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent>
          {statQuery.isLoading ? (
            <StateBlock type="loading" title="数据排名加载中..." />
          ) : statQuery.isError ? (
            <StateBlock
              type="error"
              title="数据排名加载失败"
              onRetry={statQuery.refetch}
            />
          ) : statTeams.length ? (
            <StatTable teams={statTeams} statType={statType} navigate={navigate} />
          ) : (
            <StateBlock title="暂无数据排名" />
          )}
        </CardContent>
      </Card>
    </div>
  )
}

export default TeamRank
