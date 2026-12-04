# BRICK//YARD expanded warehouse release review

This is a review checklist, not a deployment instruction. No merge, Pages change, or public deployment is authorized by this file.

## Two different changes

| Surface | Verified reference | Review status |
| --- | --- | --- |
| Current GitHub Pages | `mission-005-infinite-warehouse:/docs` at `d9d0926` when checked Dec 4 | 222 discovered entries; existing gallery and Block Dial live |
| Sound Fossils gallery only | [Draft #21](https://github.com/ReidMaxim/BRICK-YARD/pull/21), `ac4244f` | CI passed; separate owner approval required |
| Expanded warehouse with keyboard fix | [Draft #12](https://github.com/ReidMaxim/BRICK-YARD/pull/12) and release baseline [#10](https://github.com/ReidMaxim/BRICK-YARD/pull/10) | 1,105 Level 0 entries; wider change awaiting review |

Do not select the bare Mission 009 branch for Pages: it omits the live gallery and Block Dial. The #12 review candidate carries the three current gallery files byte-for-byte without taking in the separate Sound Fossils draft. If #21 ships first, carry that newly approved public state into a fresh #12 release candidate and retest both demos before approval.

## Preflight for the exact proposed head

- Record the current public branch head, the proposed commit, and the rollback commit. Recheck actual public URLs. Compare inventory and gallery first-party routes; verify the current public demos are retained and unapproved demos are absent.
- Confirm expansion and evidence artifacts are present. Verify Python/JS tests and Chromium/WebKit CI for the proposed commit, including expanded inventory, keyboard focus, Gallery navigation and Block Dial seed/route controls. Use an actual phone for a separate human review; emulated widths and Linux WebKit are not iPhone Safari.
- Report discovered entries separately from verified licenses or integrations. The Combination Engine uses heuristics, not proven compatibility. Browser favorites are local; export JSON before clearing storage.
- Agent CLI: `python -m tools.warehouse stats`; `python -m tools.warehouse search "animation video"`; see `docs/agent-guide.md`.
- Ask the owner to approve the exact change and rollback plan. Do not switch to a moving branch head or force-push the public branch. After any approved deployment, recheck the live warehouse and gallery; roll back only through the agreed, non-destructive procedure if verification fails.

The small gallery draft and expanded warehouse are independent approval decisions.
