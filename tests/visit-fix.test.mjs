import assert from 'node:assert';
import { REVISIT_DATA, PREDICTED_VISITS } from '../features/tai-revisit/data/revisit-data.js';
const today='2026-12-14';
const df=REVISIT_DATA.find(s=>s.nameEn==='Doublefive Light Catcher');
assert.deepEqual(df.visits.at(-1),{date:'2026-12-03',endDate:'2026-12-07',type:'TS'});
const dp=REVISIT_DATA.find(s=>s.nameEn==='Dancing Performer');
assert.equal(dp.visits.at(-1).endDate,'2026-12-03');
assert.equal(PREDICTED_VISITS.length,1);
assert.ok(PREDICTED_VISITS[0].endDate>=today);
assert.ok(REVISIT_DATA.some(s=>s.nameJa===PREDICTED_VISITS[0].nameJa));
// upcoming logic mirror: SV/TS with endDate >= today + predictions
const items=[];
REVISIT_DATA.forEach(s=>s.visits.forEach(v=>{if((v.type==='SV'||v.type==='TS')&&v.endDate&&v.endDate>=today)items.push(s.nameEn)}));
assert.deepEqual(items,[]);
console.log('visit-fix tests passed');
