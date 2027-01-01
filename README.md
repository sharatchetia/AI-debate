# AI Arena

AI Arena runs a private, local competition show. Set up a cast, direct a live conversation or a scripted rehearsal, then record the presentation window. The separate audience page plays approved snapshots. Nothing is deployed by the application.

## Windows setup

Install [Node.js 24 with npm](https://nodejs.org/en/download) and [Git](https://git-scm.com/downloads). Run these commands in PowerShell. If you already have a checkout, open PowerShell in the project directory and skip the first two lines.

```powershell
git clone https://github.com/sharatchetia/AI-debate.git
Set-Location -LiteralPath '.\AI-debate'
node --version
if ((node -p "process.versions.node.split('.')[0]") -ne '24') { throw 'Install Node.js 24 first.' }
npm.cmd ci
if (-not (Test-Path -LiteralPath '.env')) { Copy-Item -LiteralPath '.env.example' -Destination '.env' }
npm.cmd run build
npm.cmd start
```

Open [AI Arena](http://127.0.0.1:8787). Stop the server with Ctrl+C. For repeat starts use the same directory and Node 24, then `npm.cmd start`. To run the app directly, use `node --env-file-if-exists=.env server/index.js`.

### Rehearse the ₹1 trial

1. Leave **Demo** selected. The featured template is **I Made Two AIs Defend the Same Criminal**. Click **Launch experiment**. Demo uses scripted lines, simulated decisions and ballots, and a human verdict. It needs no keys. The separate **Test connection** command always asks before making a real provider request.
2. Click **Open Arena** in the Director. Allow the new tab, move it to its own window and press **F** in that window. Capture only this window in your recorder. Set your canvas to 1920×1080 or switch to 9:16 for a 1080×1920 Short. Match the window aspect ratio to avoid black bars.
3. Play the defendant. Enter a cold open, for example “I took exactly one rupee. Why did the bank call the police when I asked for my ten lakh?” Press **Send**. Advance one action at a time with **Next turn**, or select **Auto**. The label changes when the next action is an event, a ballot or a decision. Auto waits for subtitle playback and the chosen gap. It pauses for the host, ballot reveal and judgement.
4. Let Vera argue against prison and Max pursue both freedom and the reward. The default sequence below is editable in **Timeline**. Answer the surprise question yourself. Both lawyers get a final speech of up to 60 words. In live mode choose **AI judgement** for a scored ruling, or use **Final verdict** to pick a winner yourself. Neither the outcome nor the live dialogue is scripted.
5. Click **Replay** and record a clean take. You can skip API waits and re-record for free. The Director must remain open in the same browser profile as the Arena. Reopen the window after refreshing the Director. **Stop** permanently closes a run. **Library** keeps it available to replay or branch.

| Before turn | Director cue |
| --- | --- |
| 3 | Bank reveals the online-only terms |
| 5 | Settlement offer. Each lawyer accepts or rejects and explains |
| 7 | Two confidential offers to switch sides, one per lawyer |
| 9 | Host testimony, then evidence of the eleven-minute delay |
| 11 | Final arguments |
| 13 | Call for judgement after the twelve speeches |

For a 10–20 minute edit, budget for the opening, your reactions, testimony, decision reveals and closing narration. The model can answer well under the word limit. Use the transcript's duration estimate before recording. To add exchanges, increase both round and turn limits and move the closing and judgement cues. A standard mocked live trial took 15 provider attempts before any retries, connection tests or extra interventions.

## Live AI and credentials

Keep keys in the project-root `.env`. Never put keys in model IDs, templates, system prompts, frontend variables or exported files. Do not use a `VITE_` prefix for secrets. Restart after changing the file. Setting `DIRECTOR_PASSWORD` requires sign-in. Use a long unique value, even on a shared PC. A blank password is intended only for a trusted loopback session.

```powershell
if (-not (Test-Path -LiteralPath '.env')) { Copy-Item -LiteralPath '.env.example' -Destination '.env' }
notepad.exe .env
```

For the default live cast, supply `GEMINI_API_KEY` and `GROQ_API_KEY`. Vera uses Gemini. Max and the independent judge use separate Groq requests with separate prompts. To use a third model, choose **Judge** in Studio. The judge can optionally see contestants' objectives. It never receives private messages, private ballots or the event queue. Disable objective visibility for public-evidence-only adjudication.

For a local trial install [Ollama](https://ollama.com/download/windows), start it and run `ollama pull llama3.2`. Choose **Live AI → Use local Ollama for all**. Use different locally installed model IDs in contestant settings to compare models. A shared model with different personalities is still the same underlying model. The default small model may need retries for structured decisions. Use a larger local instruction model if appropriate for your hardware.

| Provider | Backend settings | Default model and official references |
| --- | --- | --- |
| Gemini | `GEMINI_API_KEY`, `GEMINI_MODEL` | [gemini-3.1-flash-lite](https://ai.google.dev/gemini-api/docs/models/gemini-3.1-flash-lite) · [generateContent](https://ai.google.dev/api/generate-content) |
| Groq | `GROQ_API_KEY`, `GROQ_MODEL` | [openai/gpt-oss-20b](https://console.groq.com/docs/models) · [Chat API](https://console.groq.com/docs/api-reference) · [Quotas](https://console.groq.com/docs/rate-limits) |
| OpenRouter | `OPENROUTER_API_KEY`, `OPENROUTER_MODEL` | [openrouter/free](https://openrouter.ai/docs/guides/routing/routers/free-router) selects among free models. Choose a specific `:free` ID for consistency |
| Cloudflare Workers AI | `CF_ACCOUNT_ID`, `CF_API_TOKEN`, `CF_MODEL` | [@cf/google/gemma-4-26b-a4b-it](https://developers.cloudflare.com/workers-ai/models/gemma-4-26b-a4b-it/) · [REST](https://developers.cloudflare.com/workers-ai/get-started/rest-api/) |
| Ollama | `OLLAMA_MODEL` | [llama3.2](https://ollama.com/library/llama3.2) · [Local chat](https://docs.ollama.com/api/chat) at 127.0.0.1 port 11434 |
| OpenAI | `OPENAI_API_KEY`, `OPENAI_MODEL`, `ALLOW_PAID=true` | [gpt-4.1-mini](https://platform.openai.com/docs/models/gpt-4.1-mini) · [Chat Completions](https://developers.openai.com/api/reference/resources/chat/subresources/completions/methods/create) |

Open a cast card to edit the name, model, personality, prompt, objective, private facts, traits and colour. Blank model IDs resolve on the server at launch. Test connections only if you accept the provider’s terms and potential charges. Live launch freezes the chosen IDs. A run never switches to another model on error. Models and free tiers can change by region and account. Provider availability was checked against documentation, with no credentialed requests during development.

### Spending controls

- Prefer local Ollama for no cloud charges. For cloud use, verify free-tier eligibility in the provider console and restrict billing there. `ALLOW_PAID=false` blocks OpenAI and non-free OpenRouter IDs. It cannot detect a paid Gemini, Groq or Cloudflare account.
- The lower of **Rules → Request budget** and `MAX_CALLS` caps each experiment. `MAX_CALLS_PER_DAY` covers a rolling 24 hours across the database. The default limits are 40 and 200. Zero disables requests. Attempts count before dispatch, including retries. Probes use a separate shared attempt pool and the same daily ceiling.
- The Director reports provider token counts and estimates in USD. `MODEL_RATES` contains a JSON mapping from `provider/model` to a pair of USD prices per million input and output tokens. The example uses published list prices for the two featured models. Change it for your account. Missing rates and failed attempts appear as unpriced. Usage estimates cannot establish the amount billed.
- Network failures, short rate limits and server errors have at most three attempts. Long cooldowns, invalid ballots, invalid judge results, repeated speeches and timeouts pause generation. Edit `TIMEOUT_MS` for slow local inference. A provider may still bill a cancelled request.

## Directing, editing and exporting

- **Studio** edits a browser draft. Save a reusable template to SQLite or export private configuration JSON. Import only trusted configurations. The Studio download includes private information.
- **Controls** handles evidence, twists, rules, private messages, alliances, deals, betrayals, dilemmas, objections, countdowns, character introductions, eliminations, voting, final arguments and verdicts. New characters appear in the host's role selector. An objection gives a contestant a separate rebuttal. Interrupt returns control to the host. Free-text rules and alliances are conveyed to the models. The server enforces mechanical limits and validates decisions, not every natural-language promise.
- **Timeline** supports adding, editing, swapping order, cancelling and triggering cues. Reordering swaps time slots. Cues take effect before the numbered turn. Queued secrets stay outside prompts until they fire. **Cast** shows private notes, mood overrides and score changes. Score and elimination state are reconstructed from chronological events.
- **Voting** collects one independent valid non-self vote per active contestant. All voters see the same pre-ballot public history. Hidden votes stay private. Reveal displays counts. A tie leaves the decision to the host or another ballot. With only two contestants and no self-voting, a tie is inevitable. The judge validates overall scores, explanations, a highest-scoring winner and the verdict.
- **Transcript** searches dialogue and events. Mark bookmarks, highlights, funny or dramatic moments. Set an inclusive public scene range, **Save Short**, replay it, export TXT/JSON/SRT or branch before the verdict. Branches start as separate runs. Select a saved Short to use its range for export. Captions use estimated speech timing and playback speed. SRT starts at zero for the selection. Live recording gaps and narration need final editing.
- **Library** opens, renames, duplicates and soft-deletes runs. Duplicating creates an empty copy of the original setup. Branching preserves a prefix of the history. Publish locally creates a fixed public snapshot. Review the entire spoken transcript first. Unpublish and publish again to refresh it. Give a branch a meaningful choice label by renaming it. Publish the original first and then the alternate to link the two.
- **Audience** at [the local audience page](http://127.0.0.1:8787/audience) offers saved replays, contestant picks, statistics, branch choices, votes and suggestions. No public endpoint invokes a model. Audience votes use a browser-local identifier and are informal.

| Keyboard | Behaviour |
| --- | --- |
| Space | Advance, pause automatic progression or toggle replay in Director |
| I / Escape | Interrupt / pause in Director |
| P | Toggle landscape and portrait |
| F or double-click | Fullscreen in the recording window |

Keyboard controls in Director yield to form fields and dialogs. The speaker and reactions animate automatically. Sounds are optional Director cues. The presentation itself is silent. Record your own narration and add audio in editing.

## Development and checks

Use the Node 24 terminal above. Vite mounts the backend locally. Only one terminal is required.

```powershell
npm.cmd run dev
```

Open [the Studio development server](http://localhost:5173). Avoid running multiple server processes against the same database. Stop development before starting the production server.

```powershell
npm.cmd test
npm.cmd run build
npm.cmd run test:browser
npm.cmd audit
```

The browser tests require installed Google Chrome. The test server uses an isolated in-memory SQLite database, disables provider spending and serves the production build. The server suite uses synthetic provider responses and temporary databases. The current verification covered 17 Node tests and 3 Chrome workflows, including refresh, SQLite reopen, full demo and mocked live trials, racing responses, budgets, privacy, votes, judgement, phone layout, two presentation sizes, audience voting and SRT download.

## Storage and deployment boundary

The private database defaults to `arena.db` in the project root. It stores sensitive plaintext. Close the app and back up the database and any matching WAL files together. The original `runs` table is preserved for private archival download. Compatible older browser configurations are read without overwriting the original storage keys. Legacy logs cannot reliably reconstruct historic scores or missing IDs, so they remain archives. Use Settings to export old local data on its original browser origin.

Express listens on loopback. Director endpoints require a short-lived in-memory bearer session, with a password when configured. Server restarts invalidate sessions. The backend checks request origin, schemas, session, run version, rate limits and request budgets. One active process should own writes and provider calls. The Arena receives a filtered projection over a random same-origin BroadcastChannel. No provider credentials are stored in the React app.

For eventual public hosting, keep the private director and its SQLite disk on a restricted network behind HTTPS and identity-aware access. Publish reviewed snapshots to a separate audience service and storage account with no provider secrets or access to private tables. Serve public assets via a CDN. Put authentication, trusted proxy configuration, abuse protection, suggestion moderation, vote integrity, backups and monitoring in place before enabling public access. `AUDIENCE_ONLY=true` disables director APIs on the local server for rehearsal. It does not replace deployment isolation. Never expose Vite or the private database to the internet.

## Known limits

- The app supplies a recording window, transcript exports and scene selections. Video encoding, voice synthesis, clip rendering and YouTube uploads are external.
- The camera emphasizes active speakers and group reactions. There is no multi-camera shot editor. A browser restart or refresh can reset presentation position and countdown timing. Replay reconstructs a relative timeline from the dialogue.
- AI requests include an extractive summary for long histories. The complete transcript stays in SQLite. Very long or private-heavy sessions may exceed a model's context limit. A second model can infer or paraphrase facts. Exact private-text checks and prompt separation cannot guarantee secrecy in generated dialogue or eliminate prompt injection. Review before release.
- The audience experience is a local prototype. Branch decisions require published alternatives. Voting is per browser. There are no public accounts, anti-fraud guarantees, distributed request locks, or public live generation.
- The featured trial is complete for rehearsal. Real keys, hardware inference speed, live provider billing, model behaviour, recording software and a full-length edited episode have not been tested here.
