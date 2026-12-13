import {christmasSlayerFlag} from './christmasPrizes.js?v=1-santa-secret-flag-v1-santa-painted-art-v1';
// The record key, not the translated title or illustration filename, identifies a reward.
const basic = [
    ['1','straight','ストレート','Straight',100], ['2','flush','フラッシュ','Flush',100],
    ['3','full-house','フルハウス','Full House',100], ['4','four','フォーカード','Four of a Kind',30],
    ['5','world','ザ・ワールド','The World',10], ['7','five','ファイブカード','Five of a Kind',1],
    ['6','straight-flush','ストレートフラッシュ','Straight Flush',1],
    ['8','royal','ロイヤルストレートフラッシュ','Royal Straight Flush',1],
    ['triplet','three','スリーカード','Three of a Kind',30],
    ['piece-of-eight','piece-of-eight','ピース・オブ・エイト','Piece of Eight',1],
    ['justice-execution','justice','パイレーツ・コード','Pirate Code',30],
    ['temperance-clear','purification','クリスニング','Christening',30],
    ['five-card-finish','full-sail','フルセイル','Full Sail',10],
    ['no-quarter-win','no-quarter','ノー・クォーター','No Quarter',30],
    ['broadside','broadside','ブロードサイド','Broadside',1],
    ['double-broadside','double-broadside','ダブルブロードサイド','Double Broadside',1],
    ['plunder-and-burn','plunder','プランダー＆バーン','Plunder & Burn',1],
    ['final-trump','final-trump','切札','Final Trump',100],
    ['careening','careening','カリーニング','Careening',100],
];
export const roleFlags = Object.freeze(basic.map(([id,slug,ja,en,goal])=>Object.freeze({
    id,slug,ja,en,goal,image:'assets/tarot-kingdom-table/role-flags-v1/'+slug+'.webp',
})));
// Account achievement, distinct from role counts and browser practice.
export const krakenSlayerFlag = Object.freeze({
    id:'kraken-slayer',slug:'kraken-slayer',ja:'クラーケン討伐旗',en:'Kraken Slayer',goal:1,
    image:'/assets/tarot-kingdom-table/role-flags-v1/kraken-slayer-v2.webp',
});
export const crimsonKrakenSlayerFlag = Object.freeze({
    id:'crimson-kraken-slayer',slug:'crimson-kraken-slayer',ja:'紅クラーケン討伐旗',en:'Crimson Kraken Slayer',goal:1,secret:true,
    conditionJa:'レートCPU戦で紅クラーケンを1回討伐（単独1位）',
    conditionEn:'Finish first outright in a rated Crimson Kraken match once',
    image:'/assets/tarot-kingdom-table/role-flags-v1/crimson-kraken-slayer.webp',
});
export const krakenSlayerFlags = Object.freeze([krakenSlayerFlag,crimsonKrakenSlayerFlag]);
export const raidGyotakuFlag=Object.freeze({
    id:'raid-gyotaku',slug:'raid-gyotaku',ja:'クラーケン本体討伐旗',en:'Kraken Raid Gyotaku',goal:1,secret:true,
    conditionJa:'レイドでとどめを刺すか、合計ダメージ1位になる。',
    conditionEn:'Land the final blow on the raid boss or rank first in total damage.',
    image:'/assets/tarot-kingdom-table/role-flags-v1/raid-gyotaku.webp',
});
export const accountBossFlags=Object.freeze([...krakenSlayerFlags,christmasSlayerFlag,raidGyotakuFlag]);
export const accountFlagCountKey = flag => flag.id===raidGyotakuFlag.id ? 'raidTopFinishes' : flag.id===christmasSlayerFlag.id ? 'christmasWins' : flag.id===crimsonKrakenSlayerFlag.id ? 'crimsonKrakenDefeats'
    : flag.id===krakenSlayerFlag.id ? 'krakenDefeats' : null;
