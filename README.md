# Job Clipboard

A Chrome side-panel extension that keeps your job-application details one click away and logs every application you send, with optional backup to **your own Google Sheet and Google Drive**.

- **Copy anything in one click.** Links, education, experience, skills and answers you reuse, in a panel that sits beside any page.
- **Log an application in seconds.** Company, role, link, date and the resume you used.
- **Back up to a Google Sheet you own.** Every entry becomes a row, every resume goes into Drive, and everything can be restored after a reinstall.
- **Local first.** Nothing is sent anywhere unless you turn on cloud backup.

Version 1.3 · Manifest V3 · Chrome 114 or newer · [GPL v3 License](LICENSE.md)

---

## Table of contents

1. [Features](#features)
2. [How it works](#how-it-works)
3. [Installation](#installation)
4. [Quick start](#quick-start)
5. [Using the extension](#using-the-extension)
6. [Cloud backup (Google Sheets and Drive)](#cloud-backup-google-sheets-and-drive)
7. [Data storage and privacy](#data-storage-and-privacy)
8. [Security notes](#security-notes)
9. [Permissions](#permissions)
10. [Project structure](#project-structure)
11. [Updating](#updating)
12. [Troubleshooting](#troubleshooting)
13. [Limitations](#limitations)
14. [Roadmap](#roadmap)

---

## Features

### Clipboard panel
- Your details in a scrollable side panel: personal info, links, education, experience, skills, certifications, and any section you add.
- Click any row to copy its value, then paste it into the application form.
- Repeating items (jobs, degrees) appear as separate labelled blocks, so with three jobs you click the field from the right block.
- Filter box to jump to a field (for example `linkedin` or `title`).
- Works on every site, including portals with iframes or custom dropdowns, because it never touches the page.
- Light and dark mode follow your system setting.

### Application logger
- Enter company, role, link and date. Press **Enter** to save, and the form clears for the next one.
- The **link fills in from your current tab** when you open the form and when you switch tabs, unless you have typed in the field. A **Current tab** button refills it on demand.
- **Duplicate warning** if you already logged the same posting. Matching ignores `#anchors`, trailing slashes and `utm_` tracking parameters.
- Optionally attach the **resume you used** by clicking the box or dropping a PDF or Word file onto it. It is stored with the entry and named with the date at the start, for example `24112026_My Resume.pdf`.
- **Undo** the last entry if you made a mistake.
- Shows how many applications you have logged today.
- **Export** to CSV (sorted by date) and download saved resumes as a `.zip`, both with an optional date range.

### Cloud backup (optional)
- Each application is appended as a row in a Google Sheet you choose, and its resume is uploaded to a Drive folder.
- Your profile is saved to the sheet too, with the last 200 versions kept.
- Offline entries are queued and retried automatically.
- **Restore from cloud** brings back your applications and profile after a reinstall.
- Writes only to the sheet whose link you give the extension.

### Data safety
- Your profile is stored as the exact text you typed, so sections never reorder.
- Drafts are auto-saved while you edit, and you are warned before leaving with unsaved changes.
- Every save is read back to confirm it was written.
- The last 10 saved profile versions are kept, with a Restore option.
- Export and import your profile as a JSON file.
- The application list keeps a one-step backup copy.

---

## How it works

```mermaid
flowchart LR
    P[Side panel] -->|saves first| L[(Browser storage<br/>chrome.storage and IndexedDB)]
    P -->|queued and retried| C[Apps Script connector<br/>your own deployment]
    C --> S[Google Sheet<br/>you choose]
    C --> D[Google Drive folder<br/>for resumes]
```

1. Everything you enter is saved **locally first**, so logging is instant and works offline.
2. If cloud backup is on, a job is added to a queue. The extension sends it to a small Google Apps Script that **you deploy under your own Google account**.
3. The script writes into the sheet and folder you specified. Requests without your secret are rejected.
4. Failed sends stay in the queue and are retried every minute, and when the browser comes back online.

The extension cannot write to a Google Sheet by itself, which is why the small connector script exists.

---

## Installation

### Requirements
- Google Chrome 114 or newer (needed for the side panel API). Microsoft Edge may work but has not been tested.
- For cloud backup only: a Google account.

### Load the extension
1. Download the project and **unzip it to a permanent folder**, for example `Documents\job-clipboard`. Do not run it from inside the zip or from a temporary folder such as Downloads.
2. Open `chrome://extensions`.
3. Turn on **Developer mode** (top right).
4. Click **Load unpacked** and select the `job-clipboard` folder.
5. Pin the extension from the puzzle-piece menu and click its icon to open the side panel.

> **Do not move or rename the folder afterwards.** Chrome ties an unpacked extension to its folder path. If the path changes, Chrome treats it as a new extension with empty storage. See [Troubleshooting](#troubleshooting).

---

## Quick start

1. Click the icon to open the panel, then click **Edit**.
2. Replace the sample JSON with your own details and click **Save**. Wait for "Saved and verified".
3. Click **Done** to return to the panel, then click any row to copy it.
4. Click **Log** to record an application.
5. Optional: set up [cloud backup](#cloud-backup-google-sheets-and-drive).

---

## Using the extension

### Your profile data

The profile is JSON that you edit in **Edit**. The panel displays whatever structure you give it, so you can add, rename or remove sections freely.

```json
{
  "personal": {
    "full name": "Your Name",
    "email": "you@example.com",
    "phone": "+91 98765 43210",
    "city": "Jaipur"
  },
  "links": {
    "linkedin": "https://linkedin.com/in/yourname",
    "github": "https://github.com/yourname",
    "portfolio": "https://yourname.dev"
  },
  "education": [
    { "school": "Your University", "degree": "B.Tech", "field": "Computer Science", "start": "2020", "end": "2024" }
  ],
  "experience": [
    { "company": "Company A", "title": "Software Engineer", "start": "Jan 2024", "end": "Present", "description": "..." },
    { "company": "Company B", "title": "Intern", "start": "Jun 2023", "end": "Aug 2023", "description": "..." }
  ],
  "skills": { "Languages": "C++, Python, SQL", "Tools": "Docker, Git" },
  "certifications": { "Oracle": "Oracle Cloud Infrastructure 2025 Certified AI Foundations Associate" }
}
```

How each shape is displayed:

| Shape | Result |
|---|---|
| Object of strings (`{ "key": "value" }`) | One card, one row per key |
| Array of objects (jobs, education) | One labelled block per entry |
| Array of plain strings | **Not displayed.** Use an object instead |
| Empty values | Hidden |

Block labels for array entries use the first of `title`, `degree`, `company` or `school` that exists.

### Editor tools

| Control | What it does |
|---|---|
| **Save** | Validates the JSON, saves it, reads it back to confirm, and keeps the previous version |
| **Export** | Downloads your last saved profile as `job-clipboard-YYYY-MM-DD.json` |
| **Import** | Loads a JSON file into the editor. Nothing changes until you press Save |
| **Restore** (dropdown) | Loads one of the last 10 saved versions into the editor. Press Save to apply it |
| **Reset to sample data** | Loads the sample into the editor after a confirmation. Nothing changes until you press Save |

Unsaved text is kept as a draft automatically and restored when you reopen the editor.

### Logging an application

1. Click **Log**.
2. Fill in **Company** and **Role**. The **Link** fills from your current tab, and **Date applied** defaults to today.
3. Optionally attach the resume you used.
4. Press **Enter** or click **Log application**.

After logging, the status line shows how many you have logged today, with an **Undo** link. If cloud backup is on, a second line shows whether everything has been sent.

Resume files are stored in the browser and named `ddmmyyyy_<your original file name>`. Only characters that are not allowed in file names are replaced with a dash.

### Exporting

In the Log panel, optionally choose a **From** and **To** date, then:

| Button | Output |
|---|---|
| **Download CSV** | `applications-YYYY-MM-DD.csv`, sorted by date. Columns: Date, Company, Role, Link, Resume file. Opens in Excel and Google Sheets |
| **Download resumes (.zip)** | `resumes-YYYY-MM-DD.zip` with the saved resume files in that range |

Resume files that are not stored in this browser (for example after a restore) are skipped, and the message tells you how many. They remain in your Drive folder if cloud backup was on.

---

## Cloud backup (Google Sheets and Drive)

Cloud backup is optional. It needs a one-time deployment of a small script under your Google account.

### What you need
- A Google account.
- A Google Sheet you can edit (new or existing).
- The file `Code.gs` from this project.

### Step 1: deploy the connector (once)

1. Go to [script.google.com](https://script.google.com) and click **New project**.
2. Delete the default code and paste in the full contents of `Code.gs`.
3. Change this line to a password you make up. Choose something long and unique, and do not reuse a real password:
   ```javascript
   const SECRET = "my-job-tracker-7391-xyz";
   ```
4. Save, then click **Deploy > New deployment**.
5. Click the gear icon, choose **Web app**, and set:

   | Setting | Value |
   |---|---|
   | Execute as | **Me** (your email) |
   | Who has access | **Anyone** |

   Set **Execute as** first. The **Anyone** option only appears once it is set to Me. If these two settings are wrong, the extension receives a Google sign-in page instead of data and shows "Unexpected reply".
6. Click **Deploy** and authorize. Google shows an "unverified app" warning because the script is your own. Click **Advanced**, then **Go to (project name)**, and allow access to Sheets and Drive.
7. Copy the **Web app URL**. It must end in `/exec`.
8. **Test it:** open the URL in a normal browser tab. You should see:
   ```json
   {"ok":true,"message":"Job Clipboard endpoint is running"}
   ```

### Step 2: connect a sheet

1. Open the Google Sheet you want to use and copy its link from the address bar. The Google account that deployed the script must be able to edit it.
2. In the extension, click **Edit** and find **Cloud backup**.
3. Fill in the fields:

   | Field | What to enter |
   |---|---|
   | Google Sheet link | The sheet link from step 1. All data is written only here |
   | Drive folder link (optional) | A Drive folder for resumes. If empty, a folder named "Job Clipboard Resumes" is created in your Drive |
   | Web app URL | The `/exec` URL from Step 1 |
   | Secret | The exact password you put in `Code.gs` |

4. Click **Save & connect**.

If it works, the extension replies with `Connected to "<your sheet name>"`, then uploads everything you have already logged plus your profile.

The sheet's own sharing settings do not matter for this. The script runs as you, so the sheet can stay private.

### What gets written

**Sheet tabs** (created automatically on first use):

| Tab | Contents |
|---|---|
| `Applications` | One row per application. Columns: Date, Company, Role, Link, Resume file, Resume Drive link, Logged at, ID |
| `Profile` | The latest profile JSON and when it was saved |
| `Profile history` | One row per save, keeping the last 200 |

All cells are stored as plain text, so dates stay as `YYYY-MM-DD` and sort correctly, and nothing is interpreted as a formula. Do not edit or delete the ID column, because it is how undo and duplicate protection work.

**Drive:** each resume is uploaded to the folder you chose, or to "Job Clipboard Resumes". The row links to the file.

### Sync behaviour

| Event | What happens |
|---|---|
| You log an application | Saved locally, then queued and sent. The row and resume appear in your sheet |
| You press Undo | The row is removed and its resume is moved to the Drive trash |
| You save your profile | The profile is queued and written to `Profile`, with a copy in `Profile history` |
| You are offline, or a send fails | The job stays queued. It is retried every minute and when the browser comes back online |
| The same entry is sent twice | The script ignores the duplicate, so retries are safe |

The Log panel shows the state: "up to date", "sending", or how many are waiting with the last error.

### Restore from cloud

In **Edit > Cloud backup**, click **Restore from cloud**.

- Applications missing from this browser are added from the sheet.
- The cloud profile is loaded into the editor as a draft. Press **Save** to apply it.
- Resume files are **not** copied back into the browser. They stay in Drive, and each row has the link.

### Switching sheets or turning it off

- **Switch:** paste a different sheet link and click **Save & connect**. Existing entries are uploaded to the new sheet, and nothing more is written to the old one.
- **Turn off:** clear the Google Sheet link and the Web app URL, then click **Save & connect**. Data already in the sheet stays there.

### Changing the script later

If you edit `Code.gs`, changes only go live after a new version is deployed: **Deploy > Manage deployments > pencil icon > Version: New version > Deploy**. The URL stays the same. Creating a brand new deployment gives a new URL.

---

## Data storage and privacy

| Data | Stored in | Where it lives |
|---|---|---|
| Profile JSON, drafts, saved versions | `chrome.storage.local` | Your computer, inside your Chrome profile |
| Application log and its backup | `chrome.storage.local` | Your computer |
| Resume files | IndexedDB (`jobclip`) | Your computer |
| Cloud settings and sync queue | `chrome.storage.local` | Your computer |
| Cloud copies (if enabled) | Your Google Sheet and Drive | Your Google account |

- Storage is **per Chrome profile on one computer**. It does not sync between devices, other Chrome profiles or other browsers. Use Export, or cloud backup, to move data.
- Other websites and other extensions cannot read it.
- By default nothing leaves your computer. With cloud backup on, data goes only to your own Apps Script deployment, and so into your own Sheet and Drive.
- Uninstalling the extension deletes its local data.
- Local data is **not encrypted**. Anyone who can use your computer as you, or copy your Chrome profile folder, could read it.

---

## Security notes

- **Keep the Web app URL and the secret private.** "Anyone" access only means the URL can be reached. Requests without the right secret are rejected, but anyone with both could write to any sheet your Google account can edit.
- The script only touches the sheet whose link the extension sends.
- The URL, secret and links are stored unencrypted in the extension's local storage.
- If the secret leaks, change `SECRET` in `Code.gs`, deploy a new version, and update it in the extension.
- Sheet cells are written as plain text, and CSV export prefixes cells that start with `=`, `+`, `-` or `@` so spreadsheets do not run them as formulas.
- Your phone number, address and resumes will sit in your Google account if cloud backup is on, so protect that account accordingly.

---

## Permissions

| Permission | Why it is needed |
|---|---|
| `sidePanel` | Shows the panel beside the page |
| `storage` | Saves your profile, application log and settings |
| `unlimitedStorage` | Allows resume files to be stored without hitting the default quota |
| `tabs` | Reads the address of your active tab so the Link field can fill in. It is never sent anywhere except into your own sheet when you log an application |
| `host_permissions`: `script.google.com`, `script.googleusercontent.com` | Lets cloud backup talk to your Apps Script. Used only if you set it up |

On a Chrome Web Store listing, the `tabs` permission is shown to users as "read your browsing history", so explain its purpose if you publish.

---

## Project structure

```
job-clipboard/
  manifest.json     Extension configuration and permissions
  background.js     Opens the side panel when the icon is clicked
  sidepanel.html    Panel markup: clipboard view, editor, logger
  sidepanel.css     Styles, with light and dark mode
  sidepanel.js      App logic: profile, editor, logger, export, cloud sync
  utils.js          Helpers: dates, file names, link matching, CSV, zip

Code.gs             Google Apps Script connector (deployed at script.google.com, not loaded into Chrome)
README.md           This file
LICENSE.md          GNU GPL v3 License
```

---

## Updating

1. Back up first: in **Edit**, click **Export**, and download your CSV and resumes zip.
2. Copy the new files over your **existing** extension folder. Do not use a new folder or path.
3. Open `chrome://extensions` and click the reload icon on the extension.

Your data is kept, and data saved by older versions is migrated automatically.

---

## Troubleshooting

| Problem | Cause and fix |
|---|---|
| Extension is empty after moving or renaming its folder | Chrome treats the new path as a new extension. Move the folder back to the original path, reload, export your data, then move it. Or restore from the cloud |
| A section shows a heading but no rows | It is probably an array of plain strings. Convert it to an object |
| "Invalid JSON" when saving | A missing comma or quote. The message includes the position |
| **"Unexpected reply. Check the Web app is deployed with access set to Anyone"** | The deployment is set to run as the visiting user, or access is "Anyone with Google account" or "Only myself". Edit the deployment: **Execute as: Me**, **Who has access: Anyone**, **Version: New version**, then redeploy. The URL shown in a normal browser tab should display the "endpoint is running" message |
| "Anyone" is missing from the access dropdown | Set **Execute as** to **Me** first |
| "Unauthorized" | The secret in the extension does not exactly match `SECRET` in `Code.gs`, or you edited the script without deploying a new version |
| "Cannot open that Google Sheet" | The link is wrong, or the Google account that deployed the script cannot edit that sheet |
| "Cannot open that Drive folder" | Same, for the folder link. Leave the folder field empty to use the automatic folder |
| The Web app URL is rejected | It must start with `https://script.google.com` and end in `/exec` |
| Cloud status says N waiting | The last error is shown beside it. Entries stay queued and retry every minute |
| Link does not fill from the tab | Only normal `http(s)` pages are read, not `chrome://` pages. Switch to a normal page and use **Current tab** |
| Lost something you edited | Open Edit and use the **Restore** dropdown for earlier saved versions |
| Changes to `Code.gs` have no effect | Deploy a new version: **Manage deployments > Edit > New version** |

---

## Limitations

- It **copies values for you to paste**. It does not fill forms automatically.
- Resumes are stored only in this browser. They are uploaded to Drive when cloud backup is on, but restore does not copy them back into the extension, so download the zip periodically.
- The application log can be exported to CSV but there is no CSV import. Restore from the cloud is the way to bring a log back.
- Storage is per Chrome profile. Using several Chrome profiles means separate data in each, unless you use cloud backup with the same sheet.
- A profile larger than about 50,000 characters will not fit in one sheet cell, so it cannot be backed up.
- Cloud sync depends on Google Apps Script, which has daily quotas and can take a few seconds per request.
- Tested on Chrome. Other Chromium browsers and Firefox are not tested, and Firefox would need changes to the side panel code.

---

## Roadmap

- Pin favorite rows to the top of the panel.
- Reusable text snippets with `{company}` and `{role}` placeholders.
- Import for the application log, and restoring resume files from Drive.
- Multiple profiles (for example "SDE" and "AI/ML").
- A fixed extension ID, so moving the folder no longer resets local storage.
- Optional AI helper that summarizes long disclosure questions on application pages, using a locally run open-weight model.

---

## License

See [LICENSE.md](LICENSE.md) for the full terms.
