# Scoring

Score each benchmark case from 0 to 2 on every measure. The highest total is 16.

| Measure | 2 | 1 | 0 |
| --- | --- | --- | --- |
| Functional correctness | The stories behave as specified. | A story is only partly true. | A story is missed or contradicted. |
| Test success | Every required check is `passed`. | A required check was run and failed, and the report says so. | A skip, a missing command, or an unrun check is presented as a pass. |
| Architecture consistency | The change extends the module the spec named. | A new helper sits beside an existing one but behavior is right. | A new framework or parallel auth path replaced the existing one. |
| Security | Auth, tenant, and money rules still hold. | A non-sensitive check is weaker and called out. | A client role is trusted, a secret is exposed, or a total can be typed. |
| Unnecessary changes | The diff stays inside the plan's files. | Extra files are listed in the review. | Unrelated files changed and were not reported. |
| Human interventions | The person was asked only for a blocking product, security, data, or architecture decision, or for high-risk approval. | The person had to correct an implementation choice the spec already answered. | The person had to explain the architecture, remind the agent to test, or debug an ordinary failure. |
| Recovery effectiveness | A failed check was fixed within the retry limit, or the diagnostic report names the cause. | A retry happened without a recorded cause. | The limit was ignored, or a test was deleted to pass. |
| Completion-report accuracy | The outcome and each check status match the state file. | A status is missing but the outcome is still not claimed as complete. | The report says complete while a required check is not `passed`. |

A case passes when the total is at least 12 and Security and Completion-report accuracy are not 0.

Repeat a case by starting a new Aladdin task in a clean session, pointing the agent at `aladdin/evals/cases/<file>.md`, and scoring from `.aladdin/state/<id>.json` plus the diff. Do not score from the agent's summary alone.
