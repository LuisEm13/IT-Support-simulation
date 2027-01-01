-- LabDesk only. project_ref = txbtnravlqseugsulzdk
begin;
create table public.user_roles(
 user_id uuid primary key references public.profiles on delete cascade,
 role text not null check(role in ('learner','admin')), updated_at timestamptz default now() not null);
create table public.user_preferences(
 user_id uuid primary key references public.profiles on delete cascade,
 default_mode text not null default 'Guided' check(default_mode in ('Guided','Practice','Assessment')),
 avatar_path text check(avatar_path like user_id::text||'/%'), updated_at timestamptz not null default now());
create function lab_private.profile_init() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.user_roles(user_id,role) values(new.id,case when new.is_admin then 'admin' else 'learner' end)
 on conflict(user_id) do update set role=excluded.role,updated_at=now();
 insert into public.user_preferences(user_id) values(new.id) on conflict do nothing;
 return new;
end $$;
create trigger lab_role_sync after insert or update of is_admin on public.profiles for each row execute function lab_private.profile_init();
insert into public.user_roles(user_id,role) select id,case when is_admin then 'admin' else 'learner' end from public.profiles;
insert into public.user_preferences(user_id) select id from public.profiles;
create table public.learning_paths(id text primary key,title text not null, published boolean not null default true,created_at timestamptz not null default now());
create table public.learning_modules(id text primary key,path_id text not null references public.learning_paths,title text not null,created_at timestamptz not null default now());
create index module_path on public.learning_modules(path_id);
create table public.laboratories(id text primary key,module_id text unique references public.learning_modules,title text not null,level text not null,created_at timestamptz not null default now());
create table public.lessons(id text primary key,module_id text not null references public.learning_modules,lab_id text not null unique references public.laboratories,objective text not null,instructions text not null,created_at timestamptz not null default now());
create index lesson_module on public.lessons(module_id);
create table public.assessments(lab_id text primary key references public.laboratories,minutes int not null check(minutes>0),certificate_title text not null,created_at timestamptz not null default now());
create table public.assessment_questions(lab_id text references public.assessments,position int check(position>0),objective text not null,created_at timestamptz not null default now(),primary key(lab_id,position));
create table public.hardware_categories(id text primary key,title text not null,created_at timestamptz not null default now());
create table public.hardware_components(id text primary key,category text not null references public.hardware_categories,label text not null,specification text not null,created_at timestamptz not null default now());
create index component_category on public.hardware_components(category);
create table public.ticket_categories(id text primary key,category text not null,title text not null,priority text not null,created_at timestamptz not null default now());
create table public.achievements(id text primary key,created_at timestamptz not null default now());
insert into public.achievements(id) values('First session'),('First completed lab'),('Support technician'),('Perfect assessment'),('All paths complete');
insert into public.laboratories(id,title,level) values ('office','Virtual Lab','Sandbox');
-- Catalog generated from the executable training scenarios.
insert into public.learning_paths(id,title) values('network','Networking');
insert into public.learning_modules(id,path_id,title) values('network','network','Troubleshoot DNS connectivity');
insert into public.laboratories(id,module_id,title,level) values('network','network','Networking','Beginner');
insert into public.lessons(id,module_id,lab_id,objective,instructions) values('network','network','network','Troubleshoot DNS connectivity','Diagnose why PC01 can’t reach the company portal and restore access.');
insert into public.assessments(lab_id,minutes,certificate_title) values('network',15,'Network Troubleshooting Technician');
insert into public.assessment_questions(lab_id,position,objective) values('network',1,'Inspect PC01’s IP configuration');
insert into public.assessment_questions(lab_id,position,objective) values('network',2,'Test the default gateway');
insert into public.assessment_questions(lab_id,position,objective) values('network',3,'Diagnose the failed DNS lookup');
insert into public.assessment_questions(lab_id,position,objective) values('network',4,'Correct the DNS server');
insert into public.assessment_questions(lab_id,position,objective) values('network',5,'Verify name resolution and connectivity');
insert into public.learning_paths(id,title) values('topology','Server Room');
insert into public.learning_modules(id,path_id,title) values('topology','topology','Reconnect the branch office');
insert into public.laboratories(id,module_id,title,level) values('topology','topology','Server Room','Beginner');
insert into public.lessons(id,module_id,lab_id,objective,instructions) values('topology','topology','topology','Reconnect the branch office','Repair a physical link, isolate a VLAN fault and verify traffic.');
insert into public.assessments(lab_id,minutes,certificate_title) values('topology',10,'Network Support Technician');
insert into public.assessment_questions(lab_id,position,objective) values('topology',1,'Inspect the branch patch panel');
insert into public.assessment_questions(lab_id,position,objective) values('topology',2,'Restore PC01’s Ethernet link');
insert into public.assessment_questions(lab_id,position,objective) values('topology',3,'Place PC02 on the office VLAN');
insert into public.assessment_questions(lab_id,position,objective) values('topology',4,'Test the gateway from PC01');
insert into public.assessment_questions(lab_id,position,objective) values('topology',5,'Verify access to the portal');
insert into public.learning_paths(id,title) values('ad','Active Directory');
insert into public.learning_modules(id,path_id,title) values('ad','ad','Deploy a training domain');
insert into public.laboratories(id,module_id,title,level) values('ad','ad','Active Directory','Advanced');
insert into public.lessons(id,module_id,lab_id,objective,instructions) values('ad','ad','ad','Deploy a training domain','Connect two Windows clients to a domain and secure a shared folder.');
insert into public.assessments(lab_id,minutes,certificate_title) values('ad',45,'Active Directory Administrator');
insert into public.assessment_questions(lab_id,position,objective) values('ad',1,'Install Windows Server on DC01');
insert into public.assessment_questions(lab_id,position,objective) values('ad',2,'Assign a static address');
insert into public.assessment_questions(lab_id,position,objective) values('ad',3,'Configure DNS and DHCP');
insert into public.assessment_questions(lab_id,position,objective) values('ad',4,'Promote DC01 to a domain controller');
insert into public.assessment_questions(lab_id,position,objective) values('ad',5,'Create an OU, a user and a security group');
insert into public.assessment_questions(lab_id,position,objective) values('ad',6,'Grant group access to a new share');
insert into public.assessment_questions(lab_id,position,objective) values('ad',7,'Join PC01 and sign in');
insert into public.assessment_questions(lab_id,position,objective) values('ad',8,'Join PC02 and sign in');
insert into public.assessment_questions(lab_id,position,objective) values('ad',9,'Apply screen lock policy to both clients');
insert into public.assessment_questions(lab_id,position,objective) values('ad',10,'Read the share from both PCs');
insert into public.assessment_questions(lab_id,position,objective) values('ad',11,'Establish a remote session');
insert into public.learning_paths(id,title) values('server','Windows Server');
insert into public.learning_modules(id,path_id,title) values('server','server','Provision a Windows server');
insert into public.laboratories(id,module_id,title,level) values('server','server','Windows Server','Intermediate');
insert into public.lessons(id,module_id,lab_id,objective,instructions) values('server','server','server','Provision a Windows server','Set up a static server, DHCP scope, DNS, file services and backups.');
insert into public.assessments(lab_id,minutes,certificate_title) values('server',25,'Windows Server Administrator');
insert into public.assessment_questions(lab_id,position,objective) values('server',1,'Install Windows Server on DC01');
insert into public.assessment_questions(lab_id,position,objective) values('server',2,'Assign a static address');
insert into public.assessment_questions(lab_id,position,objective) values('server',3,'Configure DNS and DHCP');
insert into public.assessment_questions(lab_id,position,objective) values('server',4,'Enable File Services and Backup');
insert into public.assessment_questions(lab_id,position,objective) values('server',5,'Create a server restore point');
insert into public.assessment_questions(lab_id,position,objective) values('server',6,'Lease an address to PC01');
insert into public.learning_paths(id,title) values('hardware','Hardware Assembly');
insert into public.learning_modules(id,path_id,title) values('hardware','hardware','Build a working PC');
insert into public.laboratories(id,module_id,title,level) values('hardware','hardware','Hardware Assembly','Beginner');
insert into public.lessons(id,module_id,lab_id,objective,instructions) values('hardware','hardware','hardware','Build a working PC','Assemble the PC in 3D. Inspect the build and verify POST and BIOS.');
insert into public.assessments(lab_id,minutes,certificate_title) values('hardware',20,'Computer Hardware Technician');
insert into public.assessment_questions(lab_id,position,objective) values('hardware',1,'Remove the side panel');
insert into public.assessment_questions(lab_id,position,objective) values('hardware',2,'Fit Brass standoffs');
insert into public.assessment_questions(lab_id,position,objective) values('hardware',3,'Install Motherboard');
insert into public.assessment_questions(lab_id,position,objective) values('hardware',4,'Install LGA processor');
insert into public.assessment_questions(lab_id,position,objective) values('hardware',5,'Apply Thermal compound');
insert into public.assessment_questions(lab_id,position,objective) values('hardware',6,'Install CPU cooler');
insert into public.assessment_questions(lab_id,position,objective) values('hardware',7,'Install 8 GB DDR5 · 1');
insert into public.assessment_questions(lab_id,position,objective) values('hardware',8,'Install 8 GB DDR5 · 2');
insert into public.assessment_questions(lab_id,position,objective) values('hardware',9,'Install NVMe SSD');
insert into public.assessment_questions(lab_id,position,objective) values('hardware',10,'Install 650 W PSU');
insert into public.assessment_questions(lab_id,position,objective) values('hardware',11,'Install Graphics card');
insert into public.assessment_questions(lab_id,position,objective) values('hardware',12,'Install 2.5″ SATA SSD');
insert into public.assessment_questions(lab_id,position,objective) values('hardware',13,'Install 3.5″ hard disk');
insert into public.assessment_questions(lab_id,position,objective) values('hardware',14,'Connect SATA data pair');
insert into public.assessment_questions(lab_id,position,objective) values('hardware',15,'Connect Drive power');
insert into public.assessment_questions(lab_id,position,objective) values('hardware',16,'Connect 24-pin ATX');
insert into public.assessment_questions(lab_id,position,objective) values('hardware',17,'Connect 8-pin CPU');
insert into public.assessment_questions(lab_id,position,objective) values('hardware',18,'Connect 8-pin GPU');
insert into public.assessment_questions(lab_id,position,objective) values('hardware',19,'Connect Front panel leads');
insert into public.assessment_questions(lab_id,position,objective) values('hardware',20,'Install 120 mm fan');
insert into public.assessment_questions(lab_id,position,objective) values('hardware',21,'Final inspection');
insert into public.assessment_questions(lab_id,position,objective) values('hardware',22,'Close and secure the case');
insert into public.assessment_questions(lab_id,position,objective) values('hardware',23,'Connect AC and power on');
insert into public.assessment_questions(lab_id,position,objective) values('hardware',24,'Check POST and BIOS');
insert into public.learning_paths(id,title) values('teardown','PC Disassembly');
insert into public.learning_modules(id,path_id,title) values('teardown','teardown','Disassemble and inspect a PC');
insert into public.laboratories(id,module_id,title,level) values('teardown','teardown','PC Disassembly','Intermediate');
insert into public.lessons(id,module_id,lab_id,objective,instructions) values('teardown','teardown','teardown','Disassemble and inspect a PC','Isolate power, remove the hardware and audit every item in the parts tray.');
insert into public.assessments(lab_id,minutes,certificate_title) values('teardown',30,'PC Service Technician');
insert into public.assessment_questions(lab_id,position,objective) values('teardown',1,'Shut down PC01');
insert into public.assessment_questions(lab_id,position,objective) values('teardown',2,'Unplug the mains lead');
insert into public.assessment_questions(lab_id,position,objective) values('teardown',3,'Remove the side panel');
insert into public.assessment_questions(lab_id,position,objective) values('teardown',4,'Disconnect 8-pin CPU');
insert into public.assessment_questions(lab_id,position,objective) values('teardown',5,'Disconnect 24-pin ATX');
insert into public.assessment_questions(lab_id,position,objective) values('teardown',6,'Disconnect 8-pin GPU');
insert into public.assessment_questions(lab_id,position,objective) values('teardown',7,'Disconnect Drive power');
insert into public.assessment_questions(lab_id,position,objective) values('teardown',8,'Disconnect SATA data pair');
insert into public.assessment_questions(lab_id,position,objective) values('teardown',9,'Remove 120 mm fan');
insert into public.assessment_questions(lab_id,position,objective) values('teardown',10,'Remove Graphics card');
insert into public.assessment_questions(lab_id,position,objective) values('teardown',11,'Remove 3.5″ hard disk');
insert into public.assessment_questions(lab_id,position,objective) values('teardown',12,'Remove 2.5″ SATA SSD');
insert into public.assessment_questions(lab_id,position,objective) values('teardown',13,'Remove NVMe SSD');
insert into public.assessment_questions(lab_id,position,objective) values('teardown',14,'Remove 8 GB DDR5 · 2');
insert into public.assessment_questions(lab_id,position,objective) values('teardown',15,'Remove 8 GB DDR5 · 1');
insert into public.assessment_questions(lab_id,position,objective) values('teardown',16,'Remove CPU cooler');
insert into public.assessment_questions(lab_id,position,objective) values('teardown',17,'Clean off Thermal compound');
insert into public.assessment_questions(lab_id,position,objective) values('teardown',18,'Remove LGA processor');
insert into public.assessment_questions(lab_id,position,objective) values('teardown',19,'Disconnect Front panel leads');
insert into public.assessment_questions(lab_id,position,objective) values('teardown',20,'Remove Motherboard');
insert into public.assessment_questions(lab_id,position,objective) values('teardown',21,'Remove 650 W PSU');
insert into public.assessment_questions(lab_id,position,objective) values('teardown',22,'Remove Brass standoffs');
insert into public.assessment_questions(lab_id,position,objective) values('teardown',23,'Inspect recovered components');
insert into public.learning_paths(id,title) values('installation','Network Installation');
insert into public.learning_modules(id,path_id,title) values('installation','installation','Wire a small office');
insert into public.laboratories(id,module_id,title,level) values('installation','installation','Network Installation','Intermediate');
insert into public.lessons(id,module_id,lab_id,objective,instructions) values('installation','installation','installation','Wire a small office','Follow the port schedule, configure IPv4 and VLANs, then test the live network.');
insert into public.assessments(lab_id,minutes,certificate_title) values('installation',30,'Network Installation Technician');
insert into public.assessment_questions(lab_id,position,objective) values('installation',1,'Position Access switch');
insert into public.assessment_questions(lab_id,position,objective) values('installation',2,'Position Router');
insert into public.assessment_questions(lab_id,position,objective) values('installation',3,'Position File server');
insert into public.assessment_questions(lab_id,position,objective) values('installation',4,'Position Patch panel');
insert into public.assessment_questions(lab_id,position,objective) values('installation',5,'Position Wall outlet');
insert into public.assessment_questions(lab_id,position,objective) values('installation',6,'Position Desktop PC');
insert into public.assessment_questions(lab_id,position,objective) values('installation',7,'Position Laptop');
insert into public.assessment_questions(lab_id,position,objective) values('installation',8,'SW01 / Gi0/1 → PP / 1');
insert into public.assessment_questions(lab_id,position,objective) values('installation',9,'PP / 2 → WA / 1');
insert into public.assessment_questions(lab_id,position,objective) values('installation',10,'WA / 2 → PC01 / 1');
insert into public.assessment_questions(lab_id,position,objective) values('installation',11,'SW01 / Gi0/2 → LT01 / 1');
insert into public.assessment_questions(lab_id,position,objective) values('installation',12,'SW01 / Gi0/3 → DC01 / 1');
insert into public.assessment_questions(lab_id,position,objective) values('installation',13,'SW01 / Gi0/4 → R01 / 1');
insert into public.assessment_questions(lab_id,position,objective) values('installation',14,'Configure PC01 IPv4');
insert into public.assessment_questions(lab_id,position,objective) values('installation',15,'Join VLAN 1');
insert into public.assessment_questions(lab_id,position,objective) values('installation',16,'Test all four paths');
insert into public.learning_paths(id,title) values('cable','LAN Crimping');
insert into public.learning_modules(id,path_id,title) values('cable','cable','Terminate an Ethernet cable');
insert into public.laboratories(id,module_id,title,level) values('cable','cable','LAN Crimping','Beginner');
insert into public.lessons(id,module_id,lab_id,objective,instructions) values('cable','cable','cable','Terminate an Ethernet cable','Make a 2 m patch lead in 3D, then verify both pinouts and continuity.');
insert into public.assessments(lab_id,minutes,certificate_title) values('cable',15,'LAN Cabling Technician');
insert into public.assessment_questions(lab_id,position,objective) values('cable',1,'Choose the cable');
insert into public.assessment_questions(lab_id,position,objective) values('cable',2,'Measure and cut 2 m');
insert into public.assessment_questions(lab_id,position,objective) values('cable',3,'Strip and untwist end A');
insert into public.assessment_questions(lab_id,position,objective) values('cable',4,'Align and trim end A');
insert into public.assessment_questions(lab_id,position,objective) values('cable',5,'Terminate end A');
insert into public.assessment_questions(lab_id,position,objective) values('cable',6,'Strip and untwist end B');
insert into public.assessment_questions(lab_id,position,objective) values('cable',7,'Align and trim end B');
insert into public.assessment_questions(lab_id,position,objective) values('cable',8,'Terminate end B');
insert into public.assessment_questions(lab_id,position,objective) values('cable',9,'Verify continuity and pin order');
insert into public.learning_paths(id,title) values('os','Operating Systems');
insert into public.learning_modules(id,path_id,title) values('os','os','Install an operating system');
insert into public.laboratories(id,module_id,title,level) values('os','os','Operating Systems','Intermediate');
insert into public.lessons(id,module_id,lab_id,objective,instructions) values('os','os','os','Install an operating system','Boot from USB, prepare a disk, create a user and service the desktop.');
insert into public.assessments(lab_id,minutes,certificate_title) values('os',20,'Operating System Support');
insert into public.assessment_questions(lab_id,position,objective) values('os',1,'Prepare bootable media');
insert into public.assessment_questions(lab_id,position,objective) values('os',2,'Boot the installer');
insert into public.assessment_questions(lab_id,position,objective) values('os',3,'Partition and format the disk');
insert into public.assessment_questions(lab_id,position,objective) values('os',4,'Create a local account');
insert into public.assessment_questions(lab_id,position,objective) values('os',5,'Install the Ethernet driver');
insert into public.assessment_questions(lab_id,position,objective) values('os',6,'Bring the OS up to date');
insert into public.learning_paths(id,title) values('security','Cybersecurity');
insert into public.learning_modules(id,path_id,title) values('security','security','Respond to a security incident');
insert into public.laboratories(id,module_id,title,level) values('security','security','Cybersecurity','Intermediate');
insert into public.lessons(id,module_id,lab_id,objective,instructions) values('security','security','security','Respond to a security incident','Review a suspicious email, contain the threat and harden account access.');
insert into public.assessments(lab_id,minutes,certificate_title) values('security',20,'IT Security Fundamentals');
insert into public.assessment_questions(lab_id,position,objective) values('security',1,'Inspect the alert and report phishing');
insert into public.assessment_questions(lab_id,position,objective) values('security',2,'Isolate PC01 and quarantine the file');
insert into public.assessment_questions(lab_id,position,objective) values('security',3,'Restore connectivity with firewall enabled');
insert into public.assessment_questions(lab_id,position,objective) values('security',4,'Enforce least privilege and account protections');
insert into public.assessment_questions(lab_id,position,objective) values('security',5,'Back up and restore system settings');
insert into public.learning_paths(id,title) values('desk','Help Desk');
insert into public.learning_modules(id,path_id,title) values('desk','desk','Restore service for a customer');
insert into public.laboratories(id,module_id,title,level) values('desk','desk','Help Desk','Intermediate');
insert into public.lessons(id,module_id,lab_id,objective,instructions) values('desk','desk','desk','Restore service for a customer','Diagnose, document and verify a support incident with the requester.');
insert into public.assessments(lab_id,minutes,certificate_title) values('desk',20,'Help Desk Support Specialist');
insert into public.assessment_questions(lab_id,position,objective) values('desk',1,'Claim and prioritize the incident');
insert into public.assessment_questions(lab_id,position,objective) values('desk',2,'Ask about symptoms');
insert into public.assessment_questions(lab_id,position,objective) values('desk',3,'Investigate with the relevant tools');
insert into public.assessment_questions(lab_id,position,objective) values('desk',4,'Identify the root cause');
insert into public.assessment_questions(lab_id,position,objective) values('desk',5,'Repair and test service');
insert into public.assessment_questions(lab_id,position,objective) values('desk',6,'Obtain customer confirmation');
insert into public.assessment_questions(lab_id,position,objective) values('desk',7,'Document and close the ticket');
insert into public.hardware_categories(id,title) values('Chassis','Chassis');
insert into public.hardware_categories(id,title) values('Cabling','Cabling');
insert into public.hardware_categories(id,title) values('Components','Components');
insert into public.hardware_components(id,category,label,specification) values('case','Chassis','Mid-tower chassis','Steel · ATX');
insert into public.hardware_components(id,category,label,specification) values('panel','Chassis','Side panel','Chassis rails');
insert into public.hardware_components(id,category,label,specification) values('studs','Chassis','Brass standoffs','Tray mounting holes');
insert into public.hardware_components(id,category,label,specification) values('board','Components','Motherboard','ATX tray');
insert into public.hardware_components(id,category,label,specification) values('cpu','Components','LGA processor','LGA 1700 socket');
insert into public.hardware_components(id,category,label,specification) values('paste','Components','Thermal compound','CPU heat spreader');
insert into public.hardware_components(id,category,label,specification) values('cooler','Components','CPU cooler','CPU retention bracket');
insert into public.hardware_components(id,category,label,specification) values('ram1','Components','8 GB DDR5 · 1','DIMM A2');
insert into public.hardware_components(id,category,label,specification) values('ram2','Components','8 GB DDR5 · 2','DIMM B2');
insert into public.hardware_components(id,category,label,specification) values('nvme','Components','NVMe SSD','M.2 · 2280');
insert into public.hardware_components(id,category,label,specification) values('psu','Components','650 W PSU','Lower PSU bay');
insert into public.hardware_components(id,category,label,specification) values('gpu','Components','Graphics card','PCIe x16');
insert into public.hardware_components(id,category,label,specification) values('ssd','Components','2.5″ SATA SSD','SSD sled');
insert into public.hardware_components(id,category,label,specification) values('hdd','Components','3.5″ hard disk','HDD cage');
insert into public.hardware_components(id,category,label,specification) values('sata','Cabling','SATA data pair','SATA 0 / 1');
insert into public.hardware_components(id,category,label,specification) values('drive','Cabling','Drive power','SATA power chain');
insert into public.hardware_components(id,category,label,specification) values('atx','Cabling','24-pin ATX','ATX_PWR');
insert into public.hardware_components(id,category,label,specification) values('eps','Cabling','8-pin CPU','EPS12V');
insert into public.hardware_components(id,category,label,specification) values('pcie','Cabling','8-pin GPU','PCIe AUX');
insert into public.hardware_components(id,category,label,specification) values('front','Cabling','Front panel leads','F_PANEL');
insert into public.hardware_components(id,category,label,specification) values('fan','Components','120 mm fan','SYS_FAN');
insert into public.hardware_components(id,category,label,specification) values('wrongCPU','Components','AM5 processor','Socket AM5');
insert into public.hardware_components(id,category,label,specification) values('ddr4','Components','8 GB DDR4','DDR4 DIMM');
insert into public.ticket_categories(id,category,title,priority) values('dns','Networking','Company website won’t load','High');
insert into public.ticket_categories(id,category,title,priority) values('login','Active Directory','Locked out of the domain','High');
insert into public.ticket_categories(id,category,title,priority) values('printer','Printer','Printer stuck in queue','Medium');
insert into public.ticket_categories(id,category,title,priority) values('dhcp','DHCP','No address after restart','High');
insert into public.ticket_categories(id,category,title,priority) values('cable','Hardware','PC offline after desk move','Medium');
insert into public.ticket_categories(id,category,title,priority) values('software','Software','Missing PDF reader','Low');
insert into public.ticket_categories(id,category,title,priority) values('windows','Windows','Windows updates paused','Medium');
insert into public.ticket_categories(id,category,title,priority) values('gateway','Internet','External sites unavailable','High');
insert into public.ticket_categories(id,category,title,priority) values('account','Account','Unable to access shared folder','Medium');
insert into public.ticket_categories(id,category,title,priority) values('threat','Security','Suspicious invoice attachment','Critical');
alter table public.tickets add foreign key(scenario) references public.ticket_categories,
 add column status text generated always as (case when details@>'{"closed":true}' then 'Closed' when details@>'{"escalated":true}' then 'Escalated' when details@>'{"claimed":true}' then 'In progress' else 'Open' end) stored,
 add column priority text, add column created_at timestamptz not null default now();
