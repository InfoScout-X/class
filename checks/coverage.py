"""Require all branches for every implemented policy in section 9.8."""
import csv
from pathlib import Path

rules = {"PriceCalculator", "RefundEligibilityPolicy", "LearningAccessPolicy", "OrderStateMachine"}
expected = {file.stem for file in Path("backend/src/main/java").rglob("*.java")} & rules
missing = expected.copy()
with Path("backend/target/site/jacoco/jacoco.csv").open(encoding="utf-8-sig") as report:
    for row in csv.DictReader(report):
        name = row["CLASS"].split("$")[0]
        if name not in expected:
            continue
        missing.discard(name)
        missed = int(row["BRANCH_MISSED"])
        covered = int(row["BRANCH_COVERED"])
        print(f'{row["CLASS"]}: {covered}/{covered + missed} branches')
        if missed:
            raise SystemExit(f"{name} has {missed} uncovered branches")
if missing:
    raise SystemExit(f"Missing coverage data for {sorted(missing)}")
