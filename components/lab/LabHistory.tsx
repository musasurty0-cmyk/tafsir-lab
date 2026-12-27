"use client";

/** Past chats on this device, newest first. */
import { useState } from "react";
import { Trash2 } from "lucide-react";
import { chatTitle, type Chat } from "@/lib/lab-history";

const DAY = 86_400_000;
function groupOf(at: number): string {
  const midnight = new Date().setHours(0, 0, 0, 0);
  return at >= midnight ? "Today" : at >= midnight - DAY ? "Yesterday" : at >= midnight - 7 * DAY ? "This week" : "Older";
}

export default function LabHistory({ chats, current, onOpen, onDelete }: {
  chats: Chat[]; current: string; onOpen: (c: Chat) => void; onDelete: (id: string) => void;
}) {
  const [asking, setAsking] = useState<string | null>(null);
  if (!chats.length) return <p className="lab-hist-none">Your chats will be listed here. They are kept on this device only.</p>;
  const groups = [...new Set(chats.map((c) => groupOf(c.at)))];
  return (
    <nav className="lab-hist" aria-label="Past chats">
      {groups.map((g) => (
        <section key={g}>
          <h3>{g}</h3>
          <ul>
            {chats.filter((c) => groupOf(c.at) === g).map((c) => (
              <li key={c.id} data-on={c.id === current || undefined}>
                <button type="button" className="lab-hist-open" onClick={() => onOpen(c)}
                        aria-current={c.id === current || undefined} title={chatTitle(c)}>
                  <span dir="auto">{chatTitle(c)}</span>
                  {c.place && <small>{c.place}</small>}
                </button>
                {asking === c.id ? (
                  <button type="button" className="lab-hist-sure" autoFocus onBlur={() => setAsking(null)}
                          onClick={() => { setAsking(null); onDelete(c.id); }}>Delete</button>
                ) : (
                  <button type="button" className="lab-hist-del" onClick={() => setAsking(c.id)}
                          aria-label={`Delete “${chatTitle(c)}”`} title="Delete chat"><Trash2 size={15} aria-hidden /></button>
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </nav>
  );
}
