# Stakeholder Engagement Hub – Prototype

A clickable prototype for Coombs Consulting. It shows how stakeholder engagement data can be collected on phones, reviewed by the SEM and shown in a live dashboard with downloadable registers. It is built for many clients and projects.

> **Prototype only.** All people, businesses and records are fictional demo data. Data is saved only in the browser you are using (localStorage). Nothing is sent to a server, and submissions from one phone do not reach another. The production version would use a secure online database.

## What you can try

| Area | What it shows |
| --- | --- |
| **Sign in** | Demo sign-in screen (stands in for Supabase auth until test accounts are set up). Click a demo account, or type its email with password `demo`. Each person lands on their own start page; **Sign out** is top right |
| **Client view** | What a client sees after signing in: a branded home page for their projects with headline figures, a "Needs your attention" list (escalated, critical/high-risk and overdue items), this week's report in their format (with earlier weeks, Excel and PDF), a grievance summary, downloads and a "Request a meeting" button. Clients see only their own projects, never community members' personal details, and nothing still waiting for review. Lizelle can preview any client from the **Client view** tab (purple bar, **Exit preview** to return) |
| **Dashboard** | KPIs, SEP compliance (% of planned engagements held), monthly activity, grievances by category, local employment trend, local procurement, open items with overdue flags, and a project comparison when "All my projects" is selected |
| **Registers** | Engagement, Grievances, Requests (CSI), Employment, Procurement, Contractor returns (headcount) and the SMME register. Search and filter them, open any record to edit it, and download Excel (one register or all), CSV or PDF/print |
| **Capture** | Phone-friendly forms with dropdowns from each project's lists, a photo for evidence, GPS location and auto reference numbers (e.g. `NOT-G-DV-016`). Works offline once loaded |
| **Stakeholder form** | Public, low-data form per project (`#/s/NOT`): register a business, report a problem (anonymous allowed), request support, check a reference |
| **Review** | Stakeholder and contractor submissions wait here for the SEM to approve, verify or reject |
| **Client reports** | Every report each client asks for, built from the same records. Pick a report at the top: **Excel table** (e.g. Anthem's weekly table); **Word reports** with the client's exact headings (e.g. CNWE's weekly SE report and monthly ED insert), where tables and per-town paragraphs fill themselves and short text boxes (auto-drafted) hold Lizelle's own words, downloadable as .docx with real Word heading styles or copied straight into Word; and **Excel workbooks** (e.g. monthly CLO trackers: one workbook per town with GRV, CSE, REQ and SE Register tabs). Reporting periods follow each client's week (e.g. Wednesday–Tuesday) and month cycles |
| **Manage reports** (Setup) | Per client/project: add reports from the **library** (Coombs standard weekly, monthly and CLO trackers, plus the CNWE formats), then rename, re-order and re-head sections, choose what fills each section, and set the day report weeks end. Each client's copy is independent, so new clients can start on the Coombs standard set |
| **Alerts** | Reminders before deadlines, overdue alerts and grievance escalation steps, shown as the WhatsApp and email messages the live system would send. Lizelle also gets a weekly summary preview |
| **Setup** | Clients and projects. Each project has its own towns, contractors, SEP categories and deadlines (grievances, requests, employment issues, contractor returns, "due soon" warning). It also has a grievance escalation ladder, a **who can submit each form** grid (CLO / site contractor / public) and a stakeholder link with QR code |
| **Switch user (demo)** | Developer shortcut to jump between accounts without signing out (hidden for client logins): Lizelle (SEM admin); two CLOs who only see their own towns; two site contractors who only see their own company's forms and records, and whose submissions go to review; two client viewers (read-only, own projects only, personal details hidden); or a stakeholder using the public form |

**Report content:** each record lands under a report section by its register and SEP code (e.g. JOB → Employment & labour, a taxi issue → Local transport). It can be moved with *Word report section*, marked *Success* or *Challenge* for the monthly highlights, and engagements with a future date count as *Planned* for the upcoming-engagement tables. New registers: **Community incidents** (actual incidents vs developments to monitor) and **Community offices** (position and outstanding action per town).

**Deadline flags:** items show an amber **Due in Xd** pill a few days before the deadline and a red **Overdue** / **Not acknowledged** pill after it. They appear on the dashboard, in the registers and on each record. Late contractor monthly returns are flagged on the dashboard and on the contractor's own home screen.

Demo data: 2 clients and 3 projects (Notsi PV, Boshof BESS, Karee Wind Farm), each with its own client report format. Use **Reset demo data** in the yellow banner at any time.

## Publish on GitHub Pages

1. Create a new repository on GitHub (e.g. `stakeholder-hub-prototype`).
2. Upload **all files and folders in this directory** to the repository root, keeping the folder structure: `index.html`, `css/`, `js/`, `icons/`, `manifest.webmanifest`, `sw.js`, `.nojekyll`, `README.md`.
   - In the browser: **Add file → Upload files**, then drag the folder contents in.
   - Or with git: `git init`, `git add .`, `git commit -m "Prototype"`, `git branch -M main`, `git remote add origin https://github.com/<you>/stakeholder-hub-prototype.git`, `git push -u origin main`.
3. In the repository go to **Settings → Pages**, set **Source: Deploy from a branch**, **Branch: main / (root)**, and save.
4. After a minute the site is live at `https://<you>.github.io/stakeholder-hub-prototype/`.
5. Stakeholder form example: `https://<you>.github.io/stakeholder-hub-prototype/#/s/NOT`

Note: a GitHub Pages site is public even if the repository is private (unless you have GitHub Enterprise). Keep only demo data in this prototype.

## Run locally

Open a terminal in this folder and run `python -m http.server 8000`, then browse to `http://localhost:8000`. Opening `index.html` directly also works, but offline mode needs a web server.

## Technical notes

- Plain HTML, CSS and JavaScript, with no build step. The libraries load from the jsDelivr CDN: Chart.js (charts), SheetJS (Excel export), qrcodejs (QR codes) and docx (Word export).
- `js/data.js`: register schemas (the fields of every form and register), the report template library and the demo data generator. Add or change a field there and the form, table and exports all follow.
- `js/app.js`: screens, roles, dashboard, exports.
- `sw.js` + `manifest.webmanifest`: offline caching and "Add to home screen".
- Production path: swap localStorage for a hosted database (e.g. Supabase/Postgres) with user logins, role-based access, file storage for evidence, background sync for offline capture, and WhatsApp/SMS notifications.
