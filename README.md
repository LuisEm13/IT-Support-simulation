# LabDesk

LabDesk is an independent browser simulator for IT support training. Guided and Practice each have a virtual office where devices, accounts, files and network settings carry across activities. Windows installations, commands and network traffic run entirely in the simulation. Use fictional training data, including any passwords you enter.

## Start locally

Run `npm ci` in the project directory if dependencies are missing.

**Save to Itlabproject.** Run `npm run preview:cloud` and open [LabDesk on port 5174](http://127.0.0.1:5174/). Sign in or choose **Create account**. Wait for **Synced with Supabase** before closing the browser. See the [database setup guide and verification report](docs/supabase-audit.md) for configuration and test results.

**Work offline.** Run `npm run dev:local` and open [LabDesk on port 5173](http://127.0.0.1:5173/). If the offline server is already running, the command prints its address. Keep the original server terminal open.

Local mode saves progress in this browser on this address and disables Supabase. Clearing site data removes local attempts. **Restart lab** replaces the attempt and stages the initial task again. Changes already made in the shared office can still affect other labs.

## Help Desk conversations

Open **Help Desk → HD-1042 → Start lab → Claim ticket**. Claiming accepts the reported priority. Try “What is the error?” followed by “Did you check your internet?” or “May internet po ba at nakapag-restart na kayo?” Use **Rule-based** to keep replies local. Signed-in sessions can use **Automatic hybrid** or **AI mode** once the server is configured. Only use fictional information. See the [upgrade report, deployment steps and verification checklist](docs/helpdesk-upgrade.md).

## GitHub Pages

[Open LabDesk on GitHub Pages](https://luisem13.github.io/IT-Support-simulation/). The repository serves the root of the `gh-pages` branch. Keep source code on `main`. Run `npm run build:pages` and `npm run test:pages` to check the production build under the repository path. Use the same verified public Supabase settings as the local cloud preview.

Run `npm run test:login` after the Pages build to test login, registration, password recovery and sign-out with simulated Supabase responses. Run `npm run deploy` to rebuild and publish only `dist-pages`. After GitHub finishes publishing, run `npm run test:pages -- --live` to check the public site with a fresh guest session. For confirmation and password recovery emails, include `https://luisem13.github.io/IT-Support-simulation/` with its trailing slash in the Supabase Auth redirect allowlist.

## Work in the shared office

Choose **Exit lab** and open **Virtual Lab** in the sidebar. Select Guided or Practice to inspect that office. A new work order introduces its own starting fault. Repairs, configuration changes and service outages propagate to applicable open activities in the same mode. Assessments run independently and submitted results retain their original evidence. A tested cable is available across both training modes.

- In **Rack view**, drag a blue patch plug down to unplug it. Check `ipconfig` on the affected PC for a disconnected adapter. Drag the plug back up and try `ping 192.168.50.1`. Inspect the UPS and storage before troubleshooting multiple simultaneous failures. The rack uses an interactive front view.
- In **Topology**, drag between two device sockets to connect a cable. Repeat the gesture to disconnect it. Check switch port and VLAN settings in the CLI.
- On **DC01**, use the Server Manager wizard to install DHCP on a new server. Configure and activate the scope in DHCP, then refresh DHCP status in **Services** or run `Get-Service DHCPServer` in PowerShell. Try `ipconfig /renew` on a client with automatic addressing while the service is stopped, then start it and retry.
- A successful assembly POST updates the hardware inventory of **PC01**. Completing OS setup replaces that simulated computer's installation. Deploying a new server replaces the simulated **DC01** configuration and resets domain services. Use a separate training mode if you want to keep the other office intact.

Returning to an unfinished lab restores saved settings, the selected machine, open applications and supported console pages. Apply changes before leaving. Saved window positions are constrained to the available workspace. Unsaved form entries and sensitive command inputs can reset.

## Try the workstation

1. Choose **Continue as guest** on the login page to open the guided DNS incident on **PC01** in a fresh browser. Open **Command Prompt** and run `ipconfig /all`. Compare the DNS server with the address on **DC01**. Use **Lab guide** for the next diagnostic steps.
2. Use **LabDesk** in the upper left to choose another lab. Use **Exit lab** to return to the main workspace. An unfinished practice session resumes on reload.
3. Select **Topology**, choose **SW01** or **R01**, and click **Open CLI**. Type `?` for commands in the current mode. Use `enable` and `show running-config` to inspect the device. Use `copy running-config startup-config` to keep configuration changes through a simulated power cycle.
4. In **Active Directory**, build the server on **DC01**, then switch to **PC01** and **PC02** to join the domain and test access. Consult **Event Viewer** on the machine where you made a change.
5. In **Help Desk**, claim an incident, ask the requester about symptoms, and open **Remote workspace**. For HD-1048, check the IP address, gateway and DNS. After the repair, open `https://portal.example.com` in the simulated **Web Browser** and verify an HTTP 200 response. Return to **Incident** to confirm the repair and record the root cause and work notes.

The simulated SLA targets are 1 hour for Critical, 4 for High, 8 for Medium and 24 for Low. Initial Guided tickets use the learner profile creation time. Practice, Assessment and restarted tickets start their clocks on launch.

The desktop models a subset of Windows and server tools. Type `help` in Command Prompt or PowerShell for supported examples. Device utilization and event logs reflect lab activity. The [original desktop wallpaper](public/glacier.png) and [generation notes](docs/desktop-wallpaper.md) are included.

## 3D workshops

Open **3D Labs** on the desktop or use the **LabDesk** menu. Choose Guided for step-by-step prompts, Practice for optional hints or Assessment for a timed attempt. Saved 2D attempts are read-only. **Restart lab** replaces the attempt for the selected mode.

Hold the left mouse button on an object in the scene. Drag it to its contact and keep holding. Use the wheel, R or Shift + R to turn a part in quarter turns. The arrow shows the next movement. Release when the ring is full or the label reads **Release**. A single click selects an object for inspection. Press Esc to cancel a grab. For small targets, use the top view and zoom.

| Lab | Working at the bench |
| --- | --- |
| Hardware Assembly | Drag the blue screwdriver to a screw head. Slide left to loosen or right to tighten, then release. Move the cover to the rack below the PC. Place all six standoffs and the board. Lift the amber lever and match the CPU index. Push down to seat parts and power connectors. Close the CPU lever before applying paste. Move the lens over the completed PC, secure the cover, attach AC and press the switch by dragging down. Click the bench monitor during POST, press F2, check the detected parts, select NVMe SSD first and choose **Save and Exit**. Verify startup. |
| PC Disassembly | Shut down from the bench monitor’s Start menu or briefly press the chassis switch. After shutdown, pull the AC plug left and remove the cover. Unplug each lead by carrying its connector to the tray on the right. Undo fasteners, release the PCIe catch and pull the two clips on each DIMM away from the slot. Lift parts to the tray. Wipe the CPU with the cleaning pad and use the lens to check every recovered part. |
| LAN Crimping | Pull UTP to the 2 m stop. Use the cutter, then pull the stripper up the jacket. Separate four pairs and drag eight wires to numbered channels. Swap two by dragging one seated wire onto another. Trim the wires, push the RJ45 housing over them and squeeze the crimper. Drag the spare end to the cradle and repeat. Move the tester to the pad and insert both plugs for a continuity reading. |
| Network Installation | Drag devices from the right shelf to the bench. Take a plug from the left rack and push it into a port. Grab the free end and push it into the second port. Pull a seated plug outward to break a link. Remove the other plug to return the lead. Connect AC and HDMI, operate the device controls, then configure PC01 in Windows and the access VLAN through SW01. Follow the [device guide and verification checklist](docs/devices/README.md) to test and document the installation. A verified lead from LAN Crimping appears on the same browser profile's rack. |

Orbit with a right drag or a swipe over empty space. Use the wheel when empty-handed, pinch or use the zoom controls for magnification. Use the pan control or middle drag to pan. **Inspect view** isolates a part for viewing from all sides. Return to the bench to work with it.

| Key | Action |
| --- | --- |
| 0, 1, 2 | Reset, top view, front view |
| F, I | Focus selection, inspect selection |
| R, Shift + R | Turn a held part clockwise or counterclockwise |
| X | Toggle exploded PC view |
| +, − | Zoom in and out |
| Esc | Cancel a grab or leave inspection |

The browser simulation uses constrained motion, connector positions, fastener and retention states, and collision checks. Dimensions, cable paths and insertion forces are simplified. A screw turn uses a sideways stroke or wheel movement with the tool engaged. The patch panel and wall outlet act as passive two-port connections.

The renderer loads local GLB files as needed. Choose **Auto** or set **Low**, **Medium**, **High** or **Ultra** in Render quality. A WebGL 2 context is required for physical work. If rendering is unavailable, the lab pauses hardware actions until the view is restored. The original models in `public/models` can be rebuilt with `npm run models` on Node 24.

## Verify the local simulator

Run these commands from the project directory. Each browser suite starts a preview server for the latest build and uses Edge on Windows or Playwright Chromium on other platforms. These commands skip the database migration tests.

```sh
node --test test/labs.test.js test/workstation.test.js test/physical.test.js test/office.test.js test/devices.test.js test/bench.test.js
npm run build
npm run test:ui
npm run test:office
npm run test:workbench
npm run test:3d
```
