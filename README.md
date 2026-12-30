# Second Thought

[Try the workbench](https://second-thought-workbench.onrender.com) · [Watch the 96-second local AI walkthrough](https://second-thought-workbench.onrender.com/walkthrough.mp4) · [Read the one-page rationale](docs/writeup.pdf)

A coach can change the question that a learner encounters without sending a message. The learner owns the draft and can practise without sharing it. This is a fictional reasoning exercise for a take-home assignment. Use invented examples only. It is not monitored or intended for personal or clinical disclosures.

## Try it in two minutes

1. Choose **Switch to coach**. The two sample sessions are fixtures. Pin **Missing alternative** on the first shared insight.
2. Switch back to the learner. Save the example argument about shorter meetings. The saved first draft stays locked. The pin selects **Steelman the Opposite** once.
3. Keep the insight private. Change the reason to consider whether the tasks were easier. Suggest comparing matched weeks. Choose **Compare drafts**.
4. Share only the scores. Switch to coach and check that neither draft nor the withheld insight appears.
5. Open **Progress** as the learner to try a separate independent assessment. It replaces the current tour. Answer two different cases around a practice session. Both scores stay hidden until the second answer is locked.

For a two-person test, open **How it works → Set up a two-person test**. A facilitator gives each participant a different private code. In separate tabs, open **How it works → Join with a role code**. Assigned sessions have no role switch. Use **Refresh** to pick up new activity. Codes are bearer credentials. Do not put them in a URL or public message.

## What runs where

| Component | Implementation |
| --- | --- |
| Web | React, TypeScript, Vite, Tailwind CSS, locally bundled fonts, custom SVG illustrations |
| API | Python, FastAPI, SQLAlchemy, Pydantic and Alembic |
| Data | Neon PostgreSQL on Render deployment. SQLite for quick local evaluation. |
| Public demo | Deterministic keyword cues and preapproved cards. See the mode label below the workbench. |
| Recorded demo | Actual local Ollama inference with Qwen 2.5 7B on fictional input. The captioned capture shortens waits. |
| Optional hosted inference | Workers AI adapter with server-only credentials. Contract tested with a mocked response. No live Cloudflare result is claimed. |

The public rules mode illustrates the interactions, including permissions and progress. It cannot evaluate semantic quality. The sample sessions and recorded score change are examples, not participant outcomes. Free hosting can take about a minute to wake up. The static site and MP4 remain accessible during startup.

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

**Coach authority.** A versioned Blueprint sets the active habits, allowed card types, approved wording and default. A single compatible pin outranks model choice. A conflicting pin waits. The server checks the active policy again after inference, selects only an approved ID and stores the exact wording. New cards require a library revision. There is no free-form coach text or message relay.

**Privacy.** The model labels a pattern. The learner sees a vetted phrase linked to that label and can reword, share or keep it private. Rewording changes the template, not the assessment. Scores have a separate approval. The coach receives approved snapshots, never a raw draft. Role switching is reserved for isolated solo demos. Role credentials are scoped to the pair and hashed at rest. Access expires after 24 hours. Expired records are purged on subsequent demo creation. Reset deletes the solo demo. Data is stored for demo operation and is not end-to-end encrypted.

**Failure behaviour.** Drafts are saved before analysis. Duplicate versions cannot overwrite one another. Missing or unparseable results have no score. Unsupported cases receive no card. The learner can choose to share a category only. Sensitive or uncertain inputs pause the exercise. The preliminary checks and AI boundary can miss cases. This is not a crisis service. A production launch would require specialist review, stronger abuse protection, formal retention controls, reliable identity verification and independent safety testing.

**Measurement.** Guided revision, first drafts and independent transfer are different. Scores use facts versus assumptions, plausible alternatives and uncertainty, 0–2 each. Samples, repeated cases and tour results are excluded from fresh baseline trends. Independent runs use a randomly ordered pair of unseen cases. Going to coach before both responses are locked makes the comparison illustrative. Read the [scoring check and its limitations](docs/evaluation.md).

## Verification

Run `python -m pytest -q` in backend with the environment active and `npm run build` in frontend. Run `python check_models.py` for the six fictional model cases using the configured provider. Tests use fresh SQLite files, and the Cloudflare test uses a simulated response. No external paid model is needed for the test suite.

## Deploy with the free configuration

1. Create a dedicated [Neon Free](https://neon.com/pricing) project. Keep DATABASE_URL, including its role password, in backend service settings only.
2. Deploy backend/ as a [Render Free](https://render.com/docs/free) Python service. Build with `pip install -r requirements.txt`. Start with `python -m alembic upgrade head && uvicorn main:app --host 0.0.0.0 --port $PORT`. Set APP_ORIGIN to the exact static-site origin, AI_PROVIDER to rules and the health path to /api/health.
3. Deploy frontend/ as a static site. Set VITE_API_URL to the API origin without /api. Build with `npm ci && npm run build` and publish dist/. Verify CORS, the walkthrough link and a completely new pair in a signed-out browser.
4. Optional [Workers AI](https://developers.cloudflare.com/workers-ai/get-started/rest-api/): confirm the account has the free allowance. Set CF_ACCOUNT_ID and CF_API_TOKEN only on the backend. Set AI_MODEL to a supported JSON-mode model such as @cf/meta/llama-3.3-70b-instruct-fp8-fast. Remove any local Qwen override. Set AI_PROVIDER=cloudflare and redeploy. Check the mode label, consent, six example ratings and malformed-output handling. Disable paid upgrades. If unverified, retain the explicitly labelled rules provider.

## Source guide

- backend/main.py contains the API, scoped access checks, transactions and disclosure flow.
- backend/policy.py owns the approved library, scenarios and card selection rules.
- backend/intelligence.py contains boundary screening, the score rubric and provider adapters.
- backend/db.py and backend/migrations/ define storage and constraints.
- frontend/src/main.tsx and Coach.tsx contain the workbench, comparison, dashboard and Blueprint.
- frontend/src/Art.tsx contains the original scene and puzzle-card illustrations.
