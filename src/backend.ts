import { createClient } from "@supabase/supabase-js";
import type { Entry } from "./domain.ts";
import { examples,branches,type DirectoryBranch } from "./directory.ts";
import { resolveRuntime,requireDemoMode } from './runtime.ts';
const url = import.meta.env?.VITE_SUPABASE_URL,
  key = import.meta.env?.VITE_SUPABASE_PUBLISHABLE_KEY;
export const runtimeMode=resolveRuntime(url,key,import.meta.env?.MODE,import.meta.env?.VITE_DEMO_MODE);
export const demo=runtimeMode==='demo';
export const client = runtimeMode==='live' ? createClient(url!.trim(),key!.trim()) : null;
export const requireDemo=()=>requireDemoMode(runtimeMode);
const storageKey = "blucklisted-demo-v1";
export function localEntries(): Entry[] {
  if(!demo)return [];
  try {
    return JSON.parse(localStorage.getItem(storageKey) ?? "null") ?? examples;
  } catch {
    return examples;
  }
}
export async function loadEntries(): Promise<Entry[]> {
  if (!client) return demo ? localEntries() : [];
  const entries:Entry[]=[];
  const pageSize=500;
  for(let offset=0;;offset+=pageSize){
    const {data,error}=await client.from('journal_entries').select('*').order('visit_date',{ascending:false}).order('id',{ascending:true}).range(offset,offset+pageSize-1);
    if(error)throw error;
    entries.push(...data as Entry[]);
    if(data.length<pageSize)return entries;
  }
}
export async function loadPlaces():Promise<DirectoryBranch[]>{
  if(!client)return branches;
  const places:DirectoryBranch[]=[];const pageSize=500;
  for(let offset=0;;offset+=pageSize){const {data,error}=await client.from('places').select('id,brand,branch,city,category,address,source_url,directory_listing').order('brand').order('branch').order('id').range(offset,offset+pageSize-1);if(error)throw error;places.push(...data as DirectoryBranch[]);if(data.length<pageSize)return places;}
}
export async function saveEntry(entry: Entry) {
  if (!client) {
    requireDemo();
    const all = localEntries();
    localStorage.setItem(
      storageKey,
      JSON.stringify([entry, ...all.filter((x) => x.id !== entry.id)]),
    );
    return;
  }
  const { error } = await client.from("journal_entries").upsert(entry);
  if (error) throw error;
}
export async function removeEntry(id: string) {
  if (!client) {
    requireDemo();
    localStorage.setItem(
      storageKey,
      JSON.stringify(localEntries().filter((e) => e.id !== id)),
    );
    return;
  }
  const { error } = await client.from("journal_entries").delete().eq("id", id);
  if (error) throw error;
}
export function resetDemo() {
  requireDemo();
  localStorage.removeItem(storageKey);
  localStorage.removeItem("blucklisted-demo-submissions-v2");
  localStorage.removeItem("blucklisted-demo-evidence-v2");
  localStorage.removeItem("blucklisted-demo-profile");
}
