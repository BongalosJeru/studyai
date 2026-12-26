# Notelume

Notelume turns lecture notes into a study session. Import a handout, organize it into notebook tabs, annotate a diagram, then review the material with summaries, practice quizzes and flashcards.

![Notelume Today dashboard](docs/screenshots/notelume-1.png)

Formerly **StudyAI**, this repository contains the **Windows desktop source** for Notelume 5.1.0. The Android app uses the same interface in a separate Capacitor project.

## Try it locally

With Node.js and npm installed, run these commands in the folder containing `package.json`.

```sh
npm install
npm start
```

Choose **Continue without account** to study locally. In **Notes**, paste text or import a text-based PDF, DOCX, PPTX, Markdown or TXT file. Review the imported text and save the notebook. Select the notebook in Summary, Quiz or Flashcards.

## Inside the app

| Notebook | Chat |
| --- | --- |
| ![Notebook with tabs and a comparison table](docs/screenshots/notelume-2.png) | ![Sample conversation comparing runoff and infiltration](docs/screenshots/notelume-3.png) |
| **Quiz** | **Sign in** |
| ![A practice question generated locally](docs/screenshots/notelume-4.png) | ![Notelume sign-in screen](docs/screenshots/notelume-5.png) |

Screenshots use example notes and a sample conversation. Imported scans need selectable text. Drawings can include a text description for study tools.

## Optional services

- **OpenAI or Groq** — Choose a provider in Settings and enter your own API key for the session. Study tools can follow Chat or use a separate provider. Connected requests send selected material to the chosen service. Provider charges may apply.
- **Firebase** — To use your own project, enable email and password sign-in and Firestore. Supply the Firebase web configuration as JSON through the `STUDYAI_FIREBASE_CONFIG` environment variable before opening Electron. Restrict reads and writes under `users/{uid}` to the signed-in owner, including the notes, sessions, removedSessions and workspace collections. Keep private credentials and personal study data out of Git.
- **Local mode** — Note storage, text search and local review tools work without an AI key. PDF.js is bundled with its license in `src/renderer`.

## Development

Run `npm test` for a simulated navigation and notebook storage test. This test does not start Electron or contact Firebase. The desktop app retains the original `studyai-source-demo` data directory for compatibility.

The history after StudyAI 4.6.1 includes selected source snapshots imported from saved development builds. Import dates reflect when they were added to Git.

[Project portfolio](https://bongalosjeru.github.io/)
