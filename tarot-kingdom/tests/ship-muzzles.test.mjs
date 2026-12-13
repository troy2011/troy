import test from 'node:test';
import assert from 'node:assert/strict';
import {shipSalvo,shipStock} from '../public/js/kingdomTable/roleShip.js';
import {shipMuzzle} from '../public/js/kingdomTable/shipMuzzles.js';

test('distinct hull art has distinct low-hull muzzle anchors, and short banks can be reused',()=>{
    const ships=shipStock();
    const signatures=new Set();
    for(const {id} of ships) {
        const points=shipSalvo(7).map((_,i)=>shipMuzzle(id,i));
        if(id==='oseberg')assert(points.every(point=>point===null),id);
        else if(id==='galera-real') {
            assert(points.every(([x,y])=>x>.7&&x<1&&y>.55&&y<1),id);
            assert(points.every(point=>point===points[0]),'all shots use the same bow opening');
        } else if(id==='adventure-galley') {
            assert(points.every(([x,y])=>x>.62&&x<.70&&y>.69&&y<.72),'use the gaps in the top rail, never the oar sockets');
        } else assert(points.every(([x,y])=>x>.1&&x<.8&&y>.75&&y<.95),id);
        signatures.add(JSON.stringify(points));
    }
    assert.equal(signatures.size,ships.length);
    assert.deepEqual(shipMuzzle('ranger',2),shipMuzzle('ranger',0));
    assert.notDeepEqual(shipMuzzle('constitution',3),shipMuzzle('constitution',0));
});

test('adopted fresh cutouts are used by id and Victoria retains its approved sail variant',()=>{
    const byId=new Map(shipStock().map(ship=>[ship.id,new URL(ship.image).pathname.split('/').pop()]));
    for(const id of ['adventure-galley','vasa','oseberg','galera-real']) assert.equal(byId.get(id),id+'-fresh-v2-ship.webp');
    assert.equal(byId.get('victoria'),'victoria-offset-sails-ship.webp');
});
