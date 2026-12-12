import React, { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { Wordmark } from "./Sidebar";

const SLOW_AFTER_SECONDS = 4;

export default function ConnectingScreen() {
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-6 text-center">
      <Wordmark />
      <div className="mt-6 flex items-center gap-2 text-[13px] text-muted">
        <Loader2 size={14} className="animate-spin" />
        Connecting to the server
      </div>
      {seconds >= SLOW_AFTER_SECONDS && (
        <p className="mt-2 max-w-sm text-[13px] text-faint">
          The server runs on a free plan and sleeps when idle. Waking it takes up to a minute ({seconds}s so far).
        </p>
      )}
    </div>
  );
}
