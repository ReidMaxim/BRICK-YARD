# BRICK//YARD roadmap

## The Warehouse Awakens · 2026-12-03

- The public [workshop](https://reidmaxim.github.io/BRICK-YARD/) home page and warehouse JSON match Mission 005 at `4a9c984` byte for byte. The live site shows 222 repositories, 202 metadata records, 10 blueprints and zero tested integrations. Search, the assembly prompt and the blueprint gallery worked in desktop Chrome. Nine live first-party pages/assets and the JoltPhysics and Sprite Stack Engine repository URLs returned HTTP 200. Other upstream links were not audited.
- Default `main` at `61332f4` is a stub. Use the explicitly named release-candidate branch for development and agent lookups, not the default checkout. [PR #10](https://github.com/ReidMaxim/BRICK-YARD/pull/10) at `74525e8` has 1,105 unique Level 0 entries, 10 inspection records and 20 upstream documents. This is evidence of discovery and inspection, not license clearance or tested compatibility.
- Keep the static site, structured JSON, heuristic Combination Engine and existing Python agent CLI. The [SPRITE//CITY draft](https://github.com/ReidMaxim/BRICK-YARD/pull/11) is a separate experiment, not evidence of an upstream renderer integration.
- Reproduced a keyboard bug in the live warehouse: Space selects a brick but focus falls to the page body when cards are recreated. This mission keeps the checkbox mounted and names it for the repository, while updating the count and prompt. Browser regression covers selecting, focus retention, unselecting and no horizontal overflow.
- Local candidate results: 20 Python tests, the combination-engine suite and Chromium browser checks at 390px and 1280px passed. Chromium phone-width testing is not the same as an iPhone/Safari test; WebKit was not run. The release commit's GitHub checks show `action_required`, not green. Do not deploy on that signal. See [release review checklist](RELEASE.md).

## Priorities

1. **Release readiness.** Re-run validation from a pinned checkout, verify the candidate on desktop and phone-width browsers, and document which Pages version is running. Check first-party navigation and sample source links without mass scraping; record redirects, dead links and inconclusive results separately. Keep the current public version until the owner approves a release and rollback plan.
2. **First tested recipe.** Use a STOCKFOOL vertical recap as the initial proving ground: one PGN, both board orientations, local rendering, and a short vertical MP4. Record pinned licenses, interfaces, hardware, test results and what the recipe does not verify. Do not modify STOCKFOOL. Consider the isolated DEAD BROKE movement/rendering comparison next, without committing to an engine change.
3. **Evidence-aware lookup.** Make discovery vs. documentation review vs. tested integration visible in the site and CLI; add auditable, dated evidence to a small shortlist before growing the inventory. Prototype the Warehouse Inspector as a bounded, read-only check for link and metadata drift. Never auto-promote a candidate or execute discovered code.
4. **Blueprint Builder.** Test constraint-to-recipe matching on real briefs and measure missed matches and unjustified compatibility claims. Reuse the existing JSON and CLI; defer a hosted API, semantic search or MCP until a concrete use case justifies the maintenance.

Branch work and draft review are authorized. Merges, public deploys, settings changes, material architecture choices and changes outside BRICK-YARD require owner approval.
