"use client";

import { FormEvent, useState } from "react";
import type { UiStrings } from "@/lib/ui-strings";

export function ContactForm({ s }: { s: UiStrings }) {
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const email = String(data.get("email") || "");
    const message = String(data.get("message") || "");
    if (message.trim().length < 10) {
      setStatus(s.messageTooShort);
      return;
    }
    setBusy(true);
    setStatus(s.sendingMessage);
    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: String(data.get("name") || ""),
          email,
          message,
          calendarCode: String(data.get("calendarCode") || ""),
        }),
      });
      const result = await response.json();
      setStatus(result.message || (response.ok ? s.messageSent : s.messageFailed));
      if (response.ok) form.reset();
    } catch {
      setStatus(s.messageFailed);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="tool-card contact-form" data-shipsite-contact data-tool="contact-message" data-tool-input="contact-body" onSubmit={submit}>
      <label>
        {s.nameOptional}
        <input name="name" autoComplete="name" />
      </label>
      <label>
        {s.emailLabel}
        <input type="email" name="email" required autoComplete="email" placeholder={s.emailPlaceholder} />
      </label>
      <label>
        {s.messageLabel}
        <textarea name="message" required minLength={10} rows={7} placeholder={s.messagePlaceholder} />
      </label>
      <label>
        {s.calendarCodeOptional}
        <input name="calendarCode" />
      </label>
      <button className="button button-primary" type="submit" aria-busy={busy} aria-disabled={busy}>
        {busy ? s.sendingMessage : s.sendMessage}
      </button>
      <p data-shipsite-status data-tool-output="contact-message" role="status" aria-live="polite">{status}</p>
    </form>
  );
}
