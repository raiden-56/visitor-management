# Replacing the paper visitor book with an entrance kiosk

GateFlow's entrance kiosk does what the visitor book did, but digitally:

| Visitor book column | Kiosk equivalent |
|---|---|
| Name, company, phone | **I'm a new visitor** form (plus a photo) |
| Whom to meet | Search for the host by name, or "I don't know who I'm meeting" (routes to a department) |
| Purpose | One tap on a purpose button |
| Time in / signature | Time recorded automatically; privacy notice accepted on screen |
| Time out | **I'm leaving** — sign out with mobile number or pass QR |

Hosts are notified instantly, admins can see *Currently inside* at any time (useful for fire evacuations), and every entry is searchable and exportable from **Reports → Check-in / out log**.

## 1. What you need

* **Hosting.** The kiosk talks to the GateFlow server, so the API and database must be deployed first (see [DEPLOYMENT.md](DEPLOYMENT.md)). Demo mode works only inside one browser tab and can't be used at a real entrance.
* **A tablet**, 10" or larger, on a floor or desk stand at the entrance, plugged into power, on reliable Wi-Fi. A front camera is needed for visitor photos and a rear or front camera for scanning passes. Any recent iPad or Android tablet works.
* Optionally, print the **QR poster** too, so visitors can use their own phones when the tablet is busy.

## 2. Configure (admin, once)

1. **Settings → Self-registration**
   * **Allow visitors to register themselves:** on.
   * **Entrance kiosk:** choose whether visitors may check in with a pass and sign out on their own (both on by default).
   * **Admission**, pick one:
     * *Default:* new walk-ins wait for host approval. Best when there's no guard watching the door.
     * *Visitor-book mode:* walk-ins are signed in immediately and the host is told they've arrived. This is like a paper book. Use it only where a guard or receptionist can see the entrance.
2. Save.

## 3. Set up the tablet

1. Open GateFlow in the tablet's browser (Chrome on Android, Safari on iPad) and **install it**: "Add to Home screen" / "Install app".
2. Sign in as an admin, go to **Reception Desk → Self-registration QR → Set up this device as entrance kiosk → Start kiosk**.
   * The tablet remembers its facility and opens straight to the sign-in screen (the installed app's **Entrance kiosk** shortcut, or `/kiosk`).
   * You are **signed out automatically**, so visitors can never reach the staff app from the tablet.
   * The screen is kept awake while the kiosk is open.
3. **Lock the tablet to the app:**
   * iPad: *Settings → Accessibility → Guided Access* → on, open GateFlow, triple-click the side button.
   * Android: *Settings → Security → App pinning / Screen pinning* → on, open GateFlow, pin it from the overview screen.
4. Set the tablet's own auto-lock to *Never* while it is plugged in.

To change the device later, triple-click to leave Guided Access (or unpin), tap **Staff sign-in** at the bottom of the kiosk, and repeat step 2.

## 4. Built-in safeguards

* The host search needs at least 2 letters and shows at most 5 names and departments. Your staff directory is never listed.
* The kiosk only ever shows a visitor's first name and last initial.
* A half-filled form is wiped after 2 minutes of inactivity. After each visitor, the screen returns to the start.
* Submissions are rate-limited. The same phone registering twice in a day gets its existing pass back.
* If the Wi-Fi drops, the kiosk says so and pauses sign-ins rather than losing them. Visitors are asked to see reception.
* Every action is in **Activity Logs** as *Visitor (self-service)*.
