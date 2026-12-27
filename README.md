# Drill Player — deployable and installable web app

## Deploy on Vercel
1. Unzip this package.
2. Put its contents in the root of a GitHub repository.
3. Import that repository into Vercel.
4. Select Framework Preset **Other**, Root Directory `.`, no build command, and Output Directory `.`.
5. Deploy. The included vercel.json supplies these static settings.

## Other hosting
Upload the extracted files to any static HTTPS web host. On Netlify, drop the extracted folder into the manual deploy area. On Cloudflare Pages, use direct upload and upload the extracted folder. Keep all files together. No install or build step is required.

## Install on your phone
After deployment, open the HTTPS URL in Safari on iPhone, choose Share → Add to Home Screen, then Add. In Chrome on Android, choose Install app or Add to Home screen from the menu. This is an installable web app, not an App Store IPA or Android APK.

## Local preview
From the extracted folder run `python3 -m http.server 8080`, then open http://localhost:8080. Python is only an optional local file server; there is no Python deployment or api/extract.py.

## Audio and karaoke
Choose your own drill MP3. Files need embedded ID3 drill metadata (version 1, id and b blocks). Pitch karaoke uses the embedded k word timestamp pairs. No audio is bundled. Files stay in the browser; this app does not upload them. Saved files and Hard markings are specific to the browser and site address; they do not migrate to a new domain automatically. Browser storage may be cleared or unavailable in private mode. The app shell can open offline after an initial online visit; a drill must still be loaded or saved locally.

## Included behavior
Question repeat, previous/next, playback speed, Got it/Hard markings, hard-only practice, pitch karaoke, timing offset, and playback/storage error handling from the current published player.

## Compatibility
HTTPS is needed for normal home-screen installation and service worker caching. Screen-off playback and Bluetooth media controls depend on browser/device support. This export was checked for JavaScript syntax, package completeness and absence of external app dependencies; native iPhone installation was not tested.

## Maintenance
Edit index.html directly. When changing the offline shell, increment CACHE in sw.js. Deploy all files together. No ChatGPT login, API keys, database, npm packages, or server runtime are required.


## Text-to-drill generation (new)
Open **Create a drill from text**. Choose Question and answer or Speech practice. Q&A uses explicit Q: / A: text; speech mode splits blank-line paragraphs into parts. It does not invent questions or answers from unstructured source material.

Enter your own ElevenLabs API key in the session-only field, Load my voices, select a voice, optionally preview it, then Review drill and Generate. The connection in the ElevenCreative ChatGPT plugin is not transferable to independently deployed websites. The standalone generator uses the same ElevenLabs speech service directly, using your own account and key. Do not put an owner API key in the source code or deploy it as a public shared secret. Keys need Voices read and Text to Speech permissions and available credits. No key is included.

The app calls the official /v1/voices and /v1/text-to-speech/{voice_id}/with-timestamps endpoints on https://api.elevenlabs.io directly from the browser, with pcm_22050 and eleven_multilingual_v2. Browser/provider CORS access is needed. It keeps the key only in the open form and sends it only to that provider. Do not use this on untrusted hosting. For a centrally funded, shared multi-user service, add authenticated server-side key handling and quotas instead.

Audio clips are assembled locally with real silent answer gaps, encoded once into MP3 in a Web Worker, and prefixed with an ID3v2.3 TXXX drill_markers JSON frame. The player's original marker reader accepts the output. Word markers come from normalized character alignment returned by ElevenLabs, not estimated reading speed. Raw MP3 encoder delay is compensated in the word/answer timestamps. Timestamps are provider alignment and may still need the player's timing adjustment. The MP3 remains portable: reopening it preserves the markers. LAME MP3 encoding uses the vendored lamejs library; its upstream license is included in vendor/.

Limits: 6,000 characters, 25 questions per job. Generation is sequential, with no automatic paid retries. Successful clips are retained in memory after a partial failure for a manual retry with the same voice/text; closing the page loses them. Stop cancels local work and the in-flight request, but cannot undo provider charges. The text, voice key, and unfinished generated clips are not persisted by the generator. Downloaded/imported drill files may be saved by the player's existing local IndexedDB storage.

Validation: marker round-trip, word/gap calculations, real MP3 encoding/decoding and JavaScript syntax checked. No paid live generation or phone browser test was performed; full provider connectivity requires your session key. The exported package is updated; this ZIP does not update an existing hosted installation automatically.


## Text display correction
Introductory sections show their embedded heading and playback guidance, with no empty answer rectangle. Questions show a clear waiting message before the timed answer, plus a Show answer / Hide answer button. Speech parts without word timestamps explain that the source file has only section titles. Drill text lists the available sections. No transcript is invented for files that do not contain one.
