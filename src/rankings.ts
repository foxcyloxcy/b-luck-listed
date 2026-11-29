import {activeEntries,average,branchKey,groups,publicEntries,type Entry} from './domain.ts';

export type ContributorProfile={public_id:string;display_name:string};
export function validateAlias(value:string):string|null {
 const name=value.trim();
 if(name.length<3||name.length>40||!/^\p{L}[\p{L}\p{N} ._-]*$/u.test(name)||/[\r\n]/.test(name))return 'Choose a public name of 3–40 characters using letters, numbers, spaces, dots, dashes or underscores.';
 if(/^(lucky llemos|admin|moderator|b-luck-listed|blucklisted|editorial desk)$/i.test(name))return 'That name is reserved for the editorial team.';
 return null;
}
export const contributorName=(e:Entry)=>e.origin==='community'?(e.contributor_name||'Community contributor'):'Lucky Llemos';
export function placeRankings(entries:Entry[]) {
 return groups(entries).filter(p=>p.avg!==null&&p.avg<=3).sort((a,b)=>(a.avg!-b.avg!)||(b.count-a.count)||branchKey(a).localeCompare(branchKey(b)));
}
export function dishRankings(entries:Entry[]) {
 const map=new Map<string,{name:string;brand:string;branch:string;city:string;scores:number[];reviews:Set<string>}>();
 for(const e of activeEntries(entries))for(const d of e.dishes){
  const key=branchKey(e)+'|'+d.name.normalize('NFKC').trim().replace(/\s+/g,' ').toLowerCase();
  const item=map.get(key)??{name:d.name,brand:e.brand,branch:e.branch,city:e.city,scores:[],reviews:new Set<string>()};
  // Count at most one rating per dish name per visit rather than rewarding duplicate line items.
  if(item.reviews.has(e.id))continue;
  item.scores.push(d.rating);item.reviews.add(e.id);map.set(key,item);
 }
 return [...map.values()].map(({scores,reviews,...item})=>({...item,avg:average(scores)!,count:reviews.size})).filter(d=>d.avg<=2).sort((a,b)=>a.avg-b.avg||b.count-a.count||a.name.localeCompare(b.name));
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
