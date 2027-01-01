import {createClient} from '@supabase/supabase-js'
import {useState,useEffect,useRef} from 'react'
import {defaults} from './engine/catalog'
import { projectFetch, projectUrl } from './project'
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
export const db = import.meta.env.MODE === 'offline' ? null : createClient(projectUrl, key, {
  auth: { detectSessionInUrl: true },
  global: { fetch: projectFetch },
})
const initial=()=>({name:'Technician',created:Date.now(),sessions:{},results:[],activity:[],certs:[],preference:'Guided'})
const local=id=>'labdesk.v1.'+(id||'guest')
function read(id){try{return JSON.parse(localStorage.getItem(local(id)))||initial()}catch{return initial()}}
export function useStore(){
 const [data,set]=useState(()=>read()),[user,identify]=useState(null),[ready,load]=useState(!db),[status,sync]=useState('Local autosave'),[admin,authorize]=useState(false),[config,configure]=useState(defaults),[blocked,block]=useState(false)
 const current=useRef(null),connected=useRef(false),writes=useRef(Promise.resolve()),revision=useRef(0)
 useEffect(()=>{
 if(!db)return
 const sub=db.auth.onAuthStateChange((event,session)=>{
 const account=session?.user,id=account?.id||null
 if(current.current===id){if(!id)load(true);return}
 current.current=id;connected.current=false;authorize(false);configure(defaults);block(false);identify(account);load(false)
 if(!id){set(read());sync('Local autosave');load(true);return}
 setTimeout(async()=>{
 const [saved,profile,settings]=await Promise.all([db.from('lab_progress').select('state').eq('user_id',id).maybeSingle(),db.from('lab_profiles').select('*').eq('id',id).maybeSingle(),db.from('lab_settings').select('config').eq('id',1).maybeSingle()])
 if(current.current!==id)return
 const cached=read(id),record=(saved.data?.state?.updated||0)>(cached.updated||0)?saved.data.state:cached
 if(record.name==='Technician')record.name=account.user_metadata?.full_name||account.email.split('@')[0]
 connected.current=!saved.error&&!!profile.data&&!profile.data.suspended
 sync(connected.current?'Cloud sync on':'Local only · Cloud unavailable')
 authorize(profile.data?.is_admin===true);block(!!profile.data?.suspended)
 configure({...defaults,...settings.data?.config});set(record);load(true)
 },0)
 })
 return ()=>sub.data.subscription.unsubscribe()
 },[])
 useEffect(()=>{
 if(!ready||blocked)return
 const id=user?.id
 try{localStorage.setItem(local(id),JSON.stringify(data))}catch{sync('Browser storage full')}
 if(!id||!connected.current)return
 const n=++revision.current
 const timer=setTimeout(()=>{writes.current=writes.current.then(async()=>{
 if(id!==current.current)return
 const {error}=await db.from('lab_progress').upsert({user_id:id,state:data})
 if(n===revision.current)sync(error?'Local only · Sync failed':'Synced with Supabase')
 }).catch(()=>sync('Local only · Sync failed'))},400)
 return()=>clearTimeout(timer)
 },[data,ready,blocked,user])
 const update=fn=>set(prev=>{const next=structuredClone(prev);fn(next);next.updated=Date.now();return next})
 return {data,update,user,ready,status,admin,config,configure,blocked}
}