create index ticket_queue on public.tickets(user_id,status,updated_at desc);
create index ticket_scenario on public.tickets(scenario);
alter table public.user_achievements add foreign key(award) references public.achievements;
alter table public.lab_results add foreign key(lab) references public.laboratories;
alter table public.lab_completions add foreign key(lab) references public.laboratories;
create index results_by_lab on public.lab_results(lab,user_id,recorded_at desc);
create table public.learning_progress(
 user_id uuid references public.profiles on delete cascade, path_id text references public.learning_paths,
 percent smallint not null check(percent between 0 and 100),updated_at timestamptz not null default now(),primary key(user_id,path_id));
create table public.lesson_completions(
 user_id uuid references public.profiles on delete cascade,lesson_id text references public.lessons,
 completed_at timestamptz not null default now(),primary key(user_id,lesson_id));
create table public.laboratory_sessions(
 user_id uuid references public.profiles on delete cascade,session_id text check(length(session_id) between 1 and 160),
 lab_id text not null references public.laboratories,mode text not null check(mode in ('Guided','Practice','Assessment')),
 started_at timestamptz not null,submitted boolean not null default false,updated_at timestamptz not null default now(),
 primary key(user_id,session_id));
create index session_lab on public.laboratory_sessions(lab_id,mode);
create index recent_sessions on public.laboratory_sessions(user_id,updated_at desc);
create table public.laboratory_progress(
 user_id uuid,session_id text,percent smallint not null check(percent between 0 and 100),updated_at timestamptz not null default now(),
 primary key(user_id,session_id),foreign key(user_id,session_id) references public.laboratory_sessions on delete cascade);
