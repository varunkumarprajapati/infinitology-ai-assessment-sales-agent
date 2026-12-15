import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import ChatComposer, { type ChatComposerHandle } from "./ChatComposer";
import MessageBubble from "./MessageBubble";
import { fetchSalesRecords, sendChatTurn, submitChatApproval } from "./lib/api";
import type { Decision, DealStage, SalesRecord } from "./types/api";
import "./App.css";

type View = "opportunities" | "assistant";
type FollowUpFilter = "all" | "scheduled" | "unscheduled";
type OwnerFilter = "all" | "unassigned" | `owner:${string}`;

type ConversationMessage = {
  id: string;
  role: "assistant" | "user";
  content: string;
};

const stages: DealStage[] = [
  "New",
  "Contacted",
  "Qualified",
  "Proposal Sent",
  "Negotiation",
  "Won",
  "Lost",
];

const starterMessage: ConversationMessage = {
  id: "welcome",
  role: "assistant",
  content:
    "I can help you prioritize follow-ups, understand December performance, and find the details behind any opportunity.",
};

const suggestedQuestions = [
  "Which open deals need attention?",
  "How is the team tracking against target?",
  "Show me the notes for D-1011",
];

const currencyFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

function formatCurrency(value: number | null): string {
  return value === null ? "—" : currencyFormatter.format(value);
}

