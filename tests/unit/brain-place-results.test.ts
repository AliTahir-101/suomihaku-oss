import { test } from 'node:test';
import assert from 'node:assert/strict';
import {readPlaceResults, placeMapUrl, placeCopy, type PlaceResults} from '../../src/lib/brain/place-results';
import {facilityInventory} from '../../src/lib/brain/osm-facilities';
import {compactChatTurns, readDeviceChats} from '../../src/lib/brain/device-chats';
import {contentSecurityPolicy} from '../../src/lib/security-headers';
const fixture:PlaceResults={municipality:'Jyväskylä',snapshot:'2026-10-17T20:06:36Z',matched:1,truncated:false,items:[{id:'way/123',name:'Example',operatorType:'unknown',lat:62.2,lon:25.7,approximate:true}]};
void test('place payload is bounded and rejects hostile identities and incomplete coordinates',()=>{
 assert.deepEqual(readPlaceResults(fixture),fixture);
 for(const patch of [{id:'javascript:alert(1)'},{lat:91},{lon:NaN},{lat:null},{operatorType:'verified-public'}]) assert.equal(readPlaceResults({...fixture,items:[{...fixture.items[0],...patch}]}),undefined);
 assert.equal(readPlaceResults({...fixture,matched:2,items:[fixture.items[0],fixture.items[0]]}),undefined);
 assert.equal(readPlaceResults({...fixture,matched:21,items:Array(21).fill(fixture.items[0])}),undefined);
 assert.equal(readPlaceResults({...fixture,items:[{...fixture.items[0],lat:null,lon:null}]})?.items[0].lat,null);
});
void test('real coordinates are retained, absent or invalid positions never become pins',()=>{
 const r=facilityInventory({elements:[{type:'area',id:1},{type:'node',id:1,lat:62,lon:25},{type:'way',id:2,center:{lat:63,lon:26}},{type:'way',id:3},{type:'node',id:4,lat:300,lon:0}]});
 assert.deepEqual(r.sites.map(s=>[s.lat,s.lon,s.approximate]),[[62,25,false],[63,26,true],[null,null,true],[null,null,false]]);
 assert.equal(r.unknown,4);
});
void test('maps links use coordinates, never invented business identifiers',()=>{
 const url=new URL(placeMapUrl(fixture.items[0])!);
 assert.equal(url.hostname,'www.google.com');assert.equal(url.searchParams.get('query'),'62.2,25.7');assert.equal(url.searchParams.has('query_place_id'),false);
 assert.equal(placeMapUrl({...fixture.items[0],lat:null,lon:null}),null);
});
void test('saved chats preserve validated place cards and discard malformed map payloads',()=>{
 const turns=compactChatTurns([{question:'Where?',result:{markdown:'Map results',sources:[],places:fixture}}]);
 assert.deepEqual(turns[0].result.places,fixture);
 const now=Date.now();const saved=[{id:'test',updatedAt:now,turns}];
 assert.deepEqual(readDeviceChats(JSON.stringify(saved),now)[0].turns[0].result.places,fixture);
 saved[0].turns[0].result.places={...fixture,matched:-1};
 assert.equal(readDeviceChats(JSON.stringify(saved),now)[0].turns[0].result.places,undefined);
});
void test('all four languages explain coverage and local-only tiles stay out of production CSP',()=>{
 for(const language of ['en','fi','sv','ru'] as const) for(const value of Object.values(placeCopy[language])) assert.ok(value.trim().length);
 assert.match(contentSecurityPolicy('test',true,false),/https:\/\/tile.openstreetmap.org/);
 assert.doesNotMatch(contentSecurityPolicy('test',false,true),/tile.openstreetmap.org/);
});
