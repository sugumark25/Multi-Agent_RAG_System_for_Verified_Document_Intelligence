import { useState } from "react";
import { SendHorizonal } from "lucide-react";

export default function ChatInput({ onSend, disabled }) {
  const [value, setValue] = useState("");

  const submit = (e) => {
    e.preventDefault();
    const trimmed = value.trim();
    if (!trimmed || disabled) return;
    onSend(trimmed);
    setValue("");
  };

  return (
    <form
      onSubmit={submit}
      className="flex items-end gap-3 bg-ink-100 border border-brass/20 rounded-sm p-2.5"
    >
      <textarea
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey) {
            submit(e);
          }
        }}
        rows={1}
        placeholder="Ask a question about your documents…"
        className="flex-1 bg-transparent resize-none outline-none text-sm text-paper placeholder:text-paper/35 max-h-32 py-2 px-2"
      />
      <button
        type="submit"
        disabled={disabled || !value.trim()}
        className="w-9 h-9 shrink-0 flex items-center justify-center rounded-sm bg-brass text-ink disabled:opacity-30 disabled:cursor-not-allowed hover:bg-brass/90 transition-colors"
      >
        <SendHorizonal size={16} />
      </button>
    </form>
  );
}