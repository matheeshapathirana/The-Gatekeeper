# Design prototype

Figma file: [The Gatekeeper — Prototype](https://www.figma.com/design/rtSfaZbinXJWhLYMaYn7BO/The-Gatekeeper-%E2%80%94-Prototype)

Click-through flow: **Gatekeeper demo** (starts at 01 Login). Open the file and press Present.

## Pages

| Page | Contents | PNG export (1440×900) |
| --- | --- | --- |
| Screens | Detailed version, 10 screens (Login to Day report) | [`screens-detailed/`](screens-detailed) |
| Screens · Simple | Simplified version, 8 screens, wired as a click-through prototype | [`screens-simple/`](screens-simple) |

The PNGs are snapshots; the Figma file is the source of truth.

## Simplified screens

1. Login ("Clock in")
2. Register ("Print your staff badge")
3. Keycode (OTP)
4. Dashboard (week tiles and leaderboard)
5. Inbox (mail window, link hint, SAFE / REPORT PHISH)
6. Feedback (red flags after a report)
7. Ransomware (timed puzzle)
8. Day report

The Inbox SAFE button is not linked yet; there is no wrong-answer screen.

## Style

Cartoon office: 3px ink outlines (`#1B1B2F`), hard offset shadows with no blur, flat bright colours.

| Use | Font |
| --- | --- |
| Headings, buttons | Lilita One |
| Body | Nunito |
| URLs, codes | Space Mono |
| Handwritten notes | Caveat Bold |

## Setting

The game is set at a fictional company, Ravenmoor (`ravenmoor.com`).
