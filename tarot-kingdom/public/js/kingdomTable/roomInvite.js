export const guestSeatArt = '/assets/tarot-kingdom-table/kraken-raid-v1/compass-doubloon.webp';

export function guestName(member,en) {
  return member?.guestNumber > 0 ? (en ? 'Guest ' : 'ゲスト') + member.guestNumber : member?.name;
}

export function roomInviteUrl(origin,code) {
  const url=new URL('/tarot-kingdom-table',origin);
  url.searchParams.set('room',code);
  url.searchParams.set('openExternalBrowser','1');
  return url.href;
}

export function roomLineUrl(invite,en) {
  const copy=en ? 'Up for a game of Daifugō?\nJoin and play without signing up.'
    : '大富豪、1戦やらない？\n登録なしで、そのまま遊べるよ。';
  return 'https://line.me/R/share?text='+encodeURIComponent(copy+'\n'+invite);
}

export async function drawRoomQr(canvas,invite) {
  const {default:QRCode}=await import('../vendor/room-qr/qr.js');
  const symbol=new QRCode(-1,0); // Automatic version, medium error correction.
  symbol.addData(invite);symbol.make();
  const modules=symbol.getModuleCount(), quiet=4, scale=6;
  canvas.width=canvas.height=(modules+2*quiet)*scale;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.fillStyle='#18100a';
  for(let row=0;row<modules;row++)for(let col=0;col<modules;col++){
    if(symbol.isDark(row,col))ctx.fillRect((col+quiet)*scale,(row+quiet)*scale,scale,scale);
  }
}
