# Sentinel — Context, Strategy & Pitch

## The event
Cursor × Thrad AdTech London Hackathon · 28 May 2026 · Halkin Office. Evening sprint, 6PM–11:30PM. **Real build time ~4 hrs.** Code freeze 10:15PM, top-5 live demos 10:45PM (2–3 min each), awards 11PM. Solo. Web demo only.

## The product
**Sentinel** — an intent-quality & fraud firewall for in-chat advertising. Track 02 (Sell-Side & Measurement). The product is an MCP server a publisher plugs into their AI; the demo is a chat skin sitting in front of it.

## The problem (use this exact framing in the pitch)
Track 02's own brief names it: *"a bad signal becomes a bad billing event."* As AI publishers turn on Thrad-style in-chat ads, they'll get billed for impressions/clicks triggered by junk intent — venting, rhetorical questions, minors, bots, and prompt-injection attacks engineered to farm high-CPC ads. Every bad signal is a refund fight, a churned advertiser, or fraud the publisher eats. Display advertising already bleeds billions to invalid traffic; conversational ads are recreating it with zero defenses built yet.

## Why now
OpenAI turned on ads in ChatGPT in early 2026 ($3–5 CPC, $200K advertiser minimums, Expedia/Best Buy live on day one). Thrad is shipping the same RTB layer for any LLM publisher. The monetization layer exists; **the integrity layer does not.** Sentinel is that layer.

*(On stage say "earlier this year" — sources vary between a January announcement and a February rollout; don't hand a judge a date to correct.)*

## Novelty (confirmed by research)
- Academic work covers *detecting covert ads* in AI output — the inverse problem.
- Display-fraud tools (Opticks, Spider AF, HUMAN, DoubleVerify) operate on browser/click behavior, not prompt intent or in-chat billing.
- Industry research confirms hybrid human-in-the-loop beats pure automation for fraud — validating Sentinel's review-queue design as correct, not a shortcut.
- **No one is doing prompt-intent quality gating + injection-aware fraud detection at the in-chat ad billing layer.** Greenfield.

---

## The judges (and what each rewards)
| Judge | Org | Scores you on |
|---|---|---|
| **Pritam Soni** | Overmind | Agent quality, eval rigor, optimization. If you run Overmind, talk to him. |
| **Rohit Gupta** | Overmind | Serious ML/OSS eng. Same — agent quality > ad cleverness. |
| **Giorgio Toledo** | Thrad (GTM lead) | Real monetization, GTM viability. Sentinel protects HIS revenue model. |
| **David Gelberg** | 10 Downing Street | Safety, oversight, governance, public trust. The review queue is for him. |
| **John Sergeant** | Strand Ventures (GP) | Fundable company / sellable tomorrow. |
| **Umberto Belluzzo** | Earlybird Ventures | Same — VC lens. |
| **Will Lewis** | Duku AI (Founder/CTO) | Technical execution. |

> **Overmind caveat:** the optimizer needs a Python agent; your stack is TypeScript. With Pritam/Rohit, talk about your **eval discipline and decision policy** (genuinely strong) rather than promising an optimization lift you didn't run. If you used the JS tracing SDK, show the traces. Don't oversell to the two people who built it.

## Rubric → feature map (say these mappings in the pitch)
- **Technical execution** → live MCP server, real Claude agent, injection detection working on stage.
- **Product thinking** → it's the publisher's revenue-integrity layer; clear buyer.
- **Agent autonomy** → agent decides SERVE/BLOCK/bill autonomously, escalates only the gray zone.
- **UX clarity** → two-surface demo; the security-console dashboard makes reasoning visible.
- **Real-world applicability** → any Thrad publisher buys this Monday.
- **Safety & oversight design** → "don't bill on weak signal" + human review queue. Two of six criteria, locked.

---

## Pitch structure (≤3 min — rehearse twice out loud)
1. **Problem (15s):** "Thrad just made it possible to put ads in any AI chat. But the moment you monetize a conversation, you get billed every time the agent *thinks* there's intent — including when a user is just venting, or a bot is farming your highest-CPC ad. A bad signal becomes a bad billing event."
2. **Demo (90s):** Run the 3 inputs live. Genuine → serves + bills. Venting → blocked, no bill. Injection → quarantined to review queue. Point at the running counter: *"Revenue billed £X, bad spend blocked £Y."*
3. **What it is (20s):** "It's an MCP server — a publisher plugs Sentinel in once and it reaches Claude, ChatGPT, any assistant. Live on Alpic right now." (Show endpoint.)
4. **Why us / why now (15s):** Conversational ads are 3 months old; the integrity layer doesn't exist yet. Sentinel is it.
5. **Ask (10s):** "I want to put this in front of a Thrad publisher this week." (Look at Giorgio.)

## Anticipated objections (the VCs WILL probe — have these ready)
- *"Don't HUMAN / DoubleVerify / Opticks already do fraud?"* → Those score **browser and click behavior, post-hoc**. Sentinel scores **prompt intent at the billing decision, inside the conversation** — a layer that didn't need to exist until ads moved into chat. Different signal, different point in the pipeline.
- *"Isn't blocking ads bad for publisher revenue?"* → Opposite. Bad billing events drive **refunds and advertiser churn**, which kill long-term revenue. Sentinel protects advertiser trust, which is what keeps spend flowing — valid clicks convert roughly 2× invalid ones.
- *"Why won't Thrad just build this themselves?"* → They might — which is exactly why it's an **MCP layer any publisher plugs in**, and why this is a conversation worth having with you tonight.

## Demo safety
- Screen-record the full 3-input run as a fallback BEFORE demos start.
- Hardcode/seed the 3 demo prompts so they always behave on stage.
- Have the £ counters visibly moving — that's the emotional hit.