// Hidden entries are never listed until earned, but an equipped flag can be resolved by ID.
export const secretRoleFlags = Object.freeze([
    Object.freeze({id:'sink-or-swim',slug:'sink-or-swim',ja:'シンク・オア・スイム',en:'Sink or Swim',goal:1,secret:true,
        conditionJa:'場に札がある状態で、数字2以下の札で返して上がる。',conditionEn:'Go out by beating a play with cards ranked 2 or lower.',
        image:'assets/tarot-kingdom-table/role-flags-v1/sink-or-swim.webp'}),
    Object.freeze({id:'no-prey-no-pay',slug:'no-prey-no-pay',ja:'ノー・プレイ、ノー・ペイ',en:'No Prey, No Pay',goal:1,secret:true,
        conditionJa:'試合中に一度も5枚役を出さず、単独1位になる。中央の札を奪って作る5枚役も対象。',conditionEn:'Finish first outright without playing a five-card hand, including one made by taking the center card.',
        image:'assets/tarot-kingdom-table/role-flags-v1/no-prey-no-pay.webp'}),
    Object.freeze({id:'davy-jones-locker',slug:'davy-jones-locker',ja:'デイヴィ・ジョーンズ・ロッカー',en:'Davy Jones’ Locker',goal:1,secret:true,
        conditionJa:'バニッシュで自分の最後の1枚を除外して上がる。',conditionEn:'Go out by using Banish to exile the last card in your hand.',
        image:'assets/tarot-kingdom-table/role-flags-v1/davy-jones-locker.webp'}),
    Object.freeze({id:'weigh-anchor',slug:'weigh-anchor',ja:'ウェイ・アンカー',en:'Weigh Anchor',goal:1,secret:true,pvpOnly:true,
        conditionJa:'オンライン対人戦で、試合を最後まで遊んで単独1位になる。',conditionEn:'Complete an online match against other players and finish first outright.',
        image:'assets/tarot-kingdom-table/role-flags-v1/weigh-anchor.webp'}),
    Object.freeze({id:'keelhaul',slug:'keelhaul',ja:'キールホール',en:'Keelhaul',goal:1,secret:true,
        conditionJa:'出せる札がなくパスし、相手が札を出したあと、次の一手で最後の1枚を出して上がる。上がりの札を含め、上がった場に出た札が合計5枚以上。',conditionEn:'Pass with no legal play, then go out by playing your last single card after an opponent plays. The finishing field must have at least five cards in total, including the last card.',
        image:'assets/tarot-kingdom-table/role-flags-v1/keelhaul.webp'}),
    Object.freeze({id:'feed-the-fish',slug:'feed-the-fish',ja:'フィード・ザ・フィッシュ',en:'Feed the Fish',goal:1,secret:true,
        conditionJa:'一度の死神で、相手二人以上の札を墓地に送る。',conditionEn:'Send cards from at least two opponents to the grave in a single Death effect.',
        image:'assets/tarot-kingdom-table/role-flags-v1/feed-the-fish.webp'}),
    Object.freeze({id:'against-the-tide',slug:'against-the-tide',ja:'アゲインスト・ザ・タイド',en:'Against the Tide',goal:1,secret:true,
        conditionJa:'最初の手札がすべて10以下で、その局で上がる。大札0〜10は対象、Aは対象外。',conditionEn:'Go out in a round whose starting hand contains only cards ranked 10 or lower. Major Arcana 0–10 count; minor Aces do not.',
        image:'assets/tarot-kingdom-table/role-flags-v1/against-the-tide-transparent.webp'}),
    Object.freeze({id:'marooned',slug:'marooned',ja:'マルーンド',en:'Marooned',goal:1,secret:true,
        conditionJa:'最終局開始時の単独最下位から、試合で単独1位に逆転する。',conditionEn:'Start the final round in sole last place and finish the match in sole first place.',
        image:'assets/tarot-kingdom-table/role-flags-v1/marooned.webp'}),
]);
export const collectibleFlags = Object.freeze([...roleFlags,...accountBossFlags,...secretRoleFlags]);
const count=(source,key)=>Number.isSafeInteger(source?.[key])&&source[key]>=0?source[key]:0;
export function matchFlagCount(flag,match){
    return (flag.pvpOnly?0:count(match?.cpu,flag.id))+count(match?.online,flag.id);
}
export function flagProgress(flag,practice,match){
    const bossKey=accountFlagCountKey(flag);
    if(bossKey){
        const known=Number.isSafeInteger(match?.[bossKey])&&match[bossKey]>=0;
        const cpu=known?match[bossKey]:0;
        return {cpu,online:null,known,unlocked:cpu>=flag.goal};
    }
    const local=count(practice,flag.id);
    // An absent partition is unknown, not zero, and combined historical records never grant flags.
    const known=match!=null;
    const cpu=Math.min(Number.MAX_SAFE_INTEGER,local+count(match?.cpu,flag.id));
    const online=known?count(match.online,flag.id):null;
    const matchTotal=matchFlagCount(flag,match);
    const total=matchTotal+(flag.pvpOnly?0:local);
    return {cpu,online,known,total,matchTotal,unlocked:total>=flag.goal};
}
