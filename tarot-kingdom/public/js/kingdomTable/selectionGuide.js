import {cardSuitColor} from './cardSelectionCopy.js?v=magician-colors-v1';
// Wording for the board only. The rules still decide whether a play is valid.
const simpleReasons = Object.freeze({
    '同じ数字の札をそろえてください': ['同じ数字の札をそろえてください。','Choose cards of the same rank.'],
    '5枚役の場には5枚役で返します': ['相手は5枚役です。5枚で役を作って返せます。','The table has a five-card hand. Reply with one of your own.'],
    'この大札は初手に出せません': ['中央に札が必要です。ただし、手札がこの1枚だけなら中央が空でも出せます。','This card needs a card in the center unless it is the last card in your hand.'],
    '8のあとはコールかパスだけです': ['中央の8を奪って5枚役を作るか、パスできます。','Take the 8 in the center to make a five-card hand, or pass.'],
    'ロック中はそのスートで返します': ['色が固定されています。中央に表示された色で返せます。','Suits are locked. Match the suit shown at the center.'],
    '同じ数字は、反発するスートか大札で返せます': ['同じ数字なら、火と水・風と地で返せます。白札で返せる場合もあります。','Same rank: Fire ↔ Water, Wind ↔ Earth. Some Major Arcana also work.'],
    '大札8：場を確実に流す': ['この8で中央の札はすぐ片づくので、返せません。','This 8 clears the center immediately, so nothing can reply.'],
    '世界は大札1枚の場に出します': ['この札は、中央が白札1枚のときだけ返せます。','This card can only reply to one Major Arcana card.'],
    '11バック中は世界を出せません': ['数字の強弱が逆になっている間は、この札は出せません。','You cannot play this card while ranks are reversed.'],
    'この大札は対応するスートの1枚場に出します': ['中央が1枚でも、この札と対応する色でなければ返せません。','You can only reply to one card of the matching suit.'],
    '通常時は悪魔より小札Aが強いです': ['強弱が逆になっていなければ、Aのほうが強いです。','The ace is stronger unless ranks are reversed.'],
    '11バック中は小札Aより悪魔が強いです': ['強弱が逆になっている間は、このAでは返せません。','This ace cannot beat the center card while ranks are reversed.'],
    '大札入りの同値には小札だけで返せません': ['同じ数字の白札には、色つきの札だけでは返せません。','Colored cards alone cannot beat a Major Arcana of the same rank.'],
    '小札Aの複数枚には大札を混ぜて返せません': ['中央にAが2枚以上あるときは、白札を混ぜて返せません。','You cannot mix in a Major Arcana to beat two or more aces.'],
    '場札と同じ数字を持っているとストレートのコールはできません': ['中央と同じ数字が手札にあるときは、中央の札を奪ってストレートを作れません。','You cannot take the center card to make a straight if you already hold its rank.'],
    'そのスートを5枚以上持っているとフラッシュのコールはできません': ['中央と同じ色が手札に5枚以上あるときは、中央の札を奪ってフラッシュを作れません。','You cannot take the center card for a flush if you already hold at least five cards of its suit.'],
    '場札が最強になるフラッシュのコールはできません': ['フラッシュで中央の札を奪うには、その札が一番大きい数字にならないように選んでください。','To take the center card for a flush, it must not be higher than every card you chose.'],
    '5枚役になっていません': ['この5枚では役になりません。','These five cards do not make a hand. Try a different selection.'],
    '同じ役・同じ数字なら、愚者なしの役が勝ちます': ['同じ役・同じ数字なら、愚者なしの役が勝ちます。','With the same hand and card ranks, the hand without the Fool wins.'],
    '同じ強さの役は、互いのハイカードの色で比べます': ['同じ強さなら、一番大きい札の色だけで比べます。','When hands tie, only the suits of the highest cards count.'],
    '場より強い役が必要です': ['中央の役に勝てる、もっと強い組み合わせが必要です。','Choose a hand strong enough to beat the one in the center.'],
    'コールは手札4枚で行います': ['中央の札を奪うには、手札を4枚選んでください。','Choose four cards from your hand to take the center card.'],
    'コールは1枚の場にだけできます': ['中央の札を奪えるのは、出された札が1枚のときだけです。','You can only take the center card when the current play is a single card.'],
    '場札と合わせて5枚役になっていません': ['中央の1枚と選んだ4枚では役になりません。','Your four cards and the center card do not make a hand.'],
    '通常出しの場に手札だけの5枚役は重ねられません': ['手札だけの5枚役では返せません。中央が1枚なら、その札を奪って5枚役を作れます。','Five cards from your hand cannot beat this play. If it is a single card, you may take it to form a five-card hand.'],
});
export function selectionGuide({cards,kind,res,round,lang='ja',completions=[],hand=[],formatRank=c=>c.num,translate=s=>s}) {
    const copy=(ja,en)=>lang==='en'?en:ja;
    const reason=res.reason;
    const top=round.field.plays.at(-1)?.cards[0];
    if (kind==='call' && !res.ok && round.field.count===1 && top?.major &&
        (reason==='大札の場はザ・ワールドだけコールできます' || reason==='場札と合わせて5枚役になっていません')) {
        if (cards.length===4 && cards.every(card=>card.major && card.num!==21) && top.num!==21) {
            return copy('白札は奪えません。手札から21（世界）を含む白札4枚を選ぶと、ザ・ワールドになります。',
                'You cannot take this white card. Choose four white cards from your hand, including 21 (The World), to form The World.');
        }
        return copy('白札は奪えません。','You cannot take this white card.');
    }
    if (kind==='call' && !res.ok && reason==='そのスートを5枚以上持っているとフラッシュのコールはできません'
        && top && !top.major && hand.some(card=>card.major && card.num===1)) {
        const color=cardSuitColor(top.suit,lang);
        if(color)return copy(`魔術師も${color}なので、手札に${color}が5枚以上あります。場の札は奪えません。`,
            `The Magician also counts as ${color}, so you have at least five ${color} cards. You cannot take the center card.`);
    }
    if (completions.length) {
        const move = completions[0], missing = move.cards.length - cards.length;
        const detail = move.type === 'call'
            ? copy(`あと${missing}枚選ぶと、中央の1枚を奪って出せます。`,`Choose ${missing} more to take the center card.`)
            : copy(`あと${missing}枚選ぶと出せる組み合わせがあります。`,`This selection can work with ${missing} more.`);
        return detail;
    }
    let detail;
    const tooHigh=reason==='11バック中は弱い数字で返します', tooLow=reason==='より強い数字で返します';
    if (top && (tooHigh||tooLow)) {
        const rank=formatRank(top);
        detail = tooHigh ? copy(`強弱が逆転中。中央の${rank}より小さい数字を。`,`Ranks are reversed. Pick a rank lower than ${rank}.`)
            : copy(`中央の${rank}より大きい数字を。`,`Pick a rank higher than ${rank} in the center.`);
        if (cards.length===1 && !cards[0].major && cards[0].num===8) {
            detail = tooHigh ? copy(`逆転中は中央の${rank}より小さい数字を。8カットは出せたときだけ。`,`Pick lower than ${rank} during reversal. Eight Cut only works if you can play the 8.`)
                : copy(`この8は中央の${rank}より小さい数字です。`,`Your 8 is lower than the ${rank} in the center.`);
        }
    } else if (/^場と同じ\d+枚/.test(reason)) {
        detail=copy(`中央と同じ${round.field.count}枚を選んでください。`,`Pick ${round.field.count} to match the number of cards in the center.`);
    } else if (/^この大札では小札Aに返せません/.test(reason)) {
        const counter=reason.match(/大札(\d+)）/)?.[1];
        detail=counter ? copy(`中央のAには、この札ではなく白札の${counter}で返せます。`,`Use Major Arcana ${counter}, not this card, to beat that ace.`) : translate(reason);
    } else if (Object.hasOwn(simpleReasons,reason)) detail=copy(...simpleReasons[reason]);
    else detail=translate(reason);
    return detail;
}
