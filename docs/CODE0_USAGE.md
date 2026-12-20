# Code0 Usage Log — TempoLink

> **This file is a template.** It contains no recorded activity yet. Fill each entry in **only after** you have actually done the activity in Code0, using your own prompts, results and screenshots. Delete any entry you did not do.

Extension: **CodeZero (Code0) by Frigga Labs** — <https://marketplace.visualstudio.com/items?itemName=frigga.code0>

## 1. Setup checklist

- [ ] VS Code 1.90 or newer
- [ ] Installed the Code0 extension from the Marketplace
- [ ] Signed in to a Frigga account and selected an organisation
- [ ] Project is a Git checkout with a remote and at least one commit (see *Git setup* in the README) — Code0's Git features need this
- [ ] Added the `tempolink` repository to the team graph (Files view → **+**, or the `Code Zero: Add a Repository to Your Team's Graph` command)
- [ ] Chat provider configured (free OpenRouter account or a supported local coding-agent CLI)

Date set up: `____-__-__` · Code0 version: `______` · VS Code version: `______`

## 2. Activity entries

Copy the block below for each activity (aim for 3–5). Suggested activities that fit this codebase are listed after the template — they are ideas, not records.

```markdown
### Activity N — <API development | Debugging | Component development | Refactoring | Testing>

- **Date:**
- **Code0 feature used:** (e.g. Chat, Agent team → Test Writer / Bug Hunter / PR Reviewer / Security Reviewer, Code Graph, Functions, Git Tree, Plans & Tasks)
- **Mode:** (Normal / Auto / Planned / Coffee)
- **Goal:**
- **Prompt(s) I gave (verbatim):**
- **What Code0 did / suggested:**
- **What I accepted, changed or rejected — and why:**
- **Files changed:**
- **How I verified it:** (command run + result, e.g. `npm test` output)
- **Commit:** (hash / message)
- **Screenshot(s):** docs/screenshots/code0-activity-N.png
- **Time spent:**
```

### Suggested activities (ideas only — not done yet)

| # | Type | Idea grounded in this codebase |
| --- | --- | --- |
| 1 | API development | Add `GET /api/owners/:id/statement?from&to` (owner trip + payment statement) in `server/src/controllers/owner.controller.js` and `routes/index.js`, with a Zod query schema. |
| 2 | Debugging | Use **Functions** / **Code Graph** to trace `POST /api/bookings/:id/assign` through `bookingService.assignVehicle` and explain why a second assignment returns HTTP 409 (atomic vehicle claim). |
| 3 | Component development | Build a reusable `DateRangePicker` component and use it on the Bookings, Payments and Reports pages (`client/src/pages/...`). |
| 4 | Refactoring | Extract the repeated "safe delete or deactivate" logic from the customer, owner and vehicle controllers into one service helper. |
| 5 | Testing | Ask the **Test Writer** agent for extra integration tests around refunds on cancelled bookings and owner re-assignment payables (`server/tests/integration/`). Run `npm test` and record the real output. |

## 3. Summary (fill in at the end)

| # | Activity type | Feature | Outcome | Verified by |
| --- | --- | --- | --- | --- |
| 1 | | | | |
| 2 | | | | |
| 3 | | | | |
| 4 | | | | |
| 5 | | | | |

Reflection (what Code0 helped with, where it needed correction):

> _Write your own observations here._
