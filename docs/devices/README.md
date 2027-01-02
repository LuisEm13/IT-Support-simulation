# LabDesk device labs

Start with **Continue as guest → LabDesk → Network Installation → Guided**. Use a fresh attempt for the walkthrough. A submitted result is a snapshot. Restarting replaces the current attempt.

![Completed installation in the training room](13-result.jpg)

## Wire and start a small office

**1. Mount the equipment.** Drag PC01, LT01, DC01, SW01, R01, PP and WA from the shelf to the labeled positions. Use the top camera and zoom for small connectors. Drag a patch plug from the rack onto one socket, press down and release. Take the free end to the second socket. Pull a seated plug outwards to disconnect it. PP and WA are passive pass-throughs.

| First socket | Other socket | Destination |
| --- | --- | --- |
| SW01 port 1 | PP port 1 | Workstation patch path |
| PP port 2 | WA port 1 | Wall run |
| WA port 2 | PC01 port 1 | PC01 |
| SW01 port 2 | LT01 port 1 | Laptop |
| SW01 port 3 | DC01 port 1 | Server |
| SW01 port 4 | R01 port 1 | Gateway |

**2. Supply power and video.** Take leads from the lower left of the bench. Press each plug into a matching socket. SW01 initializes when AC is connected. Connect AC and press PWR on R01 and DC01. Open LT01 with LID and press PWR. Its battery starts charged. On PC01, attach AC separately to the monitor on the left and the chassis on the right. Connect HDMI. Set PSU to I, press LCD and select HDMI with IN if needed. Press PWR on the case.

**3. Open a display.** Click the PC01 screen. F2 or Delete during POST opens firmware setup and F12 opens the one-time boot menu. On-screen buttons are available if your browser reserves the keys. Keep NVMe SSD first for this machine. If the boot fails, restart and correct the selection. Click the lock screen and enter the displayed fictional PIN `2468`. Use **Back to Bench** to move between screens. A dark monitor can mean no AC, the monitor is off, the input is wrong or the video cable is missing. Check the PC power state separately.

**4. Set the address in Windows.** Open **Start → Settings → Network & Internet → Ethernet → Edit**. Select Manual, enable IPv4, enter the values below and save.

| PC01 setting | Value |
| --- | --- |
| IPv4 address | `192.168.50.100` |
| Prefix or subnet mask | `24` or `255.255.255.0` |
| Gateway | `192.168.50.1` |
| Preferred DNS | `192.168.50.10` |

Other routes reach the same adapter. Open **Control Panel → Network and Internet → Network and Sharing Center → Change adapter settings**, or open **Run** and enter `ncpa.cpl`. Use **Ethernet → Properties → Internet Protocol Version 4 → Properties** and choose a static address. Alternatively open the simulated PowerShell, run as administrator, confirm the training prompt and enter these lines.

```text
New-NetIPAddress -InterfaceAlias Ethernet -IPAddress 192.168.50.100 -PrefixLength 24 -DefaultGateway 192.168.50.1
Set-DnsClientServerAddress -InterfaceAlias Ethernet -ServerAddresses 192.168.50.10
```

**5. Repair the access port.** A connected interface can still be isolated by the switch. Try a gateway ping from PC01. Return to the bench, attach the COM lead to SW01 and click the seated connector. Sign in with the displayed console PIN `9600`. Inspect the port assignment, move Gi0/1 from staging to the office VLAN and save the running configuration.

```text
show vlan brief
enable
configure terminal
interface gi0/1
switchport mode access
switchport access vlan 1
end
copy running-config startup-config
show vlan brief
```

**6. Verify from PC01 and write the handover.** Return to the workstation. Run each line in its simulated Command Prompt. The four peers are SW01, R01, DC01 and LT01. Use current peer addresses if you changed the network. The laptop starts at .102, while .101 belongs to PC02 in the shared office.

```text
ipconfig /all
ping 192.168.50.2
ping 192.168.50.1
ping 192.168.50.10
ping 192.168.50.102
nslookup portal.example.com
cd Documents
echo 192.168.50.100/24 192.168.50.1 192.168.50.10 VLAN 1 > install.txt
```

