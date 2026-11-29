import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveRuntime,requireDemoMode} from '../src/runtime.ts';
import {client,demo,loadEntries,saveEntry,removeEntry,resetDemo} from '../src/backend.ts';
import {createSubmission,loadSubmissions} from '../src/community-backend.ts';
import {examples} from '../src/directory.ts';
test('normal production config fails closed; demo requires separate explicit build mode',()=>{
 assert.equal(resolveRuntime(undefined,undefined,'production','true'),'unconfigured');
 assert.equal(resolveRuntime(undefined,undefined,'demo','false'),'unconfigured');
 assert.equal(resolveRuntime(undefined,undefined,'demo','true'),'demo');
 assert.equal(resolveRuntime('https://example.supabase.co','sb_publishable_example','production'),'live');
 assert.equal(resolveRuntime('https://example.supabase.co','sb_publishable_example','demo','true'),'unconfigured');
 assert.equal(resolveRuntime('https://example.supabase.co','sb_secret_example','production'),'unconfigured');
 assert.equal(resolveRuntime('https://example.supabase.co','x.'+btoa(JSON.stringify({role:'service_role'}))+'.x','production'),'unconfigured');
 assert.equal(resolveRuntime('http://example.supabase.co','sb_publishable_example','production'),'unconfigured');
 assert.throws(()=>requireDemoMode('unconfigured'),/disabled/);
});
test('missing backend never loads simulated data or permits mutations',async()=>{
 assert.equal(client,null);assert.equal(demo,false);assert.deepEqual(await loadEntries(),[]);
 await assert.rejects(saveEntry(examples[0]),/disabled/);
 await assert.rejects(removeEntry(examples[0].id),/disabled/);
 await assert.rejects(createSubmission(examples[0],'any'),/disabled/);
 await assert.rejects(loadSubmissions('any'),/disabled/);
 assert.throws(resetDemo,/disabled/);
});
