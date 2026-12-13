import {test} from 'node:test';
import assert from 'node:assert/strict';
import {buildDeck,aceCounterMajor} from '../public/js/kingdomTable/rules.js';
import {cardAbility,cardInspectDetails} from '../public/js/kingdomTable/cardAbility.js';

const deck = buildDeck();
const card = id => deck.find(card => card.id === id);
const ability = id => cardAbility(card(id),'ja');
const details = id => cardInspectDetails(card(id),'ja');

test('all 78 cards have distinct flavor apart from compact, labelled rules text', () => {
    const lines = new Set();
    for (const entry of deck) {
        Object.freeze(entry);
        const {effects, flavor} = cardInspectDetails(entry,'ja');
        assert.ok(typeof flavor === 'string' && flavor.length > 8);
        assert.ok(!lines.has(flavor), entry.id);
        lines.add(flavor);
        assert.ok(effects.every(({label,text}) => label && text && text.length <= 85), entry.id);
        assert.equal(effects.some(({label,text}) => label === '切札' && text.includes('＋1Đ')), entry.major);
        assert.ok(!cardAbility(entry,'ja').includes(flavor));
    }
    assert.equal(lines.size, 78);
    assert.deepEqual(details('wand-2').effects, []);
    assert.deepEqual(details('major-10').effects.map(effect=>effect.label), ['切札']);
    assert.match(ability('major-0'), /足りない数字.*色は持たない.*ファイブカード/);
    for (const invalid of [null,{major:true,num:22},{major:false,num:15,suit:'invalid'}]) {
        assert.deepEqual(cardInspectDetails(invalid,'ja'), {effects:[],flavor:''});
        assert.equal(cardAbility(invalid,'ja'), '');
    }
});

test('Death and Hanged Man use named rows; gifting can win but is not a last play', () => {
    assert.deepEqual(details('major-13').effects.map(effect=>effect.label), ['ザ・リーピング','切札']);
    assert.match(ability('major-13'), /死神を含む札を通常出しして場を流した時.*一番強い札.*白札も対象/);
    assert.match(ability('major-13'), /最後の1枚は捨てない/);
    assert.doesNotMatch(ability('major-13'), /追加で出|大札0〜12/);
    assert.deepEqual(details('major-12').effects.map(effect=>effect.label), ['ハングドォーバー','切札']);
    assert.equal(details('major-12').effects[1].text, 'このカード単体で最後に出して上がると＋1Đ。');
    assert.match(ability('major-12'), /最後の1枚を渡しても上がれる/);
    assert.match(ability('major-12'), /場を流した時、.*手札が最少の相手.*手番方向/);
    for (const suit of ['wand','cup','sword','coin']) {
        assert.match(details(suit + '-12').effects[0].text, /^場を流した時、.*除外/);
    }
    assert.doesNotMatch(ability('wand-12'), /相手へ渡/);
});

test('Ace counters, role recipes, and the current reset and exchange rules remain explicit', () => {
    for (const [suit, jp] of Object.entries({wand:'ワンド',cup:'カップ',sword:'ソード',coin:'ペンタクル'})) {
        const major = aceCounterMajor(suit);
        assert.ok(ability(suit + '-15').includes(jp + 'は' + major));
        assert.ok(!details(suit + '-15').effects.some(row => row.label === '強弱'));
        assert.match(ability('major-' + major), /白＋[赤青黄緑]。白札としても/);
        assert.match(ability('major-' + major), /小札Aにも返せるが、11バック中は不可.*フラッシュ.*最後の1枚なら出せる/);
    }
    assert.deepEqual(details('major-11').effects, [{label:'11バック',text:'数字の強弱を反転。'},{label:'パイレーツ・コード',text:'11バックを解除すると＋1Đ。'},{label:'切札',text:'このカード単体で最後に出して上がると＋1Đ。'}]);
    assert.doesNotMatch(ability('wand-11'), /手番を逆回り/);
    assert.match(ability('major-14'), /ロック・11バック・審判の回収待ちを解除.*8カット中は出せない/);
    assert.equal(details('major-15').effects[0].text, 'Aに負ける。');
    assert.match(details('major-15').effects.find(row => row.label === 'デッドマンズ・チェスト').text, /^悪魔で場を流した時/);
    assert.match(ability('major-15'), /2人以上.*次の参加者へ同時に渡す.*蓄積Đから1Đ.*ファイブカード/);
    assert.equal(details('major-5').effects[0].label, 'ダブルグロッグ');
    assert.equal(details('wand-5').effects[0].label, 'スキップ');
    assert.deepEqual(details('major-8').effects[0], {label:'マイティ・カット',text:'場を確実に流す'});
    assert.equal(details('wand-8').effects[0].label, '8カット');
    assert.doesNotMatch(ability('major-15'), /大札流し|出す条件/);
    assert.match(ability('major-20'), /手札が8枚未満.*ほかの人の墓地から小札1枚/);
    assert.match(ability('major-21'), /11バック中でなければ、大札1枚.*即流し/);
});