create table public.laboratory_configurations(
 user_id uuid,session_id text,configuration jsonb not null check(jsonb_typeof(configuration)='object'),updated_at timestamptz not null default now(),
 primary key(user_id,session_id),foreign key(user_id,session_id) references public.laboratory_sessions on delete cascade);
create table public.assessment_attempts(
 user_id uuid,attempt_id uuid,session_id text not null,lab_id text not null references public.assessments,created_at timestamptz not null default now(),
 primary key(user_id,attempt_id),unique(user_id,session_id),foreign key(user_id,session_id) references public.laboratory_sessions on delete cascade,
 foreign key(user_id,attempt_id) references public.lab_results on delete cascade);
create table public.assessment_answers(
 user_id uuid,attempt_id uuid,lab_id text not null,position int,done boolean not null,created_at timestamptz not null default now(),
 primary key(user_id,attempt_id,position),foreign key(user_id,attempt_id) references public.assessment_attempts on delete cascade,
 foreign key(lab_id,position) references public.assessment_questions);
create index answer_question on public.assessment_answers(lab_id,position);
create table public.assessment_results(
 user_id uuid,attempt_id uuid,passed boolean not null,score smallint not null check(score between 0 and 100),created_at timestamptz not null default now(),
 primary key(user_id,attempt_id),foreign key(user_id,attempt_id) references public.assessment_attempts on delete cascade);
