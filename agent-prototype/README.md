# GHALLA assistant (agent prototype)

One chat agent, two roles (supplier, company), tools = deterministic engines. Demo data only.

## Run (VS Code terminal)
    python -m venv .venv && .venv\Scripts\activate      # macOS/Linux: source .venv/bin/activate
    pip install -r requirements.txt
    copy .env.example .env                               # then edit .env (key + model)
    python seed.py
    streamlit run app.py
    python -m pytest -q test_engines.py                  # optional (pip install pytest)

## Files
- engines.py  matching, sourcing plan (which listings for which product), offers, vision guard (no LLM)
- agent.py    LLM + tools per role + guardrail system prompt
- app.py      Streamlit chat
- seed.py     demo database (listings, company, offers)
