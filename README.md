# StudyAI | Desktop study assistant

StudyAI brings notes, chat, summaries, practice quizzes and flashcards into one Electron app. You can organize notes locally, then select a note as context for questions or revision material.

## About this source

This project was recovered from the Windows desktop package of StudyAI 4.6.1. It includes the Electron entry point, preload script, interface and app icons. The development scripts and dependency list were reconstructed for local use. The original installer, Android project, personal settings and Firebase configuration are excluded.

## Run locally

Install Node.js 22 LTS or 24 LTS with npm, open a terminal in the folder containing `package.json`, and run the following commands.

```sh
npm install
npm start
```

Choose **Continue without account**. Open **Notes**, enter a title and some text, then save the note. The source build uses a separate `studyai-source-demo` data folder by default, so existing notes from the installed app will not automatically appear.

## Optional services

| Feature | Setup |
| --- | --- |
| AI chat, summaries, quizzes and flashcards | Choose OpenAI or Groq in Settings and enter your own provider key. Model availability depends on the provider. |
| Semantic search | Uses Hugging Face embeddings and the Firebase document store. Configure both before trying cloud retrieval. |
| Sign-in and cloud sync | Use your own Firebase project with email/password authentication and Firestore. Set `STUDYAI_FIREBASE_CONFIG` to the Firebase web configuration as a JSON string before starting Electron. Restrict each signed-in user to their own documents under `users/{uid}` and its subcollections. |
| Document import | The interface loads PDF.js and Mammoth from a CDN, so these readers require an internet connection. |

The app stores provider keys in local storage. Use a private test device and sample notes. AI requests can transmit prompts and note excerpts to the selected providers, even in local mode. Keep credentials and personal study materials out of Git.

## Local test

Run `npm test` to check account-free navigation and note storage in a simulated interface. The test does not start Electron or contact external services.

## Project preview

[![StudyAI application preview](https://bongalosjeru.github.io/screenshots/studyai-1.png)](https://bongalosjeru.github.io/screenshots/studyai-1.png)

[Screen 1](https://bongalosjeru.github.io/screenshots/studyai-1.png) · [Screen 2](https://bongalosjeru.github.io/screenshots/studyai-2.png) · [Screen 3](https://bongalosjeru.github.io/screenshots/studyai-3.png) · [Screen 4](https://bongalosjeru.github.io/screenshots/studyai-4.png) · [Screen 5](https://bongalosjeru.github.io/screenshots/studyai-5.png)

[Jeru Bongalos’s portfolio](https://bongalosjeru.github.io/)
