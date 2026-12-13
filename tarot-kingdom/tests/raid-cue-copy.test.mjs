import assert from 'node:assert/strict';
import {test} from 'node:test';
import {compactRaidCue,raidCueGuidance,RAID_FORECAST_COPY} from '../public/js/kingdomTable/raidCueCopy.js';

const ja=(x)=>x;
const en=(x,y)=>y;
const opts={color:['赤','red'],solo:false};
test('every full raid event says what to do, while its first hint stays unlabelled',()=>{
  const expected={surge:'8',current:'11',school:'赤の13・14',eye:'場の札を奪って',bell:'白い5',gold:'同じ数字3枚',lamps:'1人1回',still:'5枚役で上がる'};
  for(const kind of Object.keys(RAID_FORECAST_COPY)){
    assert.ok(raidCueGuidance({kind,state:'pending'},opts,ja).ordinary.includes(expected[kind]),kind);
    const english=raidCueGuidance({kind,state:'pending'},opts,en).ordinary;
    assert.match(english,/[a-z]{3}/i);
    assert.equal(raidCueGuidance({kind,state:'pending',previewing:true},opts,ja).ordinary,'');
    assert.match(raidCueGuidance({kind,state:'great',early:true},opts,ja).ordinary,/先読み成功/);
    assert.notEqual(raidCueGuidance({kind,state:'partial'},opts,ja).ordinary,'');
  }
});
test('existing field conditions, lamps and jackpot do not mask a useful action',()=>{
  assert.match(raidCueGuidance({kind:'current',state:'pending'},{...opts,back:true},ja).ordinary,/強弱が戻ったら11/);
  assert.match(raidCueGuidance({kind:'school',state:'partial'},{...opts,locked:true},ja).ordinary,/今のロックが終わったら赤/);
  assert.match(raidCueGuidance({kind:'lamps',state:'partial',lit:2,crew:4,myLampLit:true},opts,ja).ordinary,/自分は点灯済み.*2\/4/);
  const both=raidCueGuidance({kind:'eye',state:'pending'},{...opts,jp:{state:'pending',stage:1,lastMark:'cut',nextDeal:false}},ja);
  assert.match(both.ordinary,/場の札を奪って/);
  assert.equal(both.jackpot,'JP：あと5枚役を1回（この局まで）');
});


test('commentary sounds like a call to act without changing the card condition',()=>{
  assert.equal(compactRaidCue({kind:'surge',state:'pending'},opts,ja),'迫るぞ！ 色つきの8だ！');
  assert.equal(compactRaidCue({kind:'eye',state:'pending'},{...opts,canSteal:false},ja),'今だ、手札で5枚役！');
  assert.equal(compactRaidCue({kind:'still',state:'pending',previewing:true},opts,ja),'');
});
