# Second Thought

[Try the workbench](https://second-thought-workbench.onrender.com) · [Watch the local AI walkthrough](https://second-thought-workbench.onrender.com/walkthrough.mp4) · [Read the one-page rationale](docs/writeup.pdf)

A coach can change the question that a learner encounters without sending a message. The learner owns the draft and can practise without sharing it. This is a fictional reasoning exercise for a take-home assignment. Use invented examples only. It is not monitored or intended for personal or clinical disclosures.

## Try it in two minutes

On phones, open **Show demo guide** for the three shortcuts. The guide collapses after a selection. Switching roles asks before discarding an unsaved draft.

1. In **Workbench**, type “I’m thinking of changing jobs. A bigger company will give me more chances to learn.” Optionally set a confidence rating and start reflecting.
2. Answer “I assume a larger team automatically gives me more mentoring.” Choose **Save answer and review** to include that answer and stop. In the reasoning trail, check the sentence, try **This doesn’t fit** and restore it. Confirm the summary.
3. **Preview growth → Share growth**. Leave the report, transcript and ratings private. **Switch to coach → Progress**. The assumptions row should show 0/1 in the opening and 1/1 after guidance. Expand the question to see its wording. **Review blueprint** lets a coach change the next exercise.
4. Switch back, start a **New reflection** and type “I am choosing a course. I assume a higher fee means more tutor time.” Review the reflection without answering the next question, confirm and share growth again. The coach’s opening count becomes 1/2. Withdraw the second approval in the learner workbench. Refresh coach progress to return to 0/1.
5. To explore a different permission, share a pattern report or transcript. A coach can pin a skill to a shared item. For private notes, try “Explore other perspectives gently for three sessions.” Check the strategy before approving it. If a setting conflicts with the model or is ambiguous, review the flagged fields and confirm your choices. Growth alone never exposes a passage.
6. **Progress → Test thinking independently** opens two unfamiliar cases with guided practice in between. Both scores stay hidden until the second answer locks. Leaving the solo assessment deletes that assessment and returns to the saved tour.

**See fictional example** opens a separate four-reflection illustration. It adds nothing to workspace totals. **Try an example** in the editor creates a separate practice group. Use the two typed decisions above to follow one habit within the same group.

For a two-person test, open **How it works → Set up a two-person test**. Check **Include two independent cases** to run a matched assessment instead of open practice. A facilitator gives each participant a different private code. In separate browser profiles, open **How it works → Join with a role code**. Each code opens only one role. Use **Refresh** for the latest permissions. Codes are bearer credentials. Keep them out of URLs and public messages.

## What runs where

| Component | Implementation |
| --- | --- |
| Web | React, TypeScript, Vite, Tailwind CSS, locally bundled fonts, custom SVG illustrations |
| API | Python, FastAPI, SQLAlchemy, Pydantic and Alembic |
| Data | Neon PostgreSQL on Render deployment. SQLite for quick local evaluation. |
| Public demo | Cloudflare Workers AI (Llama 3.3 70B) with server-verified quotes and preapproved cards. |
| Recorded demo | Actual local Ollama inference with Qwen 2.5 7B on fictional input. The captioned capture shortens waits. |
| Optional offline practice | Set AI_PROVIDER=rules to use labelled keyword cues without model calls. |

The live model selects exercises, assesses habits and proposes coach settings. The server checks explicit instructions against the proposal. Only the coach can activate it. Keyword mode cannot evaluate semantic quality. The two sample scores are fixtures. No participant outcomes are claimed. Free hosting can take about a minute to wake up. The static site and MP4 remain accessible during startup.

## Run locally

Use Python 3.11 or 3.12 and Node 22.12+ with npm. From the repository root on macOS or Linux:

```sh
cd backend
python3 -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements.txt
cp .env.example .env
python -m alembic upgrade head
python -m uvicorn main:app --port 8000
```

On Windows PowerShell, use the same backend directory and these commands:

```powershell
python -m venv .venv
Copy-Item .env.example .env
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m alembic upgrade head
.\.venv\Scripts\python.exe -m uvicorn main:app --port 8000
```

For local model use, install Ollama, run `ollama pull qwen2.5:7b` and ensure the Ollama app or `ollama serve` is running. Set `AI_PROVIDER=rules` in backend/.env before startup to run without a model. The app does not silently convert an inference failure into a score. Change the provider only between runs.

From the repository root in a second terminal:

```sh
cd frontend
npm ci
npm run dev
```

Open [localhost:5173](http://localhost:5173). The Vite dev proxy sends /api requests to FastAPI on 127.0.0.1:8000. Swagger is available at [localhost:8000/docs](http://localhost:8000/docs). For PostgreSQL set DATABASE_URL before running migrations. Use a dedicated, empty database. Keep .env untracked.

## Design and safeguards

**Coach authority.** A versioned blueprint sets the habits, permitted questions, tone and cap. The server checks the policy again after inference. Relevant diagnostic pins outrank approved note strategies, followed by the selector and the blueprint fallback. Within each group high priority wins. A guide applies once per reflection, for one, three or unlimited relevant sessions. Pause and resume preserve the budget. Usage counts stay private because a change could reveal a withheld reflection. The coach sees whether a guide is enabled, without a remaining-use counter.

**AI boundaries.** The model picks IDs for a template, a learner sentence and summary highlights. FastAPI accepts a short complete sentence only from the latest learner text. If the reference fails verification, only the question appears. The summary is extractive so uncertainty stays in the learner’s words. The learner can correct it before confirmation. The report describes the broad topic, habits practised and a possible remaining gap. Private summary edits never become report text. A separate note interpreter maps coach observations to fixed settings. It cannot send its own wording to learners. The coach can edit, approve or discard a proposal.

**Permission boundaries.** A report, an entire read-only transcript, growth data and an independent score are separate permissions. Confidence ratings need an additional opt-in for each growth approval. Reflections start private. Sharing uses fixed snapshots. A learner can revoke access and remove any pins based on the withdrawn item or delete a reflection. Revocation changes future reads. It cannot remove prior copies, a previous question or a coach’s independent notes. Only the solo tour can switch roles. Pair credentials are hashed at rest. Access expires after 24 hours. New workspace creation purges expired records. This prototype uses server storage and has no end-to-end encryption.

**Processing.** The demo requests separate permission before sending fictional learner responses or a coach note to the configured AI provider. The rules demo does not call a model. Optional English dictation depends on [browser support](https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition). The browser may send audio to its speech service. The app accepts only reviewed text. Use typing if speech is unavailable.

**Failures.** A response commits before inference. A request ID, revision check, database constraints and per-pair locks protect against repeats. Stale writes require a refresh. A timeout or malformed model response offers bounded retries. Sensitive, uncertain and out-of-scope entries pause without a coaching question, score or automatic notification. Text filters and small models can miss cases. This is a fictional practice demo with no live clinical review. Production would need specialist safety review, stronger authentication, retention controls and independent testing.

**Measurement.** The thought diff illustrates guided revision. Independent runs randomise two unfamiliar cases around one free-form reflection. The rubric covers facts versus assumptions, alternatives and uncertainty, each out of two. Scoring requires matching model, prompt and rubric versions. Opening the solo coach view before both answers lock marks the run as illustrative. Personal reflections are never scored. Read the [scoring check and limitations](docs/evaluation.md).

## How V2.1 measures practice

- **Opening** counts a habit once per eligible first response, before any hint. **First after guidance** counts the first appearance of the same habit in an answer, among reflections where it was absent from an assessable opening and at least one answer was assessable. The denominators differ.
- **Question results** count answers, skips, mismatches and early finishes. A shift requires a valid immediate answer and valid absence of the target habit in the opening and all earlier answers. This association cannot establish cause.
- **Corrections** exclude a finding from affected comparisons without changing the text. Any correction to a confirmed reflection withdraws its growth approval. A fresh preview and approval are required. Other grants remain independent. The coach receives only aggregate counts, ordered eligible opening results, method and optional mean paired confidence change. Small groups can reveal individual results.
- **Confidence** is optional. A 0% rating is valid. Only paired ratings contribute. A change in either direction is possible and does not measure accuracy.
- **Limits** include word cues, small samples, self-selected topics, selective sharing and a 24-hour window. The four habits describe visible language. Retention requires a delayed check.

## Verification

Run `python -m pytest -q` in backend with the environment active and `npm run build` in frontend. Run `python check_models.py` for the six fictional model cases using the configured provider. Run `python check_growth.py` and `python check_growth.py --holdout` with `AI_PROVIDER=rules` or `AI_PROVIDER=ollama` to compare sentence-level findings with the fictional examples. Tests use fresh SQLite files, and the Cloudflare unit tests use simulated responses. The hosted browser checks are separate. No external paid model is needed for the test suite.

## Deploy with the free configuration

1. Create a dedicated [Neon Free](https://neon.com/pricing) project. Keep DATABASE_URL, including its role password, in backend service settings only.
2. Deploy backend/ as a [Render Free](https://render.com/docs/free) Python service. Build with `pip install -r requirements.txt`. Start with `python -m alembic upgrade head && uvicorn main:app --host 0.0.0.0 --port $PORT`. Set APP_ORIGIN to the exact static-site origin, AI_PROVIDER to rules and the health path to /api/health.
3. Deploy frontend/ as a static site. Set VITE_API_URL to the API origin without /api. Build with `npm ci && npm run build` and publish dist/. Verify CORS, the walkthrough link and a completely new pair in a signed-out browser.
4. Deploy the API and migration first, then the compatible UI. Growth defaults to off on Render and on locally. Set the API variable `GROWTH_ENABLED=1` after the UI is live. To disable growth reads and new observations, set it to `0` and redeploy. Keep revision 003 in place. Existing approvals are retained. Explicit withdrawal and deletion remain available through the API.
5. Optional [Workers AI](https://developers.cloudflare.com/workers-ai/get-started/rest-api/): confirm the account has the free allowance. Set CF_ACCOUNT_ID and CF_API_TOKEN only on the backend. Set AI_MODEL to a supported JSON-mode model such as @cf/meta/llama-3.3-70b-instruct-fp8-fast. Remove any local Qwen override. Set AI_PROVIDER=cloudflare and redeploy. Check the mode label, consent, six example ratings and malformed-output handling. Disable paid upgrades. If unverified, retain the explicitly labelled rules provider.

## Source guide

- backend/main.py and backend/access.py handle roles, assessments and score sharing.
- backend/reflections.py owns the V2 lifecycle, blueprint enforcement, pins, permissions and note approval.
- backend/reflection_ai.py owns structured prompts, the template library, sentence verification and the transparent rules provider.
- backend/policy.py owns the approved library, scenarios and card selection rules.
- backend/intelligence.py contains boundary screening, the score rubric and provider adapters.
- backend/growth.py computes the private evidence view, approved projection and progress metrics. frontend/src/Growth.tsx renders review, sharing and progress.
- backend/db.py and backend/migrations/ define storage and constraints.
- frontend/src/main.tsx handles access and independent checks. Reflect.tsx, Coach.tsx and Guidance.tsx implement the learner and coach views.
- frontend/src/Art.tsx draws the dotted terrain and loading indicator. The dark interface uses bundled Inter, Roboto Mono and Chakra Petch.