Equivalent PowerShell diagnostics include `Get-NetIPConfiguration`, `Test-Connection` and `Resolve-DnsName`. You can also save the addresses and VLAN in a text file through Explorer. Changing a link, address, switch port or a relevant service clears diagnostic evidence. Repeat the checks on the repaired network. The final objective verifies the running configuration, live replies, DNS resolution, and a saved text file containing the addresses and VLAN. Finish from the lab guide.

## Screens from the local browser run

| Step | Evidence |
| --- | --- |
| Physical controls | [Unpowered devices](01-off.jpg) · [Case power switch](02-power.jpg) |
| Startup | [UEFI](03-bios.jpg) · [Loading](04-boot.jpg) · [Sign-in](05-login.jpg) |
| Windows | [Desktop](06-desktop.jpg) · [Network settings](07-settings.jpg) · [IPv4 editor](08-ipv4.jpg) |
| Diagnostics | [Command Prompt](09-command.jpg) · [SW01 management](10-switch.jpg) · [Verified paths](11-verified.jpg) |
| Completion | [Saved documentation](12-complete.jpg) · [16 of 16 verified](13-result.jpg) |
| Virtual office | [Router administration](router-admin.png) · [Printer controls](printer.png) · [Print management](printer-admin.png) |

## Coverage by activity

| Catalog activity | Procedure and state checked | Automated coverage |
| --- | --- | --- |
| Network Installation | Mount, patch, power, sign in, configure, verify and document a four-peer network. | devices, office, physical, 3D browser |
| Hardware Assembly | Install and secure parts, connect power, operate the switch, inspect POST and save SSD boot priority in UEFI. | bench, physical, 3D browser |
| PC Disassembly | Request shutdown through the desktop or chassis, isolate AC, release fasteners and clips, recover and inspect the components. | bench, physical, 3D browser |
| LAN Crimping | Prepare the jacket, arrange both ends, terminate and test continuity. The tested lead can be used on the network bench. | bench, physical, 3D browser |
| Operating Systems | Prepare and insert media, start PC01, press F12, boot the USB, partition and format storage, finish setup, sign in and service the device. | devices, office, UI browser |
| Networking | Compare IP and name resolution, repair DNS on PC01, verify access and check service availability. | labs, workstation, UI browser |
| Server Room | Inspect the rack, reconnect the missing lead, find the PC02 port on SW01, correct its access VLAN and test traffic. | devices, office, office browser |
| Windows Server | Boot a new server from attached media. Configure static addressing, roles, DHCP, DNS, shares and backup. Verify service state and client leases. | labs, office, workstation, UI and office browsers |
| Active Directory | Provision the domain, add directory objects, join clients, apply policy and exercise share access. | labs, workstation, UI browser |
| Cybersecurity | Inspect the simulated incident, scan, contain, remediate and check the effect on files and security controls. | labs, office, office browser |
| Help Desk | Claim and diagnose an incident, use the affected device, repair and verify with the requester. Printer and PDF incidents use the shared peripheral and setup flows. | Help Desk, devices, UI and office browsers |

**Virtual office.** On a reachable computer, use the internal browser at `http://192.168.50.1` and the fictional management account `admin` with PIN `9600`. Inspect or change R01 wireless, fallback DHCP and DNS settings. Save to startup configuration before restarting. Test remote access through the SSH application. In the printer view press PR01's LCD, inspect consumables, check AC and LAN, open the tray and load paper. Use Windows **Printers** to send a test page after checking the print spooler. At `http://192.168.50.30`, sign in to PR01 with the training management account to pause or resume printing, or restart the printer. A reboot ends the management session. For PDF Reader, use **Settings → Apps → Open PDF Reader Setup**, choose the scope, review, install and finish. Open the sample PDF for functional verification.

## Acceptance checks

| Requested checks | How they are exercised |
| --- | --- |
| 1–4 | The network browser run checks the unpowered state, no signal before PWR, POST after a physical press, disconnected HDMI while PC01 stays on and separate laptop and desktop displays. Engine tests reject commands while powered off. |
| 5–7 | Save IPv4 in Settings and read back the changed adapter through Command Prompt. Engine tests reject invalid addresses, masks, duplicate IPs, wrong gateways and workstation VLAN overrides. The office browser exercises Run and Control Panel. |
| 8–11 | Disconnect PP port 2 and check media status. Reconnect and confirm link. Observe a timeout on the wrong access VLAN and successful replies after changing SW01. Engine tests also remove switch power and break DNS independently. |
| 12–13 | Switch to LT01 and check hostname and command history. Return to PC01, reload the page and recover its console and previous output. Restoration tests cover prior attempts, saved startup configuration and immutable submissions. |
| 14–16 | Opening the IPv4 editor leaves the item pending. Assessment rejects incomplete gestures and external configuration or test actions. Unknown commands and unavailable operations return errors. |
| 17–18 | Exercise the activities above. Complete the guided installation through browser input, check all 16 objectives and capture the submitted report. |

