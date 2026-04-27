import {useQuery} from "@tanstack/react-query";
import playerServices from "../services/playerServices";
const usePlayerLeaders =(limit,type)=>{
    return useQuery({
        queryKey:["playerLeaders",limit,type],
        queryFn:async()=>playerServices.getLeaders(type,limit),
        enabled:Boolean(type && limit)
    })
}
const useTodayMvp =()=>{
    return useQuery({
        queryKey:["todayMvp"],
        queryFn:async()=>playerServices.getMvpOfToday()
    })
}
const useTopPlayer =(season,seasonType,dataType,page,limit)=>{
    return useQuery({
        queryKey:["topPlayer",season,seasonType,dataType,page,limit],
        queryFn:async()=>playerServices.getTopPlayer(season,seasonType,dataType,page,limit),
        enabled:Boolean(season && seasonType && dataType && page && limit)
    })
}
const usePlayer= (playerId)=>{
    return useQuery({
        queryKey:["player",playerId],
        queryFn:async()=>playerServices.getPlayerById(playerId),
        enabled:Boolean(playerId)
    })
}
const usePlayerByTeam = (teamId)=>{
    return useQuery({
        queryKey:["playerByTeam",teamId],
        queryFn:async()=>playerServices.getPlayerByTeam(teamId),
        enabled:Boolean(teamId)
    })
}
const useSearchPlayer = (search,page = 1,limit = 20)=>{
    return useQuery({
        queryKey:["searchPlayer",search,page,limit],
        queryFn:async()=>playerServices.searchPlayer(search,page,limit),
        enabled :Boolean(search && page && limit)
    })
}

export{usePlayerLeaders,useTodayMvp,useTopPlayer,usePlayer,usePlayerByTeam,useSearchPlayer}