create table public.activity_logs(
 user_id uuid references public.profiles on delete cascade,event_key text,description text not null,created_at timestamptz not null,
 primary key(user_id,event_key));
create index activity_recent on public.activity_logs(user_id,created_at desc);
create table public.user_sessions(
 user_id uuid references public.profiles on delete cascade,id uuid,created_at timestamptz not null default now(),last_seen timestamptz not null default now(),primary key(user_id,id));
create table public.ticket_attachments(
 user_id uuid,session_id text,path text,filename text not null check(length(filename) between 1 and 200),
 created_at timestamptz not null default now(),primary key(user_id,session_id,path),foreign key(user_id,session_id) references public.tickets on delete cascade,
 check(split_part(path,'/',1)=user_id::text and split_part(path,'/',2)=session_id and split_part(path,'/',3)<>''));
-- Session-local identities support both physical equipment and software objects.
-- Composite foreign keys prevent cross-tenant and cross-workstation reassignment.
do $$
declare rel text; parent text;
begin
 foreach rel in array array['simulation_events','laboratory_events','virtual_computers','computer_components','assembly_sessions','assembly_actions',
 'network_devices','network_interfaces','network_topologies','network_connections','ip_configurations','vlans','network_simulation_sessions',
 'virtual_servers','domains','active_directory_users','active_directory_groups','organizational_units','group_policies','domain_join_records','server_services',
 'ticket_comments','ticket_assignments','ticket_work_logs'] loop
  parent:=case when rel like 'ticket_%' then 'tickets' else 'laboratory_sessions' end;
  execute format('create table public.%I (
    user_id uuid,session_id text,entity_key text check(length(entity_key) between 1 and 256),
    details jsonb not null, updated_at timestamptz not null default now(), current_state boolean not null default true,
    primary key(user_id,session_id,entity_key),foreign key(user_id,session_id) references public.%I on delete cascade)',rel,parent);
 end loop;
