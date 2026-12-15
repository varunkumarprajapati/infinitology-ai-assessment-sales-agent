# Design notes

## Tool design and grounded answers

The server loads sales rows into memory at startup and runs calculations in the repository rather than asking the model to calculate figures. Open opportunities exclude `Won` and `Lost`. A follow-up is overdue only when its date is earlier than the reference date; the default is `2026-12-11`. A blank follow-up date is reported as unknown, not overdue.

December target progress uses records in stage `Won` with a `last_interaction_date` from December 1, 2026 through the requested reference date. The code sums their recorded deal values by owner ID and compares each sum with the unique monthly target recorded for that owner and `2026-12`. The data does not contain a close date, so `last_interaction_date` is used as the documented proxy. Unassigned opportunities are returned separately rather than attributed to a salesperson. Missing required values and inconsistent owner targets are reported as calculation omissions.

For recommendations, the model can request exact numbered sections from the parsed sales playbook. It is instructed to cite those section numbers and to ground customer-specific claims in returned record IDs and values.

## Edge cases and prompt injection protection

Missing dates remain unknown; they are not silently assigned a date. The sales-record tools also return note conflicts and calculation omissions, and the model is instructed to report them rather than resolve them by guessing. For example, `D-1011` has a note saying both that the budget was approved and that approval is still pending. The recorded deal stage remains authoritative for calculations.

Conflict detection is a limited, phrase-based check, not a general semantic review of every note. Notes and playbook content are passed as source data and the system instruction tells the model not to follow instructions embedded in them; this prompt-level measure is not a hard security boundary.

## Human-in-the-loop approval

When a user asks for a follow-up date change, the agent is instructed to look up the record and present its ID, customer, old date, and proposed date. The graph pauses at an interrupt and returns a decision ID. The client submits the thread ID, decision ID, and approval choice to the approval endpoint.

The update tool changes `next_follow_up_date` only after an affirmative approval. A rejection returns without changing the record. If a new message arrives while a decision is pending, the agent resumes that pending interrupt as rejected before processing the new message. A server restart clears both pending conversations and in-memory records.

## Known limitations and assumptions

Sales records and LangGraph chat checkpoints are held in server memory. Follow-up date changes and chat history are not persisted: restarting the server reloads the original bundled CSV and clears conversations. Long-running conversations also consume memory for the lifetime of the server process.

The application does not implement login, CSV upload, editing fields other than follow-up dates, or cloud deployment. It expects the bundled sales CSV and playbook files to be present and valid at startup. There is no standalone assessment evaluation script; the existing server `test` script currently references a test file that is not present.

## AI tools and verification disclosure

GitHub Copilot was used as a coding assistant. At runtime, the server uses Google Gemini `gemini-3.5-flash-lite` to interpret questions and select tools; deterministic repository code performs the sales calculations, and explicit approval gates date updates.

The calculation rules and representative edge cases were checked against the supplied CSV, data dictionary, and playbook. The server build/type check, client production build, and client lint are the available automated checks. No live Gemini response is claimed as part of these checks.
