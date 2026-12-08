// Action-first copy. The preview stays visual; the full notice gives both options at once.
export const RAID_FORECAST_COPY={
    surge:{name:['接近','Closing in'],pending:['色つきの8で場を流すと大成功／5枚役で足止め','Cut with a colored 8 for a full win; a five-card hand holds it off'],partial:['足止め成功。色つきの8で場を流すと大成功','Held it off. Cut with a colored 8 for a full win']},
    current:{name:['逆流','Cross-current'],pending:['11で強弱を逆にすると大成功／5枚役でも成功','Reverse ranks with an 11 for a full win; a five-card hand also helps'],partial:['突破成功。11で強弱を逆にすると大成功','Broke through. Reverse ranks with an 11 for a full win']},
    school:{name:['甲板の魚','Deck fish']},
    eye:{name:['片目','The Kraken’s eye'],pending:['場の札を奪って5枚役で大成功／手札だけでも成功','Steal a card to make a five-card hand for a full win; a hand alone also helps'],partial:['命中。場の札を奪って5枚役で大成功','Hit. Steal a card to make a five-card hand for a full win']},
    bell:{name:['船鐘','Ship bell'],pending:['白い5で飛ばすと大成功／色つきの5でも成功','Skip with a white 5 for a full win; a colored 5 also helps'],partial:['回避成功。白い5で番を飛ばすと大成功','Dodged. Skip with a white 5 for a full win']},
    gold:{name:['浮かぶ金貨','Floating coins'],pending:['同じ数字3枚で大成功／2枚でも成功','Three of a kind wins fully; a pair also helps'],partial:['金貨を回収。同じ数字3枚で大成功','Coins recovered. Play three of a kind for a full win']},
    lamps:{name:['船べりの灯り','Deck lights']},
    still:{name:['凪','Still sea'],pending:['5枚役で上がると大成功／ほかの上がりも成功','Go out with a five-card hand for a full win; any finish helps'],partial:['上がり成功。5枚役で上がれば大成功','Finished. Go out with a five-card hand for a full win']},
};

const RESOLVED = {
    surge:['8で接近を止めた','The 8 stopped the approach'],
    current:['11で強弱を逆にした','The 11 reversed ranks'],
    school:['お題の色でロックした','Locked the target color'],
    eye:['場札を奪って5枚役にした','Made a five-card hand by stealing a card'],
    bell:['白い5で番を飛ばした','The white 5 skipped a turn'],
    gold:['同じ数字3枚で金貨を回収','Three of a kind recovered the coins'],
    lamps:['全員の灯りがともった','Every crewmate lit a lamp'],
    still:['5枚役で上がった','Went out with a five-card hand'],
};
export function raidCueGuidance(event,{jp,back,locked,solo,color,canSteal},tr) {
    let ordinary='', jackpot='';
    const base=RAID_FORECAST_COPY[event?.kind];
    if(base&&!event.previewing){
        const name=tr(...base.name);
        if(event.state==='great'){
            const done=tr(...RESOLVED[event.kind]);
            ordinary=event.early?tr(`先読み成功！ ${done}`,`Countered early! ${done}`)
                :tr(`大成功！ ${done}`,`Full win! ${done}`);
        }
        if(event.state==='missed')ordinary=tr(`${name}：間に合わなかった`,`${name}: time ran out`);
        if(['pending','partial'].includes(event.state)){
            const partial=event.state==='partial';
            let action;
            if(event.kind==='school'){
                const [ja,en]=color;
                action=locked?tr(`今のロックが終わったら${ja}でロック`,`When the current lock ends, lock ${en}`)
                    :partial?tr(`別の色で成功。${ja}で新しくロックすると大成功`,`Other color worked. Start a ${en} lock for a full win`)
                    :tr(`${ja}の13・14を同じ色の場札に重ねてロック`,`Lock ${en}: play its 13 or 14 on a card of the same color`);
            }else if(event.kind==='lamps'){
                action=event.myLampLit?tr('自分は点灯済み。残りの仲間が札を出す','Your lamp is lit. The rest of the crew must play')
                    :solo?tr('札を1回出すと点灯','Play one hand to light the lamp')
                    :tr('1人1回、札を出して点灯','Each captain plays once to light a lamp');
                action+=` ${event.lit??0}/${event.crew??1}`;
            }else if(event.kind==='eye'&&canSteal===false){
                action=partial?tr('場に1枚出たら奪って5枚役に','If one card is played, steal it to make a five-card hand')
                    :tr('手札で5枚役。場に1枚出たら奪うと大成功','Build a five-card hand now; steal a single played card for a full win');
            }else if(event.kind==='current'&&back){
                action=partial?tr('強弱が戻ったあと、11で逆にすると大成功','After ranks reset, reverse them with an 11')
                    :tr('逆転中は5枚役で突破。強弱が戻ったら11','Play a five-card hand now, or an 11 after ranks reset');
            }else action=tr(...base[event.state]);
            ordinary=`${name}：${action}`;
        }
    }
    if(jp?.state==='won')jackpot=tr('JP成功！ 帰港で別枠ボーナス','Jackpot won! Bonus on return');
    if(jp?.state==='pending'&&!jp.previewing){
        const action=jp.stage===1?(jp.lastMark==='role'
            ?tr('あと8カット・11バック・ロックのどれか','Need an 8-cut, rank reversal, or lock')
            :tr('あと5枚役を1回','Need a five-card hand'))
            :tr('5枚役と、8カット・11バック・ロックのどれか','Five-card hand plus 8-cut, rank reversal, or lock');
        const deadline=jp.nextDeal==null?'':jp.nextDeal?tr('（次の局まで）',' (through next deal)'):tr('（この局まで）',' (this deal)');
        jackpot=`JP：${action}${deadline}`;
    }
    return {ordinary,jackpot};
}


