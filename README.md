# DIU Cover Page Generator

A 100% client-side, static web application for generating Daffodil International University (DIU) A4 academic cover pages with instant live preview and one-click export to **PDF**, **PNG**, and **editable DOCX**.

Built to match the four reference DIU cover page templates and compatible out of the box with **GitHub Pages** (including repository subpaths).

## Features

- **4 Faithful Templates**:
  1. **Theory Assignment Report** (5 Marks — Clarity, Content Quality, Spelling & Grammar, Organization and Formatting)
  2. **Lab Assignment Report** (10 Marks — Clarity, Content Quality, Spelling & Grammar, Organization and Formatting)
  3. **Lab Report (25 Marks)** (Understanding, Analysis, Implementation, Report Writing)
  4. **Lab Report (40 Marks)** (Understanding/Analysis, Implementation, Accuracy, Task Efficiency)
- **Smart Browser Autofill & Cache**:
  - Automatically saves your **Department**, **Student Name**, **Student ID**, and **Batch** locally in browser `localStorage` after your first entry and autofills them on return visits.
  - Includes **New Cover** (resets course/teacher/date while keeping your saved identity fields) and **Clear All** (wipes all fields and local cache).
- **Instant Live A4 Preview**:
  - Accurate A4 portrait proportions (`210 × 297 mm`) with responsive scaling across desktop, tablet, and mobile screens.
  - Updates immediately on every keystroke or template switch without losing entered details.
  - Handles empty fields (with original reference placeholders) as well as long student names, course titles, teacher names, and optional department subtitles on a single A4 page.
- **3 Client-Side Exports** (no server or API required):
  - **PDF**: True vector A4 portrait PDF generated via `jsPDF`.
  - **PNG**: High-resolution (`2382 × 3369 px`, ~288 DPI) uncropped A4 raster export via `html2canvas`.
  - **DOCX**: Genuinely editable Microsoft Word document (`.docx`) with real paragraphs, tables, borders, and embedded DIU logo generated via `docx`.

## Project Structure

```text
.
├── index.html
├── assets/
│   ├── diu-logo.png          # DIU crest + wordmark (1000×265)
│   └── diu-logo-data.js      # Embedded data URI for taint-free offline/GitHub Pages exports
├── css/
│   ├── styles.css            # Application UI & responsive layout
│   └── cover-page.css        # Faithful A4 cover page typography & table geometry
├── js/
│   ├── templates.js          # 4 template definitions, page specs, formatting helpers
│   ├── preview.js            # Live A4 DOM renderer & responsive scaler
│   ├── export-png.js         # High-DPI PNG exporter
│   ├── export-pdf.js         # Vector A4 PDF exporter
│   ├── export-docx.js        # Editable OOXML DOCX exporter
│   └── app.js                # State management, localStorage autofill, event bindings
├── vendor/
│   ├── jspdf.umd.min.js      # jsPDF 4.2.1
│   ├── html2canvas.min.js    # html2canvas 1.4.1
│   └── docx.iife.js          # docx 9.16.2
└── README.md
```

## Deploying to GitHub Pages

1. Push the repository files (`index.html`, `assets/`, `css/`, `js/`, `vendor/`, `README.md`) to your GitHub repository (e.g. on branch `main`).
2. Open your repository on GitHub and go to **Settings → Pages**.
3. Under **Build and deployment**:
   - Set **Source** to **Deploy from a branch**.
   - Select **Branch**: `main` and folder: `/ (root)`, then click **Save**.
4. Wait ~1 minute for GitHub Pages to publish. Your site will be live at:
   `https://<your-username>.github.io/<your-repo-name>/`

All asset and script references use relative paths (`./...`), so the app works both at root domains and under repository subpaths, and even locally by opening `index.html` or running `python3 -m http.server`.
