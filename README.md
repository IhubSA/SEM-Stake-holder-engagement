# Stakeholder Engagement Hub – Prototype

A clickable prototype for Coombs Consulting. It shows how stakeholder engagement data can be collected on phones, reviewed by the SEM and shown in a live dashboard with downloadable registers. It is built for many clients and projects.

> **Prototype only.** All people, businesses and records are fictional demo data. Data is saved only in the browser you are using (localStorage). Nothing is sent to a server, and submissions from one phone do not reach another. The production version would use a secure online database.

## What you can try

| Area | What it shows |
| --- | --- |
| **Dashboard** | KPIs, SEP compliance (% of planned engagements held), monthly activity, grievances by category, local employment trend, local procurement, open items with overdue flags, and a project comparison when "All my projects" is selected |
| **Registers** | Engagement, Grievances, Requests (CSI), Employment, Procurement, Contractor returns (headcount) and the SMME register. Search and filter them, open any record to edit it, and download Excel (one register or all), CSV or PDF/print |
| **Capture** | Phone-friendly forms with dropdowns from each project's lists, a photo for evidence, GPS location and auto reference numbers (e.g. `NOT-G-DV-016`). Works offline once loaded |
| **Stakeholder form** | Public, low-data form per project (`#/s/NOT`): register a business, report a problem (anonymous allowed), request support, check a reference |
| **Review** | Stakeholder submissions wait here for the SEM to approve, verify or reject |
| **Setup** | Clients and projects, per-project towns, contractors, SEP categories, grievance deadlines, plus each project's stakeholder link and QR code |
| **Viewing as** | Switch between the SEM (admin), a CLO, a client viewer (read-only, personal details restricted, own projects only) and a stakeholder |

Demo data: 2 clients and 3 projects (Notsi PV, Boshof BESS, Karee Wind Farm). Use **Reset demo data** in the yellow banner at any time.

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

- Plain HTML, CSS and JavaScript, with no build step. The libraries load from the jsDelivr CDN: Chart.js (charts), SheetJS (Excel export) and qrcodejs (QR codes).
- `js/data.js`: register schemas (the fields of every form and register) and the demo data generator. Add or change a field there and the form, table and exports all follow.
- `js/app.js`: screens, roles, dashboard, exports.
- `sw.js` + `manifest.webmanifest`: offline caching and "Add to home screen".
- Production path: swap localStorage for a hosted database (e.g. Supabase/Postgres) with user logins, role-based access, file storage for evidence, background sync for offline capture, and WhatsApp/SMS notifications.