export function compactRaidCue(event,{jp,back,locked,color,canSteal},tr) {
    if(event&&!event.previewing){
        if(event.state==='great')return event.early?tr('先読み成功！','Countered early!'):tr('大成功！','Full win!');
        if(event.state==='missed')return tr('間に合わなかった','Time ran out');
        if(['pending','partial'].includes(event.state)){
            const [ja,en]=color;
            const option={
                surge:['迫るぞ！ 色つきの8だ！','Colored 8, now!'],
                current:back?['5枚役で突破だ！','Break through with five!']:['逆流だ！ 11で逆転！','11! Reverse ranks!'],
                school:locked?[`待て！ 次は${ja}でロック`,`When lock ends, lock ${en}`]:[`${ja}の13・14でロックだ！`,`Lock ${en} with 13 or 14`],
                eye:canSteal===false?['今だ、手札で5枚役！','Now! Make a five-card hand!']:['場札を奪って5枚役！','Steal for a five-card hand!'],
                bell:['鐘だ！ 白い5で飛ばせ！','White 5! Skip!'],
                gold:['金貨だ、同じ数を3枚！','Coins! Play three alike!'],
                lamps:event.myLampLit?[`点灯済み！ あと${event.crew-event.lit}人`,`Your lamp is lit ${event.lit}/${event.crew}`]:[`札を出して点灯！ ${event.lit}/${event.crew}`,`Play once ${event.lit}/${event.crew}`],
                still:['凪だ！ 5枚役で上がれ！','Go out with five!'],
            }[event.kind];
            if(option)return tr(...option);
        }
    }
    if(jp?.state==='won')return tr('JP成功！','Jackpot won!');
    if(jp?.state==='pending'&&!jp.previewing)
        return jp.stage===1
            ?jp.lastMark==='role'?tr('宝箱、あと対処ひとつ！','One more effect for the chest!'):tr('宝箱だ！ あと5枚役！','The chest needs five!')
            :tr('宝箱だ！ 5枚役＋対処！','Treasure! Five cards + an effect!');
    return '';
}
