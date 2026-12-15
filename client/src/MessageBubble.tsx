import { memo, useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import { Check, Copy } from "lucide-react";
import remarkGfm from "remark-gfm";

interface MessageBubbleProps {
  content: string;
  role: "assistant" | "user";
}

const MessageBubble = memo(function MessageBubble({
  content,
  role,
}: MessageBubbleProps) {
  const [copyStatus, setCopyStatus] = useState<"copied" | "failed" | null>(
    null,
  );
  const copyTimeoutRef = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (copyTimeoutRef.current !== null) {
        window.clearTimeout(copyTimeoutRef.current);
      }
    },
    [],
  );

  async function copyMessage() {
    try {
      await navigator.clipboard.writeText(content);
      setCopyStatus("copied");
    } catch {
      setCopyStatus("failed");
    }

    if (copyTimeoutRef.current !== null) {
      window.clearTimeout(copyTimeoutRef.current);
    }
    copyTimeoutRef.current = window.setTimeout(() => {
      setCopyStatus(null);
      copyTimeoutRef.current = null;
    }, 1400);
  }

  return (
    <article
      className={`message-row ${role === "user" ? "user-row" : ""}`}
    >
      {role === "assistant" && (
        <div className="message-avatar" aria-hidden="true">
          ✳
        </div>
      )}
      <div className="message-content">
        <div className="message-meta">
          {role === "user" ? "You" : "Sales assistant"}
        </div>
        <div className="message-bubble">
          <div className="message-bubble-actions">
            <button
              className="copy-message-button"
              onClick={() => void copyMessage()}
              type="button"
              aria-label={
                copyStatus === "copied"
                  ? "Copied"
                  : copyStatus === "failed"
                    ? "Copy failed"
                    : "Copy message"
              }
              title={
                copyStatus === "copied"
                  ? "Copied"
                  : copyStatus === "failed"
                    ? "Copy failed"
                    : "Copy"
              }
            >
              {copyStatus === "copied" ? (
                <Check aria-hidden="true" size={14} />
              ) : (
                <Copy aria-hidden="true" size={14} />
              )}
              <span>
                {copyStatus === "copied"
                  ? "Copied"
                  : copyStatus === "failed"
                    ? "Copy failed"
                    : "Copy"}
              </span>
            </button>
          </div>
          {role === "assistant" ? (
            <div className="markdown-content">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>
                {content}
              </ReactMarkdown>
            </div>
          ) : (
            <div className="user-message-text">{content}</div>
          )}
        </div>
      </div>
      {role === "user" && (
        <div className="message-avatar user-message-avatar" aria-hidden="true">
          You
        </div>
      )}
    </article>
  );
});

MessageBubble.displayName = "MessageBubble";

export default MessageBubble;
