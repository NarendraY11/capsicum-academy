# Capsicum Academy 2.0

A mobile-first learning and farm-planning PWA for commercial protected capsicum production in Uttar Pradesh.

## Start

Open `index.html` in a browser for the standalone experience. To test locally with a web server, run `python -m http.server 8000` from the project root and visit `http://localhost:8000`. Production PWA installation requires HTTPS and a compatible browser.

## Contents

- `index.html` — 12-week curriculum, study notes, resources, quizzes, farm clinic, calculators, subsidy navigator, hybrid comparison, rotation planner and video classroom.
- `Study_Notes.pdf` — original foundational notes.
- `Farm_Workbook.xlsx` — original farm management workbook.
- `manifest.webmanifest`, `sw.js`, `icon.svg` — PWA metadata, offline shell and icon.
- `README.txt` — original release notes and limitations.
- `archive/v1.0/index.html` — original standalone v1.0 application preserved as a historical snapshot, not as a fully hosted PWA.

## Deployment

Static site; no build command, environment variables or server needed. In Vercel import the repository, select Other as the framework and use the root directory. No public deployment has been verified.

## Limitations

External sources and videos require internet access. Learning progress is browser-local. Subsidies, pesticide permissions, diagnosis and agronomic recommendations require current local verification. PDF and workbook retain the foundational v1 material; v2 additions are in the web interface. No claim of formal accreditation or expert validation.

## History

The initial GitHub import preserves the final v1 source snapshot and the current v2 source. Original local commit history, tags and mobile preview PNG are not included in this import.
