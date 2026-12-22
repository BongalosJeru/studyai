# StudyAI | Desktop study assistant

StudyAI is an AI-powered study assistant that turns notes into interactive study materials. Users can save notes, ask questions about their content, and generate summaries, practice quizzes or flashcards.

This repository contains the Windows desktop version of StudyAI 4.6.1. The desktop application uses Electron, JavaScript, HTML and CSS, with optional Firebase sign-in and sync.

## Run locally

Install Node.js 22 LTS or 24 LTS with npm, open a terminal in the folder containing `package.json`, and run the following commands.

```sh
npm install
npm start
```

Choose **Continue without account**. Open **Notes**, enter a title and some text, then save the note. Running the app with `npm start` saves notes in a separate `studyai-source-demo` folder by default.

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
