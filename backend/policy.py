"""Versioned card wording and a deterministic gate between AI and the learner."""

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator

Card = Literal["assumption", "steelman", "premortem", "evidence"]
CARDS = {
    "assumption": (
        "Assumption Check",
        "What has to be true for your conclusion to follow?",
        "Unsupported assumption",
    ),
    "steelman": (
        "Steelman the Opposite",
        "What is the strongest reasonable case for the opposite decision?",
        "Missing alternative",
    ),
    "premortem": (
        "Pre-Mortem",
        "Imagine your decision went badly. What could have caused it?",
        "Overlooked downside",
    ),
    "evidence": (
        "Evidence Check",
        "Which observation could change your mind?",
        "Weak evidence",
    ),
}
SUMMARY = {
    "assumption": [
        "The argument takes a link between events for granted.",
        "One conclusion rests on an unstated assumption.",
    ],
    "steelman": [
        "The argument considers only one explanation.",
        "A competing explanation has yet to be explored.",
    ],
    "premortem": [
        "The main downside needs more detail.",
        "The response leaves a potential consequence unexplored.",
    ],
    "evidence": [
        "The claim could use stronger evidence.",
        "The response leaves the supporting evidence unclear.",
    ],
    "balanced": [
        "The argument weighs more than one possibility.",
        "The reasoning accounts for an alternative explanation.",
    ],
    "outside": [
        "This example needs a broader coaching focus.",
        "The current exercise set does not cover this example.",
    ],
}
CASES = {
    "meetings": [
        "Shorter meetings, better results?",
        "Your team switched to shorter meetings and finished 12 tasks this week instead of 8. Should every team make the switch?",
    ],
    "library": [
        "Longer hours, more readers?",
        "A library stayed open later and saw 30% more visits during exam week. Should all branches extend their hours?",
    ],
    "cafe": [
        "A recipe for success?",
        "A café changed its lunch menu and sold 40 more meals during a street festival. Should the other cafés adopt the menu?",
    ],
    "garden": [
        "A greener garden",
        "A garden switched fertilisers and harvested 20% more tomatoes this season. Should the other gardens switch too?",
    ],
    "retail": [
        "A new shop window",
        "A shop changed its window display and had 20% more visitors this month. Should the other shops change displays too?",
    ],
}
RULES = ["questions_only", "no_advice", "supported_cases_only"]
DEFAULT = {
    "target_habits": list(CARDS),
    "coach_rules": RULES,
    "allowed_card_types": list(CARDS),
    "approved_card_versions": [x + "_v1" for x in CARDS],
    "default_card_id": "assumption",
    "max_questions": 3,
    "tone": "neutral",
}


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True, strict=True)


class Policy(Strict):
    target_habits: list[Card] = Field(min_length=1, max_length=4)
    coach_rules: list[str]
    allowed_card_types: list[Card] = Field(min_length=1, max_length=4)
    approved_card_versions: list[str]
    default_card_id: Card
    max_questions: int = Field(default=3, ge=1, le=3)
    tone: Literal["neutral", "gentle", "direct"] = "neutral"

    @model_validator(mode="after")
    def valid(self):
        allowed = set(self.allowed_card_types)
        targets = set(self.target_habits)
        if (
            set(self.coach_rules) != set(RULES)
            or not targets <= allowed
            or self.default_card_id not in targets
        ):
            raise ValueError("Choose a permitted default and keep all guardrails.")
        if {c + "_v1" for c in allowed} != set(self.approved_card_versions):
            raise ValueError("Review the exact wording of every enabled card.")
        return self


def eligible(policy):
    return [
        c
        for c in CARDS
        if c in policy["target_habits"]
        and c in policy["allowed_card_types"]
        and c + "_v1" in policy["approved_card_versions"]
        and set(RULES) <= set(policy["coach_rules"])
    ]


def decide(policy, boundary, suggestion, priority):
    if boundary != "supported":
        return None, "blocked"
    permitted = eligible(policy)
    if priority in permitted:
        return priority, "pin"
    if suggestion in permitted:
        return suggestion, "model"
    if policy["default_card_id"] in permitted:
        return policy["default_card_id"], "default"
    return None, "blocked"
