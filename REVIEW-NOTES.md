# Review notes

Short record of the changes made for the review build. The previous summary of the project is in `README.md`.

## Changed in this pass

- Added an optional **preferences** field to the trip form (food, culture, nature, adventure, history, markets, wellness, art). The chosen values go to `POST /api/plan`, are stored in the trip brief, and show matching demo highlights under the trip heading.
- Validated preferences on the server with a fixed list; unknown values, extra fields and out-of-range budgets are rejected.
- The assistant intro now states the safety rule: four read-only tools, and no booking, payment or saving from the model.
- Added tests that the allow-list has no booking, payment or data-changing tool, and that the form planner keeps preferences and rejects bad input.

## Assumptions

- The review build uses demo inventory only. No live travel API or model key is configured.
- Ollama is a local option. Render cannot reach an Ollama instance on a laptop and cannot host one on the free plan.
- "Preferences" mean interests, not accessibility or dietary needs. The demo catalogue has no data for those, so none is claimed.

## Checks run

- `bun run typecheck` — pass.
- `bun test` — 84 pass, 0 fail.
- `bun run build` — pass.
- Local server on `127.0.0.1:8793`: page and `/api/health` returned 200; `/api/plan` returned Jaipur stays and transport; an invalid interest was rejected with a field error.
- Local Ollama (`llama3.2`) answered a chat turn in about 98 s. The trace was `search_destinations:ok, search_stays:ok, search_transport:ok`. The reply used ₹ prices from the inventory.
- A booking preview returned a demo quote; confirmation without the `confirmed` flag was refused and no booking was recorded.

## Known limits

- Prices, stays, carriers and availability are simulated and labelled.
- A booking preview produces a `DEMO-…` receipt and no reservation.
- Sessions are in memory, so saved items and quotes are lost on restart.
- The free Render plan sleeps after 15 minutes idle.
- A local Ollama turn took about 98 s on this machine. Expect a long wait on CPU. A local Ollama is not reachable from Render.
