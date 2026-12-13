// Lessons are keyed by what the player learns, not by color or physical card.
const key = 'tarot-kingdom-table:cpu-card-coach-v1';
const major = {
    0: ['0 愚者｜ジョーカー。5枚役では、足りない数字の代わりになる。', '0 The Fool · A joker that fills a missing rank in a five-card hand.'],
    1: ['1 魔術師｜すべての色を持つ。', '1 The Magician · Counts as all four suits.'],
    5: ['5 法王｜出すと、次の2人の番が飛ぶ。一緒に出した小札5は1枚につきさらに1人。', '5 The Hierophant · Skip two turns, plus one for each Minor 5 played with it.'],
    8: ['8 力｜出すと、中央の札がすぐ片づく。', '8 Strength · Clears the table immediately.'],
    11: ['11 正義｜数字の強弱を逆にする。もう一度で元に戻る。', '11 Justice · Reverses ranks, or restores them if already reversed.'],
    12: ['12 吊るされた男｜全員がパスすると、手札が一番少ない相手に1枚渡せる。', '12 The Hanged Man · If all opponents pass, you may give one card to the opponent with the fewest.'],
    13: ['13 死神｜死神を含む札を通常出しして、全員がパスすると、各相手の手札から白札も含めて最も強い1枚を捨てさせる。最後の1枚は除く。', '13 Death · If all opponents pass after a normal play containing Death, each loses their strongest card, including white cards, unless it is their last card.'],
    14: ['14 節制｜色の固定・強弱の逆転・審判の回収待ちを解除する。', '14 Temperance · Clears suit lock, reversed ranks, and Judgement’s pending recovery.'],
    15: ['15 悪魔｜全員がパスすると、希望者が2人以上なら札を1枚ずつ交換。見送った相手は、持っていれば1Đ渡す。', '15 The Devil · If all opponents pass, two or more participants exchange one card each. Opponents who sit out pay the player 1Đ if they have it.'],
    20: ['20 審判｜強弱を逆にする。次に場を流した人は、手札が7枚以下なら、他の人の捨て札から小札を1枚拾える。', '20 Judgement · Flips rank order. Whoever clears the table next may recover one Minor from another player’s discards if they hold seven cards or fewer.'],
    21: ['21 世界｜強弱が逆転していなければ、白札1枚に返してすぐ場を流せる。', '21 The World · Unless ranks are reversed, it beats one white card and clears the center immediately.']
};
const aceReplyLesson = 'major-16-19';
const aceReplyCards = [16,17,18,19];
const aceReplyCopy = ['16〜19｜白ともう1色を持ち、どちらの色としても使える。同じ色のAに対抗できる。',
    '16–19 · These cards count as white or their other color. They can counter an Ace of that other color.'];
const minor = {
    5: ['5｜出した枚数ぶん、次の人の番を飛ばす。', '5 · Skip one turn per card played.'],
    8: ['8｜1枚なら、その8を奪って手札4枚と5枚役を作るときだけ返せる。8を2枚以上出すと、すぐ場が流れる。', '8 · The only reply to one 8 is to take it and make a five-card hand with four of your own cards. Playing two or more 8s clears the table.'],
    11: ['11｜数字の強弱を逆にする。もう一度で元に戻る。', '11 · Reverses ranks, or restores them if already reversed.'],
    12: ['12｜誰にも返されなければ、手札を1枚手放せる。小札は墓地へ、大札は除外。', '12 · If no one beats it, you may discard one Minor or exile one Major from your hand.'],
    13: ['小札13・14｜同じ色の札1枚に返すと、返せる色を固定する。', 'Minor 13 or 14 · Beat a single card of the same color to lock that color.'],
};
export function readCpuCardLessons(storage) {
    try { const values = JSON.parse(storage?.getItem(key) ?? '[]'); return new Set(Array.isArray(values) ? values : []); }
    catch { return new Set(); }
}
export function rememberCpuCardLesson(seen, id, storage) {
    seen.add(id);
    try { storage?.setItem(key, JSON.stringify([...seen])); } catch { /* Until reload, still show once. */ }
}
export function firstCpuCardLesson(events, seen, arcanaTier, {cpu = true, playing = true, playerRating} = {}) {
    if (!cpu || !playing) return null;
    for (const ev of events) {
        if (ev.type !== 'start' && ev.type !== 'play') continue;
        const cards = ev.cards ?? [];
        for (const card of cards) {
            // Skip without marking seen, so a later match below 1200 can still teach it.
            if (card.major && playerRating >= 1200) continue;
            // In a mixed 12, the Hanged Man replaces the Minor 12's removal.
            if (!card.major && card.num === 12 && cards.some(c=>c.major && c.num===12)) continue;
            const introductory = arcanaTier === 'limited' ? 'white' : 'white-full';
            const introduce = card.major && !seen.has(introductory);
            // Individual effects are not taught on a five-card play or Call.
            const normal = ev.type !== 'play' || ev.kind === 'normal';
            const n = !card.major && card.num === 14 ? 13 : card.num;
            const aceReply = card.major && aceReplyCards.includes(n);
            const id = aceReply ? aceReplyLesson : `${card.major ? 'major' : 'minor'}-${n}`;
            // People who saw any of the old individual tips already learned this.
            const explained = seen.has(id) || (aceReply && aceReplyCards.some(num=>seen.has('major-'+num)));
            const detail = normal && !(ev.type === 'start' && n === 5) && !explained
                ? (aceReply ? aceReplyCopy : card.major ? major[n] : minor[n])
                : null;
            if (introduce) {
                const copy = introductory === 'white'
                    ? ['このルールでは、中央の白札は奪えません。', 'In this mode you cannot take a white card from the center.']
                    : ['中央の白札を奪えるのは、21（世界）を含む白札5枚で「ザ・ワールド」を作るときだけ。', 'You can only take a white card from the center to make The World: five white cards including 21.'];
                if (detail) return {id:introductory, also:id, card:card.id, copy:copy.map((line, i)=>line+'\n'+detail[i])};
                return {id:introductory, card:card.id, copy};
            }
            if (detail) return {id,card:card.id,copy:detail};
        }
    }
    return null;
}
