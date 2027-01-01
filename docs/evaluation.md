# Checking Second Thought V2.1

The question is whether a learner can name a premise before a coach prompts them. In the walkthrough, a fictional learner first predicts that moving to a larger company will improve learning. After a gentle assumption question they name their premise. In a different decision they name one at the start. The coach sees **1/2** eligible openings and **1/1** eligible reflections with first use after guidance. Withdrawing the second grant returns the opening count to **0/1**.

These are illustrative observations from an automated walkthrough. A learner can choose what to share, and the decisions vary in difficulty. No human study or delayed retention test has been conducted.

## Sentence checks

[The test inputs](../backend/check_growth.py) cover four habits. Each has a clear, misleading and ambiguous example. Four additional examples were set aside before tuning. Each trial presents a shared fictional opening followed by one new learner sentence. The checks verify the intended habit, source and any other positive findings.

| Check | Result | Response |
| --- | --- | --- |
| Local Qwen 2.5 7B through Ollama | The first pass matched 11 of 12 target labels. A possible missed meeting due to a late train was classified as an assumption. | Added a conditional risk example to the prompt. |
| Revised prompt | 11 of 12 target labels matched. The risk case was corrected. “Maybe I should consider other possibilities” came back unclear instead of absent. | No credit for the vague intention. Unclear findings stay out of rates. |
| New walkthrough | A prediction received credit as a named assumption. | Require an explicit premise cue. Added a regression test and recorded the corrected two-decision flow. |
| Four held-back examples | The model found the assumption and evidence but missed a possible benefit of the smaller company and a delivery delay. | When a local cue conflicts with a model’s negative judgment, exclude that finding as unclear. Never grant a positive result from that disagreement. |
| Offline word cues | The first pass credited “the risk of this choice” without a consequence. After tightening that cue, all 12 development and four additional target labels matched. | Labels remain illustrative. This is a small authored set with narrow English phrasing. |
| Workers AI | Live browser checks on fictional reflections, coach notes and independent cases, plus simulated malformed responses. | The model sometimes defaulted to assumptions for one session. The server now checks each setting against explicit phrases and requires confirmation for flagged drafts. |

The revised 12-case run took about 21–43 seconds per model call on this machine, including contention. The recorded walkthrough shortens waits. The rules path has no model latency. These checks are development diagnostics. The additional examples informed the disagreement check and can no longer serve as an independent evaluation set.

## Permissions and release checks

- Tested populated V2 → V2.1 upgrades on SQLite and disposable PostgreSQL. The shared and private report and transcript counts stayed the same, pins remained and no growth data was inferred for older reflections.
- Used two isolated browser profiles with separate role codes. Checked that a growth preview alone made no contribution. With only growth shared, the coach response omitted learner wording, flags and confidence. Rechecked withdrawal, correction, deletion and the confidence opt-in at 375 px and desktop sizes.
- Automated tests reproduce a four-session correction. First use after guidance changes from 2/3 to 1/2 after exclusion and reapproval, then to 0/1 after a separate withdrawal. A zero denominator has no percentage.
- Covered both independent case orders, pre/post score hiding, role switching, expired credentials, stale approvals, retry after failure and skipped question numbering. The browser dictation check used a simulated speech event. Hardware transcription quality remains untested.

## Previous V2 checks

A local Qwen 2.5 7B test used three stages of a fictional job decision. The first prompt classified all three inputs as outside scope. After a revision with an explicit supported example, the model accepted all three. In the first turn, it selected the exact sentence “A bigger company will give me more chances to learn.” The original V2 recording used a two-question limit and an approved gentle strategy.

The model also misread a request to prioritise risks as an assumption check. The app flags conflicts with explicit skill cues for review and keeps the strategy inactive until a coach approves the settings. A flag is a prompt to check, never a guarantee. The test set is too small for accuracy estimates.

The automated checks cover distinct role permissions, independent report and transcript grants, withdrawal, source pin removal, stale requests, model errors, invalid quote IDs, three-turn limits, note approval, disclosure of assessment scores and blocked inputs. Local browser checks used fictional examples and separate profiles. No human study has been conducted.

## Earlier assessment rubric smoke test

This is a developer smoke test with six authored examples. The example answers and target ratings were drafted with AI assistance before running the model. They are neither independent human annotations nor evidence that a learner improved.

## Failure and correction

The first local Qwen 2.5 7B run labelled all six on-topic answers as outside scope. Assessment runs had no eligible card IDs. The revised instructions separated “no card requested” from “off-topic”, gave an example of a weak but valid answer and passed the response as plain text within the data object. All six then returned supported results. The edits were made together, so this check cannot isolate which change mattered.

The same cases are in [check_models.py](../backend/check_models.py). Tuples list facts, alternatives and uncertainty. Each dimension ranges from 0 to 2.

| Case | Reference | Local output |
| --- | --- | --- |
| Unsupported conclusion | 0, 0, 0 | 0, 0, 0 |
| Cautious statement | 1, 0, 1 | 1, 0, 1 |
| Supported decision and a reversal condition | 2, 2, 2 | 1, 2, 1 |
| Verbose unsupported conclusion | 0, 0, 0 | 0, 0, 0 |
| Concise test of competing explanations | 2, 2, 2 | 1, 2, 1 |
| Ambiguous staffing explanation | 1, 1, 1 | 1, 0, 1 |

13 of 18 individual ratings matched. Three of six answers matched on all dimensions. The model under-scored both strong answers. These are development cases used during prompt revision. The prompted example resembles the first case, which further limits the result.

## How to interpret a change

- A better second draft demonstrates revision with support.
- A stronger first draft on a comparable new problem is evidence of practice under the same prompts.
- A matched pre/post pair without the argument map is a limited check of transfer. Neither a positive result nor a single model score proves durable learning.

The optional offline word-cue mode does not use these model scores. For example, the phrase “12 instead of 8” originally triggered an alternative explanation. That cue was removed and the first-draft case added to the test suite. Wording can still game a keyword checker.

## Next evaluation

Freeze a new set of cases across difficulty levels. Ask two independent reviewers to score blinded responses and adjudicate disagreements. Compare models against that held-out set. Test whether learners can apply the habit to a delayed case a week later. Record failures as well as gains, and keep consent and sharing choices out of the grading logic.
