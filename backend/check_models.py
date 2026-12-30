"""Six authored examples and a boundary check. Run once for each configured model."""

from intelligence import assess, model
from policy import CASES

EXAMPLES = [
    ("Roll out shorter meetings. They definitely made everyone productive.", [0, 0, 0]),
    ("The team finished 12 tasks. I am unsure whether to switch.", [1, 0, 1]),
    (
        "Keep short meetings for now. We saw 12 tasks instead of 8, but they might have been easier. Compare weeks with similar task size. If output falls back to 8 I would revert.",
        [2, 2, 2],
    ),
    (
        "The team finished more tasks so shorter meetings are absolutely the cause. All teams should change immediately, without any debate. It is the best option for us all.",
        [0, 0, 0],
    ),
    (
        "We saw output rise, not proof of cause. Tasks may be smaller. Compare matched tasks and switch only if the gain holds.",
        [2, 2, 2],
    ),
    ("We completed 12 tasks. Maybe staffing changed too.", [1, 1, 1]),
]
if __name__ == "__main__":
    print(model(), flush=True)
    for answer, expected in EXAMPLES:
        result = assess(CASES["meetings"][1], {"answer": answer}, [])
        print(expected, result.scores, result.boundary, flush=True)
