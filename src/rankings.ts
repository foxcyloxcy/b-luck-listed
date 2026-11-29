import {activeEntries,average,branchKey,groups,publicEntries,type Entry} from './domain.ts';

export type ContributorProfile={public_id:string;display_name:string};
export function validateAlias(value:string):string|null {
 const name=value.trim();
 if(name.length<3||name.length>40||!/^\p{L}[\p{L}\p{N} ._-]*$/u.test(name)||/[\r\n]/.test(name))return 'Choose a public name of 3–40 characters using letters, numbers, spaces, dots, dashes or underscores.';
 if(/^(lucky llemos|admin|moderator|b-luck-listed|blucklisted|editorial desk)$/i.test(name))return 'That name is reserved for the editorial team.';
 return null;
}
export const contributorName=(e:Entry)=>e.origin==='community'?(e.contributor_name||'Community contributor'):'Lucky Llemos';
export const placeHref=(p:Pick<Entry,'brand'|'branch'|'city'>)=>`#place/${encodeURIComponent(branchKey(p))}`;
export function placeRankings(entries:Entry[]) {
 return groups(entries).filter(p=>p.avg!==null&&p.avg<=3).sort((a,b)=>(a.avg!-b.avg!)||(b.count-a.count)||branchKey(a).localeCompare(branchKey(b)));
}
export function allDishRankings(entries:Entry[]) {
 const map=new Map<string,{name:string;brand:string;branch:string;city:string;byVisit:Map<string,number[]>}>();
 for(const e of activeEntries(entries))for(const d of e.dishes){
  const key=branchKey(e)+'|'+d.name.normalize('NFKC').trim().replace(/\s+/g,' ').toLowerCase();
  const item=map.get(key)??{name:d.name,brand:e.brand,branch:e.branch,city:e.city,byVisit:new Map<string,number[]>()};
  // Average repeated line items within one visit, then give every visit equal weight.
  item.byVisit.set(e.id,[...(item.byVisit.get(e.id)??[]),d.rating]);map.set(key,item);
 }
 return [...map.values()].map(({byVisit,...item})=>({...item,avg:average([...byVisit.values()].map(r=>average(r)!))!,count:byVisit.size})).sort((a,b)=>a.avg-b.avg||b.count-a.count||a.name.localeCompare(b.name));
}
export const dishRankings=(entries:Entry[])=>allDishRankings(entries).filter(d=>d.avg<=2);
export function placeSummary(entries:Entry[]){
 const all=publicEntries(entries),active=activeEntries(entries),criteria=new Map<string,number[]>();
 for(const e of active) for(const [name,score] of Object.entries(e.scores)){if(Number.isFinite(score)&&score>=1&&score<=5)criteria.set(name,[...(criteria.get(name)??[]),score]);}
 return {all,active,overall:average(active.map(e=>e.overall)),criteriaAverage:average(active.map(e=>average(Object.values(e.scores))).filter((v):v is number=>v!==null)),criteria:[...criteria].map(([name,values])=>({name,avg:average(values)!,count:values.length})),food:allDishRankings(active),improved:all.filter(e=>e.resolved).length};
}
export function contributorRankings(entries:Entry[]) {
 const map=new Map<string,{id:string;name:string;reviews:Set<string>;branches:Set<string>}>();
 for(const e of publicEntries(entries)){
  if(e.origin!=='community'||!e.contributor_id||!e.contributor_name)continue;
  const item=map.get(e.contributor_id)??{id:e.contributor_id,name:e.contributor_name,reviews:new Set<string>(),branches:new Set<string>()};
  item.reviews.add(e.id);item.branches.add(branchKey(e));map.set(item.id,item);
 }
 return [...map.values()].map(x=>({id:x.id,name:x.name,count:x.reviews.size,places:x.branches.size})).sort((a,b)=>b.count-a.count||b.places-a.places||a.name.localeCompare(b.name));
}
