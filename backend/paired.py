"""Local test facilitator: pass the two codes to separate testers privately."""

from access import issue
from db import Session
from main import provision

if __name__ == "__main__":
    with Session() as db:
        consent = input(
            "Learner agrees to configured model processing of fictional examples? [yes/no] "
        )
        if consent.strip().lower() != "yes":
            raise SystemExit("Use the example walkthrough instead.")
        pair, learner, coach = provision(db, "paired", True)
        print("Learner code:", issue(db, learner))
        print("Coach code:", issue(db, coach))
        db.commit()
