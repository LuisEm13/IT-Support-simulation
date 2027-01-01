import React,{useState} from 'react'
import {CheckCircle2,XCircle,MinusCircle} from 'lucide-react'
import {SITE,linked,wire,reachable,devices,resolve,dnsOK,probe,ipv6,mask} from './engine/network'
import {useLab,Button} from './ui'
import {Field} from './Controls'
export function Packet(){
 const {session:{w,mode}}=useLab(),d=w.nodes[w.device],dc=w.nodes.DC01
 const [protocol,pick]=useState('HTTPS'),[sent,transmit]=useState(false)
 const gateway=devices(w).find(n=>n.ip===d.gateway&&n.kind==='Router')
 const dest=protocol==='HTTPS'?gateway:dc
 const layers=[
 ['Physical','Copper Ethernet',linked(w,d),'Check the cable and powered ports.'],
 ['Data link','VLAN '+d.vlan+' · '+d.mac,!!dest&&wire(w,d,dest),'Check VLAN membership and trunk settings.'],
 ['Network','IPv4 '+d.ip+'/'+d.prefix+' · '+mask(d.prefix),reachable(w,d,dest),'Inspect your subnet, duplicate IPs and gateway.'],
 ['Transport',protocol==='HTTPS'?'TCP destination port 443':'UDP destination port 53',protocol==='HTTPS'?gateway?.nat:d.dns===dc.ip,protocol==='HTTPS'?'The router must translate the private address.':'Packets must reach the configured resolver.'],
 ['Session',protocol==='HTTPS'?'Web session':'Connectionless query',true,''],
 ['Presentation',protocol==='HTTPS'?'TLS record':'DNS wire format',true,''],
 ['Application',protocol==='HTTPS'?'GET '+SITE:'A record for '+SITE,protocol==='HTTPS'?probe(w,d,SITE).ok:!!resolve(w,d,SITE)&&dnsOK(w),'Check the DNS role on DC01 and the preferred resolver.']
 ]
 const first=layers.findIndex(l=>!l[2])
 return <div className="stack"><p>Trace a simulated request across the OSI layers. Results follow the selected adapter and live topology.</p>
 <strong>{d.host} · IPv6 link-local {ipv6(d)}</strong>
 <div className="line"><Field label="Traffic" choices={['HTTPS','DNS']} value={protocol} onChange={v=>{pick(v);transmit(false)}}/><Button onClick={()=>transmit(true)}>Trace request</Button></div>
 {sent&&layers.map(([label,detail,ok,hint],i)=>{
 const skip=first>=0&&first<i,I=skip?MinusCircle:ok?CheckCircle2:XCircle
 return <div className="goal" key={label}><I size={18} color={skip?'#8998af':ok?'#09976b':'#d93e55'}/><div><strong>{i+1} · {label}</strong><small>{skip?'Waiting for lower layers':detail}</small>{!skip&&!ok&&mode!=='Assessment'&&<small>{hint}</small>}</div></div>
 })}</div>
}
