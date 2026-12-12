# Guard Atlas

An exact Boolean review desk related to Tobias Dürschmid and colleagues’ ICSE 2024 ROSInfer paper. Inspect a released guard, change retained state values, and see enabling and disabling completions rather than reading a simplified condition as a guarantee.

[Interactive study](https://harsh23kashyap.github.io/guard-atlas/) · [Paper](https://squareslab.github.io/materials/Duerschmid2024ROSInfer.pdf)

## Findings

The pinned artifact contains 534 top-level models. The registered Boolean-only subset has 113 guards and 127 retained-state valuations. The selected native expression reducer agrees with exact existential possibility on every released guard. One guard differs if the reduced expression is interpreted as a universal guarantee. This is a conditional kernel diagnostic, not a confirmed robot bug: the reducer is heuristic and downstream filtering matters.

A separately authored depth-two grammar contains 7,265 trees and 29,060 state valuations. It produces 2,576 missed possibilities, 56 added possibilities and 3,040 inflated guarantees. Those counts characterize this deliberately constructed grammar, not prevalence in ROS software. Exact enumeration supplies both the candidate bounds and the strong control; agreement is by construction and is not a new algorithm or performance result.

## Reproduce

Use Python 3.12 or later and Node 24. No ROS installation is needed for this bounded diagnostic.

```sh
python -m pip install -r requirements.txt
python study/check_seals.py
python study/acquire.py
python study/run.py results/fresh
python study/check.py results/fresh
cmp results/first/records.json results/fresh/records.json
cmp results/first/summary.json results/fresh/summary.json
node study/check_site.mjs
python -m http.server 4510 --directory website
```

The acquisition script verifies the exact native source hash before use. Only selected expression classes are loaded; the original static-analysis pipeline, manual-ground-truth recall evaluation and robot hardware were not run. Frozen guard inputs are supplied with source attribution. The private paper download and raw source checkout are not published.

See PROTOCOL.md, READING_NOTES.md, SOURCE_PIN.json, HARNESS_CORRECTION.md and RESEARCH_STATE.md for the study boundary and first harness failure. EVIDENCE_SEAL.json protects the recorded science; WEBSITE_RELEASE.json identifies the runtime release. Required artifact attribution is in THIRD_PARTY_NOTICE.txt.
