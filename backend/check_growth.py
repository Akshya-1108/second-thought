"""Small fictional smoke set. Run with AI_PROVIDER=rules or ollama and optionally --holdout."""

import sys
import time

import intelligence as ai
import reflection_ai as model

CASES = [
    (
        "assumption",
        "observed",
        "I assume a larger team automatically gives me more mentoring.",
    ),
    ("assumption", "absent", "I didn't assume a bigger office means better pay."),
    ("assumption", "unclear", "I have assumptions."),
    (
        "steelman",
        "observed",
        "Another explanation is that orders rose because of the holiday.",
    ),
    ("steelman", "absent", "Maybe I should consider other possibilities."),
    ("steelman", "unclear", "Maybe."),
    (
        "evidence",
        "observed",
        "I will compare attendance records from both schedules for two weeks.",
    ),
    ("evidence", "absent", "I will do more research before choosing the course."),
    ("evidence", "unclear", "I should check."),
    (
        "premortem",
        "observed",
        "If the train runs late I could miss the client meeting.",
    ),
    ("premortem", "absent", "I should think about the risk of this choice."),
    ("premortem", "unclear", "There is risk."),
]
HOLDOUT = [
    (
        "assumption",
        "observed",
        "I am taking for granted that a shorter commute will improve my grades.",
    ),
    (
        "steelman",
        "observed",
        "The smaller company might offer more time with a senior designer.",
    ),
    (
        "evidence",
        "observed",
        "I will ask both managers how many hours of coaching they offer.",
    ),
    (
        "premortem",
        "observed",
        "The new timetable could delay deliveries to our customers.",
    ),
]
if __name__ == "__main__":
    assert ai.provider() in ("rules", "ollama")
    print(ai.provider(), ai.model())
    for habit, expected, sentence in HOLDOUT if "--holdout" in sys.argv else CASES:
        start = time.monotonic()
        try:
            result = model.classify(
                ["I am deciding which plan to choose.", sentence],
                ["assumption"],
                ["steelman", "evidence", "premortem"],
                "next",
            )
            findings = result.get("observations") or {}
            verdict, index = findings.get(habit, (result["boundary"], None))
            extra = [
                k for k, (v, i) in findings.items() if k != habit and v == "observed"
            ]
            print(
                habit,
                expected,
                verdict,
                index,
                extra,
                round(time.monotonic() - start, 2),
            )
        except (ai.httpx.HTTPError, ValueError, TypeError, KeyError, IndexError) as exc:
            print(
                habit, expected, type(exc).__name__, round(time.monotonic() - start, 2)
            )
