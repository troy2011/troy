import test from 'node:test';
import assert from 'node:assert/strict';
import {SHIP_TITLE_MS,shipSalvo,shipVoyageMs} from '../public/js/kingdomTable/roleShip.js';

test('five-card role titles follow the ship without a separate late reveal',()=>{
    assert.ok(SHIP_TITLE_MS>0 && SHIP_TITLE_MS<=130);
    for(let rank=1;rank<=8;rank++){
        const lastShot=shipSalvo(rank).at(-1)?.[0]??0;
        assert.ok(shipVoyageMs(rank)>=lastShot+100);
        assert.ok(shipVoyageMs(rank)>=SHIP_TITLE_MS+390);
    }
});
