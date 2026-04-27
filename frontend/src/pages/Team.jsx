import { useState, useEffect } from 'react'
import { StarIcon } from "lucide-react"
import { useParams } from 'react-router-dom'
import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious } from "@/components/ui/carousel"
import { useGameByTeam } from '@/hooks/useGame'
import { useTeamById } from '@/hooks/useTeam'
import { usePlayerByTeam } from '@/hooks/usePlayer'
import { GameCard } from '@/components/GameCard'
import PlayerCard from '@/components/PlayerCard'
import { useAuth } from "../context/AuthContext"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import SafeImage from "@/components/SafeImage"
import StateBlock from "@/components/StateBlock"

const Team = () => {
    const { teamId } = useParams()
    const teamQuery = useTeamById(teamId)
    const gameQuery = useGameByTeam(teamId)
    const playerQuery = usePlayerByTeam(teamId)
    const team = teamQuery.data?.team
    const games = gameQuery.data?.games || []
    const players = playerQuery.data?.players || []
    const isTeamNotFound = teamQuery.error?.response?.status === 404
    const isGameNotFound = gameQuery.error?.response?.status === 404
    const { user, favoriteTeam, unfavoriteTeam } = useAuth()
    const [stared, setStared] = useState(user?.favoriteTeams?.some((t) => t.id === parseInt(teamId)))

    useEffect(() => {
        if (user?.favoriteTeams) {
            setStared(user.favoriteTeams.some((t) => t.id === parseInt(teamId)))
        }
    }, [user, teamId])

    if (teamQuery.isLoading) {
        return <StateBlock type="loading" title="球队加载中..." className="h-[60vh]" />
    }

    if (teamQuery.isError && !isTeamNotFound) {
        return (
            <StateBlock
                type="error"
                title="球队加载失败"
                onRetry={teamQuery.refetch}
                className="h-[60vh]"
            />
        )
    }

    if (!team) {
        return <StateBlock title="暂无球队数据" className="h-[60vh]" />
    }

    const conference = team.conference === "East" ? "东部" : "西部"
    const today = new Date().setHours(0, 0, 0, 0)
    const todayIndex = Math.max(0, games?.findIndex((game) => {
        const gameDate = new Date(game.gameDate)
        gameDate.setHours(0, 0, 0, 0)
        return gameDate >= today
    }) ?? 0)

    const handleStar = async () => {
        const newStared = !stared
        setStared(newStared)
        try {
            if (newStared) {
                await favoriteTeam(teamId)
            } else {
                await unfavoriteTeam(teamId)
            }
        } catch (error) {
            setStared(!newStared)
            console.log(error)
        }
    }

    return (
        <div className="space-y-6">
            <Card className="border bg-white/85 shadow-sm">
                <CardContent className="flex flex-wrap items-center justify-between gap-6 p-6">
                    <div className="flex items-center gap-4">
                        <div
                            className="rounded-2xl p-3 shadow-sm"
                            style={{ backgroundColor: team.primaryColor ? `${team.primaryColor}20` : undefined }}
                        >
                            <SafeImage className="h-14 w-14 object-contain" src={team.logoUrl} alt={team.fullName} fallback="team" />
                        </div>
                        <div>
                            <h1 className="text-3xl font-semibold">{team.fullName}</h1>
                            <div className="mt-2 flex flex-wrap gap-3 text-sm text-muted-foreground">
                                <span>{conference}第{team.rank}</span>
                                <span>{team.wins}胜{team.losses}负</span>
                            </div>
                        </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
                        <div>
                            <p>成立年份</p>
                            <p className="font-semibold text-foreground">{team.yearFounded ?? '-'}</p>
                        </div>
                        <div>
                            <p>总冠军数</p>
                            <p className="font-semibold text-foreground">{team.championship ?? '-'}</p>
                        </div>
                        {!!user && (
                            <Button variant={stared ? "secondary" : "outline"} size="sm" onClick={handleStar} className="gap-2">
                                <StarIcon className={`h-4 w-4 ${stared ? "text-yellow-500" : ""}`} />
                                {stared ? '已订阅' : '订阅'}
                            </Button>
                        )}
                    </div>
                </CardContent>
            </Card>

            <Card className="border bg-white/85 shadow-sm">
                <CardHeader className="pb-2">
                    <CardTitle className="text-base">赛程</CardTitle>
                </CardHeader>
                <CardContent>
                    {gameQuery.isLoading ? (
                        <StateBlock type="loading" title="赛程加载中..." />
                    ) : gameQuery.isError && !isGameNotFound ? (
                        <StateBlock
                            type="error"
                            title="赛程加载失败"
                            onRetry={gameQuery.refetch}
                        />
                    ) : games?.length ? (
                        <Carousel className="w-full" opts={{ startIndex: todayIndex, align: "start" }}>
                            <CarouselContent className="-ml-2">
                                {games.map((game) => (
                                    <CarouselItem key={game.id} className="pl-2 basis-full sm:basis-1/2 lg:basis-1/3">
                                        <GameCard game={game} />
                                    </CarouselItem>
                                ))}
                            </CarouselContent>
                            <CarouselPrevious className="left-0" />
                            <CarouselNext className="right-0" />
                        </Carousel>
                    ) : (
                        <StateBlock title="暂无比赛数据" />
                    )}
                </CardContent>
            </Card>

            <Card className="border bg-white/85 shadow-sm">
                <CardHeader className="pb-2">
                    <CardTitle className="text-base">球员</CardTitle>
                </CardHeader>
                <CardContent>
                    {playerQuery.isLoading ? (
                        <StateBlock type="loading" title="球员加载中..." />
                    ) : playerQuery.isError ? (
                        <StateBlock
                            type="error"
                            title="球员加载失败"
                            onRetry={playerQuery.refetch}
                        />
                    ) : players?.length ? (
                        <Carousel className="w-full">
                            <CarouselContent className="-ml-2">
                                {players.map((player) => (
                                    <CarouselItem key={player.id} className="pl-2 basis-full sm:basis-1/2 lg:basis-1/3">
                                        <PlayerCard player={player} />
                                    </CarouselItem>
                                ))}
                            </CarouselContent>
                            <CarouselPrevious className="left-0" />
                            <CarouselNext className="right-0" />
                        </Carousel>
                    ) : (
                        <StateBlock title="暂无球员数据" />
                    )}
                </CardContent>
            </Card>
        </div>
    )
}

export default Team
