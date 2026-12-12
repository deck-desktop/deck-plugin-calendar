# Changelog

## 1.2.0 (2026-12-12)

- A new look. A column at the left has the next meeting with its countdown and Join, the rest of today,
  a month to jump to any day, and your calendars, each of which can be hidden here. Day or Week from the
  bar. A meeting answered "maybe" has a dashed edge, a declined one is struck through, and times read
  in 24 hours throughout.
- An event's details open in a sheet at the right, with each guest's answer, your own, and Open in
  Google Calendar. Escape closes the sheet alone.
- Every Google account connected in Deck, not only the default one: each account's calendars are listed
  under it, and a meeting on two of them is shown once. Disconnecting an account removes its events.
  Needs a Deck that holds several accounts; on an older one it shows the one account, as before.
- Add a calendar by its secret iCal address (Google, Outlook, iCloud; `https://` or `webcal://`), from
  **Add by link** under the calendars, a dialog that says where each app keeps the link. Repeating events, moved or skipped occurrences and time zones are
  read as the calendar app does; a meeting link in the notes becomes **Join**. Works with no Google account.
  Asks for the **network** permission, to read the address.
- Squarer corners on its menus, dialogs and cards, matching Deck 1.24.0.
- Needs Deck 1.24.0.

## 1.1.1 (2026-10-30)

- A licence, this changelog, a README rewritten with a screenshot, and the permissions it uses
  declared. Built from its own lockfile.

## 1.1.0 (2026-10-18)

- The first version in Deck's plugin registry.