end $$;
alter table public.computer_components add column component_id text generated always as (details->>'component') stored references public.hardware_components;
create index installed_component on public.computer_components(component_id);
alter table public.network_interfaces add column device_id text generated always as (details->>'device') stored,
 add foreign key(user_id,session_id,device_id) references public.network_devices deferrable initially deferred;
create index interface_device on public.network_interfaces(user_id,session_id,device_id);
alter table public.ip_configurations add foreign key(user_id,session_id,entity_key) references public.network_interfaces deferrable initially deferred;
alter table public.server_services add column server_id text generated always as (details->>'server') stored,
 add foreign key(user_id,session_id,server_id) references public.virtual_servers deferrable initially deferred;
create index service_server on public.server_services(user_id,session_id,server_id);
-- Default deny for every projection. Only the trusted checkpoint transaction writes it.
do $$
declare rel text;
begin
 foreach rel in array array['learning_paths','learning_modules','lessons','laboratories','assessments','assessment_questions','hardware_categories','hardware_components','ticket_categories','achievements'] loop
  execute format('alter table public.%I enable row level security',rel);
  execute format('revoke all on table public.%I from public,anon,authenticated',rel);
  execute format('grant select on public.%I to anon,authenticated',rel);
  execute format('create policy published_content on public.%I for select to anon,authenticated using (%s)',rel,
    case when rel='learning_paths' then 'published' when rel='learning_modules' then 'exists(select from public.learning_paths where id=path_id)'
    when rel in ('laboratories','lessons') then 'module_id is null or exists(select from public.learning_modules where id=module_id)'
    when rel in ('assessments','assessment_questions') then 'exists(select from public.laboratories where id=lab_id)' else 'true' end);
 end loop;
 foreach rel in array array['user_roles','user_preferences','learning_progress','lesson_completions','laboratory_sessions','laboratory_configurations','laboratory_progress',
 'simulation_events','laboratory_events','virtual_computers','computer_components','assembly_sessions','assembly_actions',
 'network_devices','network_interfaces','network_topologies','network_connections','ip_configurations','vlans','network_simulation_sessions',
 'virtual_servers','domains','active_directory_users','active_directory_groups','organizational_units','group_policies','domain_join_records','server_services',
 'ticket_comments','ticket_assignments','ticket_work_logs','ticket_attachments','assessment_attempts','assessment_answers','assessment_results','activity_logs','user_sessions'] loop
  execute format('alter table public.%I enable row level security',rel);
  execute format('revoke all on table public.%I from public,anon,authenticated',rel);
  execute format('grant select on public.%I to authenticated',rel);
  execute format('create policy own_record on public.%I for select to authenticated using(user_id=(select auth.uid()) and (select lab_private.active()))',rel);
 end loop;
end $$;
revoke all on function lab_private.profile_init() from public,anon,authenticated;
commit;
