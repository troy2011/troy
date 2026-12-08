// The new tutorial coaches a normal, unforced round. Only the initial deal is authored.
import * as Rules from './rules.js?v=173-death-1';

import {skippedSeats} from './selfSkip.js?v=2';

export const FIRST_VOYAGE_KEY = 'tarot-kingdom-table:first-voyage-intro';
const BASIC_HANDS = [
    ['wand-7','wand-10','cup-10','sword-10','wand-9','coin-9','cup-4','coin-4'],
    ['coin-15','wand-2','cup-2','sword-3','coin-5','sword-8','sword-11','coin-13'],
    ['sword-2','cup-3','wand-5','sword-7','cup-8','cup-11','coin-12','wand-14']
];
export function firstVoyageDeck(major=false) {
    const hands = BASIC_HANDS.map(hand=>hand.slice());
    if (major) {
        hands[0][0]='major-14'; hands[1][4]='major-5'; hands[2][4]='major-11';
        hands[2][7]='major-19';
    }
    const pack = Rules.buildDeck().filter(card=>major || !card.major);
    const order = [...Array.from({length:Rules.HAND_LIMIT},(_,i)=>hands.map(hand=>hand[i])).flat(),'wand-4'];
    const used = new Set(order), byId = new Map(pack.map(card=>[card.id,card]));
    return [...pack.filter(card=>!used.has(card.id)), ...order.reverse().map(id=>byId.get(id))];
}

// Recognise actual committed effects, not every card rank. A finishing play, a
// five-card hand, or a failed attempt which suppresses the numbered effect teaches nothing yet.
export function collectVoyageLessons(round, events, seen) {
    const lessons = [];
    const add = (key, ev, play) => {
        if (seen.has(key)) return;
        seen.add(key);
        lessons.push({key, actor:ev.by ?? play?.by, card:play?.cards?.[0]?.id ?? round.effectTriggerCard?.id,
            skipped:ev.skippedSeats ?? ev.seats ?? [], count:ev.count, on:ev.on, suit:ev.suit});
    };
    let play;
    for (const event of events) {
        if (event.type==='play' || event.type==='start') play=event;
        switch (event.type) {
            case 'skip': {
                const log=round.events ?? events;
                const key=play?.cards?.some(card=>card.id==='major-5') ? 'double-grog' : 'skip';
                add(key,{...event,skippedSeats:skippedSeats(log,log.indexOf(event),round.players?.length)},play);
                break;
            }
            case 'cut': add('cut',event,play); break;
            case 'back': add('back',event,play); break;
            case 'justiceHan': add('pirate-code',event,play); break;
            case 'lock': add('lock',event,play); break;
            case 'reset': add('christening',event,play); break;
            case 'deathDecree': add('reaping',event,play); break;
            case 'clear':
                if (play?.type==='play' && play.kind==='normal') {
                    if (play.cards.length>1 && play.cards.every(card=>card.num===8)) add('clear-eight',event,play);
                    if (play.cards.length===1 && play.cards[0].id==='major-21') add('world',event,play);
                }
                if (round.phase==='trash' && round.trashKind==='knight') add('banish',event);
                if (round.phase==='give') add('hang',event);
                if (round.phase==='deathSwap') add('swap',event);
                if (round.phase==='retrieve') add('revive',event);
                break;
        }
    }
    return lessons;
}

export function preferVoyageEffect(round, seat, seen) {
    if (round.phase!=='play' || round.turn!==seat) return null;
    const priority = move => {
        if (move.type!=='normal' || move.cards.length>=round.players[seat].hand.length) return null;
        const card=move.cards[0];
        if (card.num===5) return move.cards.some(card=>card.id==='major-5')?'double-grog':'skip';
        if (card.num===8) return move.cards.length===1?'cut':'clear-eight';
        if (card.num===11 || card.id==='major-20') return 'back';
        if (card.id==='major-14' && (round.lock||round.back||round.judgement)) return 'christening';
        return null;
    };
    const move = Rules.listMoves(round,seat).find(move=>{const key=priority(move); return key && !seen.has(key);});
    return move ? {type:'play',ids:move.cards.map(card=>card.id),kind:'normal'} : null;
}

export function voyageLessonCopy(lesson, en, name) {
    const actor=Number.isInteger(lesson.actor) ? name(lesson.actor) : '';
    const suits={wand:['ワンド','Wands'],cup:['カップ','Cups'],sword:['ソード','Swords'],coin:['ペンタクル','Pentacles']};
    const skipped=lesson.skipped.map(name).join(en?' and ':'と');
    const pair = {
        skip: [skipped ? `${actor}の5で、${skipped}の番が飛んだ。` : '5の効果。次の人の番が飛ぶ。',
            skipped ? `${actor} played a 5 and skipped ${skipped}’s turn.` : 'A 5 skips the next turn.'],
        'double-grog':[skipped ? `ダブルグロッグ。${skipped}の番が飛んだ。` : '法王のダブルグロッグ。次の2席が飛ぶ。',
            skipped ? `Double Grog skipped ${skipped}.` : 'Double Grog skips the next two turns.'],
        'pirate-code':['正義で11バックを解除。パイレーツ・コードで＋1Đ。','Justice ended Eleven Back. Pirate Code awards +1Đ.'],
        cut:['この8を奪って5枚役を作るか、パス。全員がパスすると中央の札が片づく。','Take this 8 to make a five-card hand or pass. If everyone passes, the table clears.'],
        'clear-eight':['8を2枚以上出すと、すぐ場が流れる。','Two or more 8s clear the table immediately.'],
        back:lesson.on?['11バック。中央の札が片づくまで、小さい数字が強い。','Eleven Back: smaller ranks now win.']:['11バック解除。大きい数字が強い。','Eleven Back is off. Higher ranks win.'],
        lock:[`${suits[lesson.suit]?.[0]??'同じスート'}でロック。普通に返す札はこのスートだけ。`,`Suit lock: ordinary replies must match ${suits[lesson.suit]?.[1]??'the suit'}.`],
        banish:[actor ? `${actor}が12で場を流した。手札を1枚除外できる。` : '12で場を流した人は、手札を1枚除外できる。','The player who cleared with a 12 may exile one card.'],
        christening:['節制で、場に残っていた効果が解除された。','Temperance removed the active table effects.'],
        world:['世界が大札1枚に返したので、すぐ場が流れた。','The World answered a single Major and cleared the table.'],
        reaping:['死神で場を流すと、相手の小札11〜14が墓地へ。','Death clearing the table can send opposing Minor 11–14 cards to the grave.'],
        hang:['吊るされた男。手札がいちばん少ない相手に1枚渡せる。','The Hanged Man lets you give a card to the opponent with the fewest cards.'],
        swap:['悪魔。参加した人同士で手札を1枚交換する。','The Devil lets participants exchange one card.'],
        revive:['審判。相手の墓地から小札を1枚回収できる。','Judgement lets you recover a Minor from an opponent’s grave.']
    }[lesson.key];
    return pair?.[Number(en)] ?? '';
}
