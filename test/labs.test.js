import test from 'node:test'
import assert from 'node:assert/strict'
import {act,createWorld,correctEnd,cablePass} from '../src/engine/world.js'
import {labs,roles,tickets} from '../src/engine/catalog.js'
import {probe,SITE,LAN,reachable,access,command,domainOK} from '../src/engine/network.js'
import {grade,percent} from '../src/engine/grading.js'
function harness(lab,ticket){
 const w=createWorld(lab,ticket),run=(action,params)=>act(w,action,params),use=id=>run('use',{id}),cmd=line=>run('command',{line})
 const set=changes=>run('network',{...w.nodes[w.device],...changes}),inspect=name=>run('inspect',{name})
 const pass=()=>assert.equal(grade(w).passed,true,JSON.stringify(grade(w)))
 return {w,run,use,cmd,set,inspect,pass,...w.nodes}
}
function dns({cmd,set}){
 cmd('ipconfig /all');cmd('ping 192.168.50.1');cmd('nslookup '+SITE);set({dns:LAN+10});cmd('nslookup '+SITE);cmd('ping '+SITE)
}
test('every lab has unmet objectives before starting',()=>{for(const k in labs)assert.equal(percent(createWorld(k)),0)})
test('DNS repair and verification must occur in order',()=>{
 const h=harness('network'),{w,PC01,PC02}=h
 assert.equal(probe(w,PC01,SITE).ok,false)
 assert.equal(probe(w,PC02,SITE).ok,true)
 assert.ok(probe(w,PC01,LAN+1).ok)
 dns(h);h.pass()
 assert.equal(grade(w,80,true).passed,false)
 h.set({ip:LAN+78})
 assert.equal(PC02.ip,LAN+101)
 assert.match(command(w,PC01,'ipconfig /all'),/192.168.50.78/)
 h.set({ip:PC02.ip});assert.ok(!reachable(w,PC01,PC02))
})
test('repair Ethernet and VLAN and observe switch, gateway, NAT and DHCP failure',()=>{
 const {w,run,use,cmd,set,PC01,PC02,SW01,R01,DC01,pass}=harness('topology')
 run('link',{a:'PC01',b:'SW01'})
 assert.ok(!reachable(w,PC01,PC02))
 use('PC02');set({vlan:1});use('PC01');cmd('ping '+LAN+1);cmd('ping '+SITE);pass()
 SW01.on=false;assert.ok(!probe(w,PC01,SITE).ok);SW01.on=true
 R01.nat=false;assert.ok(!probe(w,PC01,SITE).ok);R01.nat=true
 DC01.on=false;assert.ok(!probe(w,PC01,SITE).ok);cmd('ipconfig /renew')
 assert.match(PC01.ip,/^169.254/);DC01.on=true
 run('add',{kind:'Laptop'})
 assert.ok(!reachable(w,w.nodes[w.device],PC02))
})
function provision({run,set}){
 run('serverInstall');set({auto:false,ip:LAN+10,dns:LAN+10})
 for(const role of roles)run('role',{role})
 run('scope',{start:100,end:199,active:true})
}
test('server backup and scope exhaustion',()=>{
 const h=harness('server')
 provision(h);h.run('backup');h.use('PC01');h.cmd('ipconfig /renew');h.pass()
 h.w.scope.end=100;h.use('PC02');h.cmd('ipconfig /renew');assert.match(h.PC02.ip,/169.254/)
})
test('AD rejects incorrect DNS, independent clients, group ACL, lockout, RDP and offline logins',()=>{
 const h=harness('ad'),{w,run,set,cmd,use,pass,PC01,PC02,DC01}=h
 const domain='training.local',name='jay',group='Accounts',ou='Finance'
 provision(h);run('promote',{domain});run('ou',{name:ou});run('group',{name:group});run('user',{name,ou})
 run('membership',{name,group});run('share',{name:'Team',group});run('policy');run('rdp')
 use('PC01');cmd('ipconfig /renew');DC01.dns=LAN+9
 assert.match(run('join',{domain}),/unavailable/);DC01.dns=DC01.ip
 assert.ok(!PC01.domain&&!PC02.domain)
 for(const id of ['PC01','PC02']){
 use(id);cmd('ipconfig /renew');run('join',{domain});run('login',{name});cmd('gpupdate');run('read')
 }
 run('connect');pass();assert.equal(grade(w).score,96)
 assert.ok(access(w,PC01)&&access(w,PC02))
 use('PC01');set({dns:LAN+33});assert.ok(!domainOK(w,PC01)&&domainOK(w,PC02))
 use('DC01');run('lock',{name});assert.ok(!access(w,PC02));run('lock',{name})
 run('power');use('PC02');assert.match(run('login',{name}),/Cannot contact/)
})
test('hardware prevents incompatible installs, reports errors and rechecks boot configuration',()=>{
 const {w,run,pass}=harness('hardware')
 run('part',{index:1,slot:0});assert.equal(w.kit.placed.length,0)
 run('post');assert.ok(!w.kit.post)
 for(let i=0;i<10;i++)run('part',{index:i,slot:i})
 run('boot',{value:'SATA SSD'});run('post');pass()
 run('part',{index:6,slot:6});assert.equal(w.kit.post,false)
})
for(const type of ['Straight-through','Crossover'])test('build and fault test '+type,()=>{
 const {w,run,pass}=harness('cable'),c=w.cable
 run('cableType',{value:type,standard:'T568A'})
 for(let side=0;side<2;side++){
 for(let i=0;i<3;i++)run('nextWire',{side})
 correctEnd(c,side).forEach((v,i)=>run('swap',{side,i,j:c.ends[side].wires.indexOf(v)}))
 for(let i=3;i<8;i++)run('nextWire',{side})
 }
 run('tester');pass()
 for(const value of ['Short','Open']){run('fault',{value,side:0});run('tester');assert.ok(c.result.includes(value)&&!cablePass(c))}
 run('cut',{side:0});assert.ok(!c.result)
})
for(const os of ['Windows 10','Windows 11','Ubuntu'])test('install and update '+os,()=>{
 const {run,pass}=harness('os')
 for(const p of [{os},{boot:'USB'},{scheme:'GPT'},{format:os==='Ubuntu'?'ext4':'NTFS'},{name:'Francis'}])run('install',p)
 run('driver');run('update');pass()
})
test('security response',()=>{
 const {run,inspect,pass}=harness('security')
 inspect('Event Viewer');run('report',{id:1});run('adapter');run('quarantine');run('adapter');run('firewall')
 run('harden',{min:14,limit:3,least:true});run('backup');run('restore');pass()
})
for(const [key,t] of Object.entries(tickets))test('claim, investigate, repair and close '+key,()=>{
 const h=harness('desk',key),{w,run,cmd,set,inspect,use,pass}=h
 run('claim');run('triage',{value:t[3]});run('chat',{value:'What error did you see?'})
 run('close');assert.ok(!w.support.closed)
 cmd('ipconfig /all');cmd('ping DC01')
 switch(key){
 case 'dns':dns(h);break
 case 'login':use('DC01');inspect('Directory');run('lock',{name:'mia'});use('PC01');run('login',{name:'mia'});break
 case 'printer':inspect('Printers');inspect('Services');run('spool');run('print');break
 case 'dhcp':inspect('Network Settings');use('DC01');inspect('Server Manager');run('scope',{...w.scope,active:true});use('PC01');cmd('ipconfig /renew');cmd('ping '+LAN+1);break
 case 'cable':run('link',{a:'PC01',b:'SW01'});cmd('ping '+LAN+1);break
 case 'software':inspect('Settings');run('app');run('pdf');break
 case 'windows':inspect('Services');run('updater');run('update');break
 case 'gateway':set({gateway:LAN+1});cmd('ping '+SITE);break
 case 'account':use('DC01');inspect('Directory');run('membership',{name:'mia',group:'Staff'});use('PC01');run('read');break
 case 'threat':inspect('Event Viewer');run('adapter');run('quarantine');run('adapter');break
 }
 run('cause',{value:t[7]});run('chat',{value:'Could you please try again?'})
 run('notes',{value:'Identified '+t[7]+'. Restored service and verified with requester.'})
 run('close');pass()
})
