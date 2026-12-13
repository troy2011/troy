// Short, turn-independent effects for the board. Selecting does not test a move.
const suits={wand:['赤','red'],cup:['青','blue'],sword:['黄','yellow'],coin:['緑','green']};
export const cardSuitColor=(suit,lang)=>suits[suit]?.[Number(lang==='en')];
const counters={16:'sword',17:'cup',18:'coin',19:'wand'};
const swap=['誰にも返されなければ、参加者同士で札を1枚交換。見送った相手は、持っていれば出した人に1Đ渡す。','If no one beats it, participants swap one card. Opponents who sit out give the player 1Đ if they have it.'];
const back=['数字の強弱を逆にする。','Reverses card ranks.'];
const drop=['誰にも返されなければ、手札を1枚除外できる。','If no one beats it, you may remove one card from your hand instead of discarding it.'];
const lock=['同じ色の札1枚に返すと、返せる色を固定する。','Beat a single card of the same color to lock that color.'];
const minor={8:['この8を奪い、手札4枚と合わせて5枚役を作るときだけ返せる。','The only reply is to take this 8 and make a five-card hand with four of your own cards.'],11:back,12:drop,13:lock,14:lock};
const major={
 0:['ジョーカー。5枚役で足りない数字を補う。','Joker. Fills in for a missing rank in a five-card hand.'],
 1:['すべての色として使える。','Counts as every suit.'],
 8:['誰も返せず、中央の札はすぐに片づく。','Clears the center immediately. No replies.'],
 11:['数字の強弱を逆にします。元に戻したときは＋1Đ。','Reverses card ranks. Restoring them earns +1Đ.'],
 12:['誰にも返されなければ、好きな札を手札が一番少ない相手に1枚渡せる。','If no one beats it, you may give a card to the opponent with the fewest cards.'],
 13:['誰にも返されなければ、相手は一番強い札を1枚捨てる。白札も対象。最後の1枚は残る。','If no one beats it, each opponent discards their strongest card, including white cards. Their last card is safe.'],
 14:['数字の逆転や色の制限などを解除。解除できたら＋1Đ。','Ends effects such as reversed ranks and suit limits. Earns +1Đ if an effect ends.'],
 15:swap,
 20:['数字の強弱を逆にする。次に中央の札を流した人は、手札が7枚以下なら、相手の捨て札から小札を1枚拾える。','Reverses ranks. Whoever clears the center next may take one Minor from an opponent’s discards if they hold seven cards or fewer.'],
 21:['強弱が逆転していなければ、白札1枚に返してすぐ場を流せる。この札を含む白札5枚で「ザ・ワールド」。','Unless ranks are reversed, it can beat one white card and clear the center immediately. Five white cards including this one make The World.'],
};
export function cardSelectionCopy(cards,{lang='ja',last=false}={}) {
 const en=lang==='en', say=(ja,english)=>en?english:ja;
 if(!cards.length)return '';
 if(cards.length>=4)return say('5枚の組み合わせで出すと、札ごとの効果は発動しません。','A five-card hand does not trigger the individual cards’ effects.');
 if(last && cards.length===1 && cards[0].major)return say('この札1枚で上がると＋1Đ。','Finishing with this card alone earns +1Đ.');
 const same=cards.every(c=>c.num===cards[0].num);
 if(same && cards[0].num===5){
   const n=cards.reduce((n,c)=>n+(c.major?2:1),0);
   return say(`次の${n}人の番を飛ばす。`,`Skip the next ${n} player${n===1?'':'s'}.`);
 }
 if(same && cards.length>1){
   const n=cards[0].num, white=cards.some(c=>c.major);
   if(n===8)return say(...major[8]);
   if(n===11||n===12)return say(...(white?major:minor)[n]);
   if(n===13||n===14)return white?say(...major[n]):say('2枚以上では色を固定しない。','Two or more cards do not lock a color.');
 }
 const effects=cards.map(c=>{
    if(c.major && counters[c.num]){
      const color=cardSuitColor(counters[c.num],lang);
      return say(`白＋${color}。${color}の札にだけ返せる（A含む）。`,`White + ${color}. It only answers ${color} cards, including the ace.`);
    }
    if(!c.major && c.num===15)return say('小札で一番強い札（数字は15）。','The highest Minor, with rank 15.');
    return (c.major?major:minor)[c.num]?.[Number(en)] ?? '';
 }).filter(Boolean);
 return [...new Set(effects)].join(' ') || say('特別な効果はありません。','No special effect.');
}
