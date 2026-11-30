/**
 * Small TeamSpeak-style status icons for the channel tree, drawn inline so they follow the theme.
 * Shapes follow the TeamSpeak client (speech-bubble channels, round client "bulbs"); talking uses the Tretu accent.
 */
import { HeadphoneOff, MicOff, Moon } from "lucide-react";

import { cn } from "@/lib/utils";
import type { TsViewerClient } from "@/lib/teamspeak/viewer-tree";

export function TsServerIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden className={cn("size-4 shrink-0", className)}>
      <rect x="1.5" y="2" width="13" height="5" rx="1.5" className="fill-[var(--tretu-accent)]" />
      <rect x="1.5" y="9" width="13" height="5" rx="1.5" className="fill-[var(--tretu-accent)] opacity-70" />
      <circle cx="4.5" cy="4.5" r="1" className="fill-white" />
      <circle cx="4.5" cy="11.5" r="1" className="fill-white" />
      <rect x="7" y="4" width="5" height="1" rx=".5" className="fill-white/80" />
      <rect x="7" y="11" width="5" height="1" rx=".5" className="fill-white/80" />
    </svg>
  );
}

export type ChannelState = "open" | "full" | "password";

const CHANNEL_FILL: Record<ChannelState, string> = {
  open: "fill-emerald-500 dark:fill-emerald-400",
  full: "fill-red-500 dark:fill-red-400",
  password: "fill-amber-500 dark:fill-amber-400",
};

export function TsChannelIcon({ state, className }: { state: ChannelState; className?: string }) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden className={cn("size-4 shrink-0", className)}>
      <path
        d="M3 2.5h10A1.5 1.5 0 0 1 14.5 4v6A1.5 1.5 0 0 1 13 11.5H7.2L4.3 14a.4.4 0 0 1-.66-.3V11.5H3A1.5 1.5 0 0 1 1.5 10V4A1.5 1.5 0 0 1 3 2.5Z"
        className={CHANNEL_FILL[state]}
      />
      <path d="M4.5 5.5h7M4.5 8h4.5" className="stroke-white/85" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  );
}

export function TsClientIcon({ client, className }: { client: TsViewerClient; className?: string }) {
  const box = cn("size-4 shrink-0", className);
  if (client.away) return <Moon aria-hidden className={cn(box, "fill-sky-400/25 text-sky-500 dark:text-sky-400")} strokeWidth={2} />;
  if (client.outputMuted) return <HeadphoneOff aria-hidden className={cn(box, "text-red-500")} strokeWidth={2.2} />;
  if (client.inputMuted) return <MicOff aria-hidden className={cn(box, "text-red-500")} strokeWidth={2.2} />;

  return (
    <svg viewBox="0 0 16 16" aria-hidden className={box}>
      {client.talking ? <circle cx="8" cy="8" r="7.5" className="fill-[var(--tretu-accent)] opacity-25 motion-safe:animate-pulse" /> : null}
      <circle
        cx="8"
        cy="8"
        r={client.talking ? 5.5 : 5}
        className={
          client.talking
            ? "fill-[var(--tretu-accent)]"
            : "fill-slate-400 dark:fill-slate-500"
        }
      />
      {client.channelCommander ? (
        <circle cx="8" cy="8" r="6.6" fill="none" className="stroke-[var(--tretu-accent)]" strokeWidth="1.3" />
      ) : null}
      <circle cx="6.3" cy="6.2" r="1.6" className="fill-white/55" />
    </svg>
  );
}
