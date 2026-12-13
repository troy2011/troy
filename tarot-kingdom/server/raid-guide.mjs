import {raidEntrance} from './kraken-raid.mjs';

export async function serveRaidGuide(request,db,{enabled=false,identity,now=Date.now,readGuide,hiddenLeaderboardProfileId}={}){
  const headers={'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow','X-Content-Type-Options':'nosniff'};
  if(request.method!=='GET'&&request.method!=='HEAD')
    return new Response(null,{status:405,headers:{...headers,Allow:'GET, HEAD'}});
  if(enabled&&identity?.id&&(await raidEntrance(db,now(),false,hiddenLeaderboardProfileId)).open){
    return new Response(request.method==='HEAD'?null:readGuide(),{headers:{...headers,'Content-Type':'text/html; charset=utf-8'}});
  }
  const lang=new URL(request.url).searchParams.get('lang');
  return new Response(null,{status:302,headers:{...headers,Location:'/tarot-kingdom-table.html?raid=1'+(lang==='en'?'&lang=en':'')}});
}
