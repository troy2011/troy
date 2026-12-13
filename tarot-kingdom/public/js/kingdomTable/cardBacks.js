// Artwork and public prices only. The game server owns entitlement and balance.
const folder='assets/tarot-kingdom-table/card-backs/';
export const backStock=[
    ['skull','髑髏','Skull',0],
    ['compass','羅針盤','Compass',100],
    ['kraken','深海のクラーケン','Deep-sea Kraken',150],
    ['chart','古い海図','Old Sea Chart',200],
    ['waves','翠の荒波','Emerald Breakers',250],
    ['moon','月夜の航路','Moonlit Passage',300],
].map(([id,ja,en,price])=>({id,ja,en,price,image:id==='skull'?'assets/pirate-tarot/back.webp':folder+id+'.webp'}));
export const backArt=(id,fallback)=>id==='skull'?fallback:(backStock.find(x=>x.id===id)?.image??fallback);
