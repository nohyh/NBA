import { useSearchPlayer } from "../hooks/usePlayer"
import { Input } from "../components/ui/input"
import { Button } from "../components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { useState } from "react"
import { useNavigate } from "react-router-dom"
import { ChevronLeft, ChevronRight, Loader2, Search as SearchIcon } from "lucide-react"
import SafeImage from "@/components/SafeImage"
import StateBlock from "@/components/StateBlock"

const PAGE_SIZE = 20

const Search = () => {
    const navigate = useNavigate()
    const [input, setInput] = useState('')
    const [searchTerm, setSearchTerm] = useState('')
    const [page ,setPage] = useState(1);
    const { data, isLoading, isFetching, isError, refetch } = useSearchPlayer(searchTerm,page,PAGE_SIZE);
    const players = data?.players ?? []
    const totalPlayers = data?.totalPlayers ?? 0
    const totalPage = Math.max(1,Math.ceil(totalPlayers/PAGE_SIZE))
    const hasResults = players.length > 0
    const handleSearch = () => {
        const keyword = input.trim()
        if (!keyword) return

        setSearchTerm(keyword)
        setPage(1);
    }

    const handleKeyDown = (e) => {
        if (e.key === 'Enter') {
            handleSearch()
        }
    }

    return (
        <div className="space-y-6">
            {/* 搜索栏 */}
            <Card className="border bg-white/85 shadow-sm">
                <CardContent className="p-4 sm:p-5">
                    <div className="flex flex-col gap-3 sm:flex-row">
                        <div className="relative flex-1">
                            <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                            <Input
                                type="text"
                                placeholder="搜索球员姓名..."
                                className="pl-10"
                                value={input}
                                onChange={(e) => setInput(e.target.value)}
                                onKeyDown={handleKeyDown}
                            />
                        </div>
                        <Button className="sm:w-24" onClick={handleSearch} disabled={!input.trim() || isLoading}>
                            {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : '搜索'}
                        </Button>
                    </div>
                </CardContent>
            </Card>

            {/* 搜索结果 */}
            {searchTerm && (
                <Card className="border bg-white/85 shadow-sm">
                    <CardContent className="space-y-5 p-5 sm:p-6">
                        {isLoading ? (
                            <div className="flex justify-center py-12">
                                <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
                            </div>
                        ) : isError ? (
                            <StateBlock
                                type="error"
                                title="搜索失败"
                                onRetry={refetch}
                            />
                        ) : hasResults ? (
                            <>
                                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                                    <div>
                                        <h2 className="text-lg font-semibold text-foreground">搜索结果</h2>
                                        <p className="text-sm text-muted-foreground">
                                            找到 {totalPlayers} 位与 “{searchTerm}” 相关的球员
                                        </p>
                                    </div>
                                    <div className="w-fit rounded-md border bg-muted/40 px-3 py-1.5 text-sm text-muted-foreground">
                                        第 {page} / {totalPage} 页
                                    </div>
                                </div>

                                <div className={`grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 ${isFetching ? "opacity-70" : ""}`}>
                                    {players.map((player) => (
                                        <Card
                                            key={player.id}
                                            className="overflow-hidden border bg-white/85 cursor-pointer transition-all hover:-translate-y-0.5 hover:shadow-lg"
                                            onClick={() => navigate(`/player/${player.id}`)}
                                        >
                                            <div className="relative h-48">
                                                <SafeImage
                                                    src={player.headshotUrl}
                                                    className="absolute inset-0 h-full w-full object-cover"
                                                    alt={player.fullName}
                                                    fallback="player"
                                                    loading="lazy"
                                                />
                                                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
                                                <div className="absolute bottom-0 left-0 right-0 p-4 text-white">
                                                    <h3 className="font-bold">{player.fullName}</h3>
                                                    <p className="text-sm text-white/70">{player.team?.fullName || 'N/A'}</p>
                                                </div>
                                            </div>
                                        </Card>
                                    ))}
                                </div>

                                {totalPage > 1 ? (
                                    <div className="flex flex-col gap-3 border-t pt-4 sm:flex-row sm:items-center sm:justify-between">
                                        <div className="flex items-center justify-between gap-2 sm:justify-end">
                                            <Button
                                                variant="outline"
                                                size="sm"
                                                onClick={() => setPage((currentPage) => Math.max(1, currentPage - 1))}
                                                disabled={page <= 1 || isFetching}
                                            >
                                                <ChevronLeft className="h-4 w-4" />
                                                上一页
                                            </Button>
                                            <div className="min-w-20 rounded-md border bg-background px-3 py-1.5 text-center text-sm font-medium">
                                                {page} / {totalPage}
                                            </div>
                                            <Button
                                                variant="outline"
                                                size="sm"
                                                onClick={() => setPage((currentPage) => Math.min(totalPage, currentPage + 1))}
                                                disabled={page >= totalPage || isFetching}
                                            >
                                                下一页
                                                <ChevronRight className="h-4 w-4" />
                                            </Button>
                                        </div>
                                    </div>
                                ) : null}
                            </>
                        ) : (
                            <StateBlock title="未找到匹配的球员" />
                        )}
                    </CardContent>
                </Card>
            )}

            {/* 搜索提示 */}
            {!searchTerm && (
                <div className="text-center py-12 text-muted-foreground">
                    输入球员姓名开始搜索
                </div>
            )}
        </div>
    )
}

export default Search
