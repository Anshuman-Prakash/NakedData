import React, { forwardRef, useImperativeHandle, useLayoutEffect, useRef, useState } from "react";
import { ArrowUp } from "lucide-react";

const MAX_HEIGHT = 160;

const InputBar = forwardRef(function InputBar({ onSend, busy, placeholder }, ref) {
  const [value, setValue] = useState("");
  const areaRef = useRef(null);

  useImperativeHandle(ref, () => ({ focus: () => areaRef.current?.focus() }));

  useLayoutEffect(() => {
    const el = areaRef.current;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, MAX_HEIGHT)}px`;
  }, [value]);

  const send = () => {
    const question = value.trim();
    if (!question || busy) return;
    onSend(question);
    setValue("");
  };

  return (
    <div>
      <div className="flex items-end gap-2 rounded-lg border border-line-strong bg-panel p-1.5 pl-3 transition-colors focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/15">
        <textarea
          ref={areaRef}
          rows={1}
          value={value}
          placeholder={placeholder}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              send();
            }
          }}
          aria-label="Question"
          className="flex-1 resize-none bg-transparent py-1.5 text-[15px] leading-6 text-ink placeholder:text-faint focus:outline-none focus-visible:ring-0 focus-visible:ring-offset-0"
        />
        <button type="button" onClick={send} disabled={busy || !value.trim()} className="btn-primary h-8">
          Ask <ArrowUp size={14} strokeWidth={2.25} />
        </button>
      </div>
      <p className="mt-1.5 hidden text-[12px] text-faint sm:block">
        Enter to ask, Shift+Enter for a new line, / to jump here.
      </p>
    </div>
  );
});

export default InputBar;