function formatDate(value: string | null): string {
  if (value === null) return "Not scheduled";

  return new Date(`${value}T00:00:00`).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function isClosed(stage: SalesRecord["deal_stage"]): boolean {
  return stage === "Won" || stage === "Lost";
}

function makeMessage(
  role: ConversationMessage["role"],
  content: string,
): ConversationMessage {
  return { id: crypto.randomUUID(), role, content };
}

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

function App() {
  const [activeView, setActiveView] = useState<View>("opportunities");
  const [threadId, setThreadId] = useState(() => crypto.randomUUID());
  const [messages, setMessages] = useState<ConversationMessage[]>([
    starterMessage,
  ]);
  const [pendingDecisions, setPendingDecisions] = useState<Decision[]>([]);
  const [records, setRecords] = useState<SalesRecord[]>([]);
  const [searchFilter, setSearchFilter] = useState("");
  const [stageFilter, setStageFilter] = useState<DealStage | "all">("all");
  const [ownerFilter, setOwnerFilter] = useState<OwnerFilter>("all");
  const [cityFilter, setCityFilter] = useState("all");
  const [followUpFilter, setFollowUpFilter] = useState<FollowUpFilter>("all");
  const [highlightedRecordId, setHighlightedRecordId] = useState<string | null>(
    null,
  );
  const [isLoadingRecords, setIsLoadingRecords] = useState(true);
  const [isBusy, setIsBusy] = useState(false);
  const [recordsError, setRecordsError] = useState<string | null>(null);
  const [chatError, setChatError] = useState<string | null>(null);
  const conversationRef = useRef<HTMLDivElement>(null);
  const composerRef = useRef<ChatComposerHandle>(null);

  useEffect(() => {
    let active = true;

    void fetchSalesRecords()
      .then((loadedRecords) => {
        if (active) {
          setRecords(loadedRecords);
          setRecordsError(null);
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setRecordsError(
            getErrorMessage(error, "Could not load sales data."),
          );
        }
      })
      .finally(() => {
        if (active) setIsLoadingRecords(false);
      });

    return () => {
      active = false;
    };
  }, []);

  useLayoutEffect(() => {
    if (activeView !== "assistant") return;

    const conversation = conversationRef.current;
    if (conversation) {
      conversation.scrollTop = conversation.scrollHeight;
    }
  }, [activeView, messages, pendingDecisions, isBusy]);

  useEffect(() => {
    if (!highlightedRecordId) return;

    const timeout = window.setTimeout(() => {
      setHighlightedRecordId(null);
    }, 3500);

    return () => window.clearTimeout(timeout);
  }, [highlightedRecordId]);

  const owners = useMemo(
    () =>
      [
        ...new Set(
          records
            .map(({ owner_name }) => owner_name)
            .filter((owner): owner is string => owner !== null),
        ),
      ].sort((left, right) => left.localeCompare(right)),
    [records],
  );

  const cities = useMemo(
    () =>
      [
        ...new Set(
          records
            .map(({ city }) => city)
            .filter((city): city is string => city !== null),
        ),
      ].sort((left, right) => left.localeCompare(right)),
    [records],
  );

  const filteredRecords = useMemo(() => {
    const query = searchFilter.trim().toLocaleLowerCase();

    return records.filter((record) => {
      const matchesSearch =
        query.length === 0 ||
        [record.record_id, record.customer_name, record.customer_id].some(
          (value) => value?.toLocaleLowerCase().includes(query),
        );
      const matchesStage =
        stageFilter === "all" || record.deal_stage === stageFilter;
      const matchesOwner =
        ownerFilter === "all" ||
        (ownerFilter === "unassigned" && record.owner_name === null) ||
        (ownerFilter.startsWith("owner:") &&
          record.owner_name === ownerFilter.slice("owner:".length));
      const matchesCity = cityFilter === "all" || record.city === cityFilter;
      const matchesFollowUp =
        followUpFilter === "all" ||
        (followUpFilter === "scheduled" &&
          record.next_follow_up_date !== null) ||
        (followUpFilter === "unscheduled" &&
          record.next_follow_up_date === null);

      return (
        matchesSearch &&
        matchesStage &&
        matchesOwner &&
        matchesCity &&
        matchesFollowUp
      );
    });
  }, [cityFilter, followUpFilter, ownerFilter, records, searchFilter, stageFilter]);

  const hasActiveFilters =
    searchFilter.trim().length > 0 ||
    stageFilter !== "all" ||
    ownerFilter !== "all" ||
    cityFilter !== "all" ||
    followUpFilter !== "all";

  const openCount = records.filter(
    ({ deal_stage }) => !isClosed(deal_stage),
  ).length;
  const unassignedCount = records.filter(
    ({ owner_id }) => owner_id === null,
  ).length;
  const wonThisMonth = records
    .filter(
      ({ deal_stage, last_interaction_date }) =>
        deal_stage === "Won" && last_interaction_date?.startsWith("2026-12"),
    )
    .reduce((total, record) => total + (record.deal_value_inr ?? 0), 0);

  const handleSubmit = useCallback(async (message: string) => {
    if (!message || isBusy || pendingDecisions.length > 0) return;

    setChatError(null);
    setMessages((current) => [...current, makeMessage("user", message)]);
    setIsBusy(true);

    try {
      const response = await sendChatTurn({ threadId, message });
      const decisions = response.data?.decisions ?? [];
      setPendingDecisions(decisions);

      if (decisions.length === 0 && response.message.trim()) {
        setMessages((current) => [
          ...current,
          makeMessage("assistant", response.message),
        ]);
      }
    } catch (error: unknown) {
      setChatError(
        getErrorMessage(error, "The assistant could not respond."),
      );
    } finally {
      setIsBusy(false);
    }
  }, [isBusy, pendingDecisions.length, threadId]);

  async function handleDecision(decisionId: string, approved: boolean) {
    if (isBusy) return;

    setIsBusy(true);
    setChatError(null);

    try {
      const response = await submitChatApproval({
        threadId,
        decisionId,
        approved,
      });
      const decisions = response.data?.decisions ?? [];
      setPendingDecisions(decisions);

      if (decisions.length === 0 && response.message.trim()) {
        setMessages((current) => [
          ...current,
          makeMessage("assistant", response.message),
        ]);
      }

      try {
        const updatedRecords = await fetchSalesRecords();
        setRecords(updatedRecords);
        setRecordsError(null);

        if (approved) {
          const changedRecord = updatedRecords.find((updatedRecord) => {
            const previousRecord = records.find(
              ({ record_id }) => record_id === updatedRecord.record_id,
            );
            return (
              previousRecord !== undefined &&
              previousRecord.next_follow_up_date !==
                updatedRecord.next_follow_up_date
            );
          });

          if (changedRecord) {
            clearFilters();
            setHighlightedRecordId(changedRecord.record_id);
            setActiveView("opportunities");
          }
        }
      } catch (error: unknown) {
        setRecordsError(getErrorMessage(error, "Could not refresh sales data."));
      }
    } catch (error: unknown) {
      setChatError(
        getErrorMessage(error, "Could not submit your decision."),
      );
    } finally {
      setIsBusy(false);
    }
  }

  async function refreshRecords() {
    setIsLoadingRecords(true);
    try {
      const updatedRecords = await fetchSalesRecords();
      setRecords(updatedRecords);
      setRecordsError(null);
    } catch (error: unknown) {
      setRecordsError(getErrorMessage(error, "Could not load sales data."));
    } finally {
      setIsLoadingRecords(false);
    }
  }

  function clearFilters() {
    setSearchFilter("");
    setStageFilter("all");
    setOwnerFilter("all");
    setCityFilter("all");
    setFollowUpFilter("all");
  }

  function startNewChat() {
    setThreadId(crypto.randomUUID());
    setMessages([starterMessage]);
    setPendingDecisions([]);
    setChatError(null);
    composerRef.current?.clear();
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a
          className="brand"
          href="#"
          aria-label="Sales Operations home"
          onClick={(event) => {
            event.preventDefault();
            setActiveView("opportunities");
          }}
        >
          <span className="brand-mark" aria-hidden="true">
            <svg viewBox="0 0 32 32" fill="none">
              <path
                d="M5 22.5 12.2 15l4.8 4.7L27 8.5"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M20.5 8.5H27v6.2"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
          <span className="brand-name">northstar</span>
        </a>

        <div className="workspace-label">WORKSPACE</div>
        <nav className="side-nav" aria-label="Workspace navigation">
          <button
            className={`nav-item ${activeView === "opportunities" ? "active" : ""}`}
            onClick={() => setActiveView("opportunities")}
            type="button"
          >
            <span className="nav-icon nav-table-icon">▦</span>
            <span>Opportunities</span>
            {activeView === "opportunities" && <span className="nav-indicator" />}
          </button>
          <button
            className={`nav-item ${activeView === "assistant" ? "active" : ""}`}
            onClick={() => setActiveView("assistant")}
            type="button"
          >
            <span className="nav-icon">✳</span>
            <span>AI assistant</span>
            {activeView === "assistant" && <span className="nav-indicator" />}
          </button>
        </nav>

        <div
          className={`connection-status sidebar-connection-status ${recordsError ? "offline" : ""}`}
          role="status"
        >
          <span className="status-dot" />
          <span className="connection-label">
            {isLoadingRecords
              ? "Connecting"
              : recordsError
                ? "Connection issue"
                : "Data connected"}
          </span>
        </div>

        <div className="sidebar-bottom">
          <div className="sidebar-divider" />
          <div className="workspace-user">
            <div className="user-avatar">SO</div>
            <div>
              <div className="user-name">Sales operations</div>
              <div className="user-role">Workspace</div>
            </div>
            <span className="user-menu" aria-hidden="true">···</span>
          </div>
        </div>
      </aside>

      <main className="main-area">
        {activeView === "opportunities" ? (
          <section className="view-content records-view" aria-label="Opportunities">
            <div className="records-intro">
              <div>
                <div className="eyebrow">
                  <span className="eyebrow-line" />
                  SALES INTELLIGENCE
                </div>
                <h1>Your sales, in focus.</h1>
                <p className="intro-copy">
                  Explore the pipeline and keep every opportunity moving.
                </p>
              </div>
              <div className="date-chip">
                <span className="date-icon" aria-hidden="true">◷</span>
                December 2026
              </div>
            </div>

            <section className="metrics-grid" aria-label="Sales summary">
              <article className="metric-card">
                <div className="metric-top">
                  <span className="metric-label">Open opportunities</span>
                  <span className="metric-icon purple" aria-hidden="true">◇</span>
                </div>
                <div className="metric-value">
                  {isLoadingRecords ? "—" : openCount}
                  <span className="metric-suffix">deals</span>
                </div>
                <div className="metric-footnote">
                  <span className="metric-accent">Active pipeline</span>
                  <span>across all teams</span>
                </div>
              </article>
              <article className="metric-card">
                <div className="metric-top">
                  <span className="metric-label">Won this month</span>
                  <span className="metric-icon green" aria-hidden="true">↗</span>
                </div>
                <div className="metric-value metric-money">
                  {isLoadingRecords ? "—" : formatCurrency(wonThisMonth)}
                </div>
                <div className="metric-footnote">
                  <span className="metric-accent green-text">December wins</span>
                  <span>by deal value</span>
                </div>
              </article>
              <article className="metric-card">
                <div className="metric-top">
                  <span className="metric-label">Unassigned</span>
                  <span className="metric-icon amber" aria-hidden="true">⌁</span>
                </div>
                <div className="metric-value">
                  {isLoadingRecords ? "—" : unassignedCount}
                  <span className="metric-suffix">deals</span>
                </div>
                <div className="metric-footnote">
                  <span className="metric-accent amber-text">Needs an owner</span>
                  <span>in the sales records</span>
                </div>
              </article>
            </section>

            <section className="panel records-panel">
              <header className="panel-header records-header">
                <div>
                  <div className="records-title-row">
                    <h2>Sales records</h2>
                    <span className="record-count">
                      {isLoadingRecords ? "…" : records.length}
                    </span>
                  </div>
                  <p className="panel-subtitle">Current opportunities and follow-ups</p>
                </div>
                <button
                  className="refresh-button"
                  disabled={isLoadingRecords}
                  onClick={() => void refreshRecords()}
                  type="button"
                  aria-label="Refresh sales records"
                  title="Refresh"
                >
                  <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
                    <path
                      d="M16 8a6.2 6.2 0 0 0-11.2-2L3.5 8M3.5 8V4.5M3.5 8H7M4 12a6.2 6.2 0 0 0 11.2 2l1.3-2M16.5 12v3.5m0-3.5H13"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </button>
              </header>

              <div className="filter-toolbar" aria-label="Sales record filters">
                <div className="record-search">
                  <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
                    <circle
                      cx="8.8"
                      cy="8.8"
                      r="5.8"
                      stroke="currentColor"
                      strokeWidth="1.5"
                    />
                    <path
                      d="m13.2 13.2 4 4"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                    />
                  </svg>
                  <label className="visually-hidden" htmlFor="record-search">
                    Search by record ID or customer
                  </label>
                  <input
                    id="record-search"
                    onChange={(event) => setSearchFilter(event.target.value)}
                    placeholder="Search ID, customer name or ID"
                    value={searchFilter}
                  />
                </div>

                <label className="visually-hidden" htmlFor="stage-filter">
                  Filter by stage
                </label>
                <select
                  id="stage-filter"
                  onChange={(event) =>
                    setStageFilter(event.target.value as DealStage | "all")
                  }
                  value={stageFilter}
                >
                  <option value="all">All Stages</option>
                  {stages.map((stage) => (
                    <option key={stage} value={stage}>{stage}</option>
                  ))}
                </select>

                <label className="visually-hidden" htmlFor="owner-filter">
                  Filter by owner
                </label>
                <select
                  id="owner-filter"
                  onChange={(event) =>
                    setOwnerFilter(event.target.value as OwnerFilter)
                  }
                  value={ownerFilter}
                >
                  <option value="all">All Owners</option>
                  <option value="unassigned">Unassigned</option>
                  {owners.map((owner) => (
                    <option key={owner} value={`owner:${owner}`}>{owner}</option>
                  ))}
                </select>

                <label className="visually-hidden" htmlFor="city-filter">
                  Filter by city
                </label>
                <select
                  id="city-filter"
                  onChange={(event) => setCityFilter(event.target.value)}
                  value={cityFilter}
                >
                  <option value="all">All Cities</option>
                  {cities.map((city) => (
                    <option key={city} value={city}>{city}</option>
                  ))}
                </select>

                <label className="visually-hidden" htmlFor="follow-up-filter">
                  Filter by follow-up status
                </label>
                <select
                  id="follow-up-filter"
                  onChange={(event) =>
                    setFollowUpFilter(event.target.value as FollowUpFilter)
                  }
                  value={followUpFilter}
                >
                  <option value="all">All</option>
                  <option value="scheduled">Scheduled</option>
                  <option value="unscheduled">Not scheduled / Blank</option>
                </select>

                {hasActiveFilters && (
                  <button
                    className="clear-filters-button"
                    onClick={clearFilters}
                    type="button"
                  >
                    Clear filters
                  </button>
                )}
              </div>

              {recordsError && (
                <div className="records-error" role="alert">
                  <span>{recordsError}</span>
                  <button
                    onClick={() => void refreshRecords()}
                    type="button"
                  >
                    Retry
                  </button>
                </div>
              )}

              <div className="table-scroll">
                <table className="records-table">
                  <thead>
                    <tr>
                      <th>OPPORTUNITY</th>
                      <th>STAGE</th>
                      <th>OWNER</th>
                      <th>NEXT FOLLOW-UP</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredRecords.map((record) => (
                      <tr
                        className={
                          highlightedRecordId === record.record_id
                            ? "record-highlight"
                            : undefined
                        }
                        key={record.record_id}
                      >
                        <td>
                          <div className="customer-name">
                            {record.customer_name ?? "Unknown customer"}
                          </div>
                          <div className="record-id">{record.record_id}</div>
                        </td>
                        <td>
                          <span
                            className={`stage-badge stage-${record.deal_stage.toLowerCase().replaceAll(" ", "-")}`}
                          >
                            <span className="stage-dot" />
                            {record.deal_stage}
                          </span>
                        </td>
                        <td>
                          <div className="owner-name">
                            {record.owner_name ?? "Unassigned"}
                          </div>
                          {record.team && (
                            <div className="owner-team">{record.team}</div>
                          )}
                        </td>
                        <td>
                          <div
                            className={`follow-up ${record.next_follow_up_date === null ? "missing-follow-up" : ""}`}
                          >
                            {formatDate(record.next_follow_up_date)}
                          </div>
                          <div className="deal-value">
                            {formatCurrency(record.deal_value_inr)}
                          </div>
                        </td>
                      </tr>
                    ))}
                    {!isLoadingRecords && filteredRecords.length === 0 && (
                      <tr>
                        <td className="empty-table" colSpan={4}>
                          {records.length === 0
                            ? "Sales records are not available."
                            : "No opportunities match your filters."}
                        </td>
                      </tr>
                    )}
                    {isLoadingRecords && records.length === 0 && (
                      <tr>
                        <td className="empty-table" colSpan={4}>
                          Loading sales records…
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              <footer className="records-footer">
                <span>
                  Showing <strong>{filteredRecords.length}</strong> of{" "}
                  {records.length} opportunities
                </span>
                <span className="records-live">
                  <span className="status-dot" />
                  In-memory data
                </span>
              </footer>
            </section>
          </section>
        ) : (
          <section className="view-content chat-view" aria-label="AI assistant">
            <section className="panel chat-panel">
              <header className="panel-header chat-header">
                <div className="panel-heading">
                  <div className="assistant-avatar" aria-hidden="true">
                    <svg viewBox="0 0 32 32" fill="none">
                      <path
                        d="M16 3.5 18.8 13l9.7 3-9.7 2.8-2.8 9.7-2.8-9.7L3.5 16l9.7-3L16 3.5Z"
                        fill="currentColor"
                      />
                      <circle cx="24.8" cy="7.2" r="2" fill="currentColor" />
                    </svg>
                  </div>
                  <div>
                    <h2>Sales assistant</h2>
                    <p className="panel-subtitle">Your AI operations partner</p>
                  </div>
                </div>
                <div className="chat-header-actions">
                  <span className="secure-label">
                    <span className="secure-dot" />
                    PRIVATE SESSION
                  </span>
                  <button
                    className="new-chat-button"
                    onClick={startNewChat}
                    type="button"
                  >
                    <span aria-hidden="true">＋</span>
                    New conversation
                  </button>
                </div>
              </header>

              <div className="conversation" ref={conversationRef}>
                {messages.length === 1 && messages[0]?.id === "welcome" && (
                  <div className="welcome-block">
                    <div className="welcome-sparkle">✳</div>
                    <div className="welcome-title">What would you like to know?</div>
                    <p>
                      I can help you make sense of your pipeline and find the next
                      best action.
                    </p>
                    <div className="suggestion-list">
                      {suggestedQuestions.map((question) => (
                        <button
                          className="suggestion-chip"
                          key={question}
                          onClick={() => composerRef.current?.setInput(question)}
                          type="button"
                        >
                          <span>{question}</span>
                          <span className="suggestion-arrow" aria-hidden="true">↗</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {messages
                  .filter(({ id }) => id !== "welcome")
                  .map((message) => (
                    <MessageBubble
                      key={message.id}
                      content={message.content}
                      role={message.role}
                    />
                  ))}

                {isBusy && (
                  <div className="message-row">
                    <div className="message-avatar" aria-hidden="true">✳</div>
                    <div className="message-content">
                      <div className="message-meta">Sales assistant</div>
                      <div className="typing-bubble" aria-label="Assistant is thinking">
                        <span /><span /><span />
                      </div>
                    </div>
                  </div>
                )}

                {pendingDecisions.length > 0 && (
                  <div className="approval-stack">
                    {pendingDecisions.map((decision) => (
                      <article className="approval-card" key={decision.decisionId}>
                        <div className="approval-heading">
                          <span className="approval-icon" aria-hidden="true">!</span>
                          <div>
                            <div className="approval-title">Approval required</div>
                            <div className="approval-caption">
                              Review this change before it is applied
                            </div>
                          </div>
                        </div>
                        <p className="approval-description">{decision.message}</p>
                        <div className="approval-actions">
                          <button
                            className="reject-button"
                            disabled={isBusy}
                            onClick={() =>
                              void handleDecision(decision.decisionId, false)
                            }
                            type="button"
                          >
                            Reject
                          </button>
                          <button
                            className="approve-button"
                            disabled={isBusy}
                            onClick={() =>
                              void handleDecision(decision.decisionId, true)
                            }
                            type="button"
                          >
                            {isBusy ? "Submitting…" : "Approve change"}
                          </button>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </div>

              {chatError && (
                <div className="inline-error" role="alert">
                  <span>{chatError}</span>
                  <button
                    onClick={() => setChatError(null)}
                    type="button"
                    aria-label="Dismiss error"
                  >
                    ×
                  </button>
                </div>
              )}

              <ChatComposer
                ref={composerRef}
                disabled={isBusy || pendingDecisions.length > 0}
                hasPendingApproval={pendingDecisions.length > 0}
                isBusy={isBusy}
                onSend={handleSubmit}
              />
              <div className="assistant-disclaimer">
                AI can make mistakes. Verify important sales decisions.
              </div>
            </section>
          </section>
        )}
      </main>
    </div>
  );
}

export default App;
