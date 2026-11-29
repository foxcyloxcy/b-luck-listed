import test from 'node:test'
import assert from 'node:assert/strict'
import {activeEntries,branchKey,groups,isNegative,newEntry,publicEntries,safeUrl,stats,validate} from '../src/domain.ts'
import {examples} from '../src/directory.ts'

test('drafts are invisible in the public journal',()=>{assert.equal(publicEntries([{...examples[0],status:'draft'}]).length,0)})
test('only low visit or dish rating qualifies',()=>{assert.equal(isNegative({...examples[0],overall:4,dishes:[]}),false);assert.equal(isNegative({...examples[0],overall:4}),true)})
test('resolved notes are public but excluded from current statistics',()=>{const e={...examples[0],resolved:true,update_note:'Improved'};assert.equal(publicEntries([e]).length,1);assert.equal(activeEntries([e]).length,0);assert.equal(stats([e]).resolved,1)})
test('visit count and branch count differ',()=>{const result=stats([examples[0],{...examples[0],id:'2'}]);assert.equal(result.entries,2);assert.equal(result.branches,1);assert.equal(result.avg,2)})
test('branch rollups are case insensitive and do not combine other branches',()=>{const x=examples[0];assert.equal(branchKey(x),branchKey({...x,brand:x.brand.toUpperCase()}));assert.equal(groups([x,{...x,branch:'Other branch'}]).length,2)})
test('rejects publishing high-rating experience',()=>{assert.match(validate({...examples[0],overall:5,dishes:[]})!,/Only experiences/)})
test('rejects incomplete record',()=>{assert.match(validate(newEntry())!,/Complete/)})
test('valid example and safe http URL',()=>{assert.equal(validate(examples[0]),null);assert.equal(safeUrl('javascript:alert(1)'), '');assert.equal(safeUrl('https://example.com'),'https://example.com/')})
test('invalid scores and negative spending rejected',()=>{assert.match(validate({...examples[0],overall:0})!,/scores/);assert.match(validate({...examples[0],spent:-1})!,/non-negative/)})
test('follow-up requires a note',()=>{assert.match(validate({...examples[0],resolved:true})!,/follow-up/)})