## Local verification record

The automated network run completed the guided scenario with **16 of 16 objectives, zero mistakes and 100%**. These results are from the local Windows workspace. Browser coverage uses Microsoft Edge and Playwright.

| Suite | Result | Evidence checked |
| --- | --- | --- |
| `npm test` | 88 passed, zero skipped | Device transitions, failures and recovery, ten incident types, prior saves, local database policies and scores |
| `test:3d` | Passed | Four guided workbenches, rejected assessment gesture, tablet layout and WebGL failure recovery screen |
| `test:workbench` | Passed | Camera, graphics, selection, workspace sizing, context release, resume and retry after missing model |
| `test:ui` | Passed | Windows, OS installation, server provisioning, domain clients, DNS, incident closure and result export |
| `test:office` | Passed | Rack outages, service state, session restoration, switch and router access, printer hardware and web controls, setup wizard, screen lock and containment |
| `test:pages` | Passed locally | Generated subpath build, workstation, dashboard and 25 requested model files |
| `test:login` | Passed with simulated responses | Login, registration, restoration, sign-out, recovery and incident conversation fallback |

The engine checks diagnosis in every ticket type. Browser coverage includes a complete DNS incident and separate printer and installer procedures. A successful UI run does not verify real cloud sign-in or persistence.

## Reproduce locally

Run in the repository with dependencies installed. The browser suites use the current build. Run the graphics suites one at a time for consistent timing.

```sh
npm test
npm run build
npm run test:ui
npm run test:office
npm run test:3d
npm run test:workbench
npm run build:pages
npm run test:pages
npm run test:login
```

The normal 3D suite updates the numbered captures in this directory. The office suite writes printer and router captures to `.playwright`. The unit suite uses an isolated local database for schema tests. The login browser suite intercepts Supabase responses. These checks do not deploy the site or exercise live cloud account persistence.

## State, extension points and limits

- The lab engine in `src/engine/world.js` validates actions. `devices.js` manages power, display, boot and verification. Use `wiring.js` and `ios.js` for physical paths and port state, `network.js` for packet reachability and `peripherals.js` for printer and setup transitions. Add a new control to the relevant device and route its action through the engine. Validate the resulting state in grading and test both failure and recovery.
- `src/physical` owns the scene, hit targets, camera and preview textures. `src/windows/Device.jsx` renders the selected screen. The 3D previews summarize current device state. Camera and pointer motion stay local. See the [3D inventory and performance notes](../3d/README.md) for the original workbenches.
- Each device holds its windows, account, files, command output and settings. Guided and Practice have separate shared offices. Wiring and configured services can affect other open activities in the same office. Assessment and submitted results are isolated. The guide provides cues and camera help. The engine awards progress. In Help Desk, opening a window alone leaves investigation pending. Inspect the relevant adapter, service, printer, account, or event. For the suspicious attachment, select event 1116 under Security. For the update incident, use Refresh services or `Get-Service wuauserv`. Checkpoints retain a bounded set of supported diagnostic transcripts and omit arbitrary terminal input. Always use fictional data in lab files.
- This is a scenario simulator. Local commands, SSH, HTTP sites, network packets and firmware actions run inside the training model. Corporate web services have sample pages. PR01 has local physical controls and a management page through the simulated print server. The access point is part of R01. Wi-Fi and Ethernet share the laptop's logical IP configuration. Feedback about temperatures and battery capacity uses training values.
- The modeled procedures cover the catalog. Windows utilities expose scenario-specific functionality. Full registry editing, VPN provisioning, unrestricted shell scripting and complete enterprise applications are outside this build. OS setup uses a simulated USB insertion control. Some incidents start with running equipment or an attached local console. The assembly station uses its own bench monitor. Physical equipment needs WebGL 2.
