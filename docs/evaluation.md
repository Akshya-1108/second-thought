# Reasoning score check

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

The hosted word-cue demonstration does not use these model scores. For example, the phrase “12 instead of 8” originally triggered an alternative explanation. That cue was removed and the first-draft case added to the test suite. Wording can still game a keyword checker.

## Next evaluation

Freeze a new set of cases across difficulty levels. Ask two independent reviewers to score blinded responses and adjudicate disagreements. Compare models against that held-out set. Test whether learners can apply the habit to a delayed case a week later. Record failures as well as gains, and keep consent and sharing choices out of the grading logic.
