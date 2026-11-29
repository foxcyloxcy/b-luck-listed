import {createClient} from '@supabase/supabase-js'
import type {Entry} from './domain.ts'
import {examples} from './directory.ts'
const url=import.meta.env.VITE_SUPABASE_URL, key=import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
export const client=url&&key?createClient(url,key):null
const storageKey='blucklisted-demo-v1'
export function localEntries():Entry[] {try{return JSON.parse(localStorage.getItem(storageKey)??'null')??examples}catch{return examples}}
export async function loadEntries():Promise<Entry[]> {if(!client)return localEntries();const {data,error}=await client.from('journal_entries').select('*').order('visit_date',{ascending:false});if(error)throw error;return data as Entry[]}
export async function saveEntry(entry:Entry) {if(!client){const all=localEntries();localStorage.setItem(storageKey,JSON.stringify([entry,...all.filter(x=>x.id!==entry.id)]));return};const {error}=await client.from('journal_entries').upsert(entry);if(error)throw error}
export async function removeEntry(id:string) {if(!client){localStorage.setItem(storageKey,JSON.stringify(localEntries().filter(e=>e.id!==id)));return};const {error}=await client.from('journal_entries').delete().eq('id',id);if(error)throw error}
export function resetDemo(){localStorage.removeItem(storageKey)}
