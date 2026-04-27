import { useQuery } from "@tanstack/react-query";
import gameServices from "../services/gameServices";
import { getLocalDateString } from "../utils/date";
const useGameByDate = (date) => {
    const dateStr = date instanceof Date ? getLocalDateString(date) : date;
    return useQuery({
        queryKey: ['games','byDate' ,dateStr],
        queryFn: async () => await gameServices.getGameByDate(dateStr).then(res => res.data),
        enabled: Boolean(dateStr),
    })
}
const useGameByTeam = (teamId) => {
    return useQuery({
        queryKey: ['games','byTeam', teamId],
        queryFn: async () => await gameServices.getGameByTeam(teamId).then(res => res.data),
        enabled: Boolean(teamId),
    })
}
const useGameDetail = (gameId) => {
    return useQuery({
        queryKey: ['game',gameId],
        queryFn: async () => await gameServices.getGameDetail(gameId).then(res => res.data),
        enabled: Boolean(gameId),
    })
}
export { useGameByDate, useGameByTeam, useGameDetail }
