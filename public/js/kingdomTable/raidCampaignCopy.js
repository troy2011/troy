// Used by the raid map, waiting room, and active crew's final story.
export function raidCampaignTitle(outcome,L){
  return outcome==='saved'?L('クラーケン討伐','Kraken slain'):
    outcome==='fallen'?L('王国は滅びた','The kingdom has fallen'):'';
}
export function raidCampaignStory(outcome,L){
  return outcome==='saved'?L('クラーケンは沖へ退き、王国の港は守られた。','The Kraken retreats. The kingdom’s harbor is safe.'):
    outcome==='fallen'?L('期限までにクラーケンを倒せず、港は大きな被害を受けた。酒場の灯りを頼りに、ここから建て直そう。','Time ran out before the Kraken fell. The harbor took heavy damage. Follow the tavern lantern and rebuild.'):'';
}
