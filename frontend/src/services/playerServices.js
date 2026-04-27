import apiClient from "../api/apiClient";

const getLeaders =async(type,limit)=>{
    const response =await apiClient.get("/players/leaders", {
        params: { type, limit },
    });
    return response.data;
}

const getPlayers =async()=>{
    const response =await apiClient.get("/players");
    return response.data;
}

const getPlayerById =async(id)=>{
    const response =await apiClient.get(`/players/${id}`);
    return response.data;
}

const getMvpOfToday =async()=>{
    const response =await apiClient.get("/players/mvpOfToday");
    return response.data;
}

const getTopPlayer =async(season,seasonType,dataType,page,limit)=>{
    if(!season || !seasonType || !dataType || !page || !limit){
        return null;
    }
    const response =await apiClient.get("/players/topPlayer", {
        params: { season, seasonType, dataType, page, limit },
    });
    return response.data;
}
const getPlayerByTeam =async(teamId)=>{
    const response =await apiClient.get(`/players/team/${teamId}`);
    return response.data;
}

const searchPlayer =async(search,page = 1,limit = 20)=>{
    const response =await apiClient.get("/players/search", {
        params: { search ,page,limit},
    });
    return response.data;
}
export default {
    getLeaders,
    getPlayers,
    getPlayerById,
    getMvpOfToday,
    getTopPlayer,
    getPlayerByTeam,
    searchPlayer
}
