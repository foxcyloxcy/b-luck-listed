export type RuntimeMode = 'live' | 'demo' | 'unconfigured';
export function resolveRuntime(url?:string,key?:string,mode?:string,flag?:string):RuntimeMode {
  const u=url?.trim()??'',k=key?.trim()??'';
  if(mode==='demo')return !u&&!k&&flag==='true'?'demo':'unconfigured';
  if(!u||!k)return 'unconfigured';
  try {
    const parsed=new URL(u);
    if(parsed.protocol!=='https:'||!parsed.hostname.endsWith('.supabase.co')||parsed.username||parsed.password||parsed.pathname!=='/'||parsed.search||parsed.hash)return 'unconfigured';
    // Browser code accepts only a modern publishable key (or the legacy anon JWT), never a secret/service-role key.
    if(/^sb_publishable_[A-Za-z0-9_-]+$/.test(k))return 'live';
    const parts=k.split('.');
    if(parts.length===3&&JSON.parse(atob(parts[1].replace(/-/g,'+').replace(/_/g,'/'))).role==='anon')return 'live';
  } catch { /* Invalid configuration stays disabled. */ }
  return 'unconfigured';
}
export function requireDemoMode(mode:RuntimeMode){if(mode!=='demo')throw new Error('Personal Supabase is not configured. Submissions and administration are disabled.')}
