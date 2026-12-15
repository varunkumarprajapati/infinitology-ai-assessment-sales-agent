import { forwardRef, memo, useImperativeHandle, useState } from "react";
import type { FormEvent, KeyboardEvent } from "react";
import { Send } from "lucide-react";
import TextareaAutosize from "react-textarea-autosize";

export interface ChatComposerHandle {
  clear(): void;
  setInput(value: string): void;
}

interface ChatComposerProps {
  disabled: boolean;
  hasPendingApproval: boolean;
  isBusy: boolean;
  onSend: (message: string) => void;
}

const ChatComposer = memo(
  forwardRef<ChatComposerHandle, ChatComposerProps>(function ChatComposer(
    { disabled, hasPendingApproval, isBusy, onSend },
    ref,
  ) {
    const [input, setInput] = useState("");

    useImperativeHandle(
      ref,
      () => ({
        clear: () => setInput(""),
        setInput,
      }),
      [],
    );

    function handleSubmit(event: FormEvent<HTMLFormElement>) {
      event.preventDefault();
      const message = input.trim();
      if (!message || disabled) return;

      setInput("");
      onSend(message);
    }

    function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
      if (event.key === "Enter" && !event.shiftKey) {
        event.preventDefault();
        event.currentTarget.form?.requestSubmit();
      }
    }

    return (
      <form className="composer" onSubmit={handleSubmit}>
        <label className="visually-hidden" htmlFor="chat-message">
          Ask the sales assistant
        </label>
        <TextareaAutosize
          id="chat-message"
          onChange={(event) => setInput(event.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={
            hasPendingApproval
              ? "Resolve the pending approval to continue…"
              : "Ask anything about your sales pipeline…"
          }
          minRows={1}
          maxRows={6}
          value={input}
          disabled={disabled}
        />
        <button
          className="send-button"
          disabled={!input.trim() || disabled}
          type="submit"
          aria-label={isBusy ? "Sending message" : "Send message"}
        >
          <Send aria-hidden="true" size={16} />
          <span>Send</span>
        </button>
      </form>
    );
  }),
);

ChatComposer.displayName = "ChatComposer";

export default ChatComposer;
