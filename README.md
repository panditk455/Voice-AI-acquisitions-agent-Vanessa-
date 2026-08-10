# Vanessa – Voice AI Acquisitions Agent 

**Vanessa** is a voice acquisitions agent powered by Twilio Voice and Claude.
She makes and receives phone calls, has a live conversation with property owners about selling interest, uses Claude tool use to classify intent and extract structured lead details as the call happens, and logs the outcome to a SQLite-backed dashboard.

## Features

* **Inbound & outbound calling** via Twilio Voice
* **Claude-driven conversation** with tool use for intent classification (`classify_call_outcome`) and structured detail extraction (`record_lead_details`) — see [services/claude.js](services/claude.js)
* **Twilio webhook signature validation** on every voice route
* **API-key-protected dashboard** for viewing call results and placing calls
* **SQLite persistence** for call history and leads (survives restarts)
* **Lead qualification** (interested / not interested / considering / do-not-call)
* **Configurable transfer** to a human acquisitions lead
* **Local testing** with ngrok tunnel

## Project Structure

```
vanessa-ai-agent/
├─ server.js                # Express server setup
├─ package.json             # Dependencies & scripts
├─ .env.example             # Environment variable template
├─ routes/
│  ├─ voice.js              # Twilio voice webhook routes (signature-validated)
│  └─ dashboard.js          # API-key-protected REST endpoints for the dashboard
├─ services/
│  ├─ callManager.js        # SQLite-backed call tracking & stats
│  ├─ db.js                 # SQLite connection & schema
│  └─ claude.js             # Claude conversation logic + tool use
├─ utils/
│  └─ logger.js             # Simple console logger
├─ data/                    # SQLite database file (created automatically, gitignored)
└─ public/
   └─ dashboard.html        # Web UI for monitoring & manual calls (API-key gated)
```

---

## Setup Guide

### 1️ Prerequisites

* **Node.js** v16 or newer
* **Twilio account** (with a Voice-capable number)
* **ngrok** for local testing


### 2️ Clone & Install

```bash
git clone https://github.com/panditk/Voice-AI-acquisitions-agent-Vanessa-.git
cd Voice-AI-acquisitions-agent-Vanessa-
npm install
```

### Create Environment File

Copy the example:

```bash
cp .env.example .env
```

Edit `.env` with your Twilio and Anthropic credentials:

```env
TWILIO_ACCOUNT_SID=ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
TWILIO_AUTH_TOKEN=your_auth_token_here
TWILIO_PHONE_NUMBER=+1XXXYYYZZZZ
TRANSFER_PHONE_NUMBER=+1AAABBBCCCC
PORT=3000
BASE_URL=https://your-ngrok-url.ngrok-free.app

# Required — Vanessa's conversation, intent classification, and detail extraction
# all run through Claude tool use. Get a key at https://console.anthropic.com/
ANTHROPIC_API_KEY=sk-ant-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
CLAUDE_MODEL=claude-haiku-4-5-20251001

# Required to use the dashboard. Generate with: openssl rand -hex 32
DASHBOARD_API_KEY=change_me_to_a_long_random_string

# Set to "false" only for local curl testing without a real Twilio signature.
VALIDATE_TWILIO_SIGNATURE=true

DB_PATH=./data/vanessa.db
```

---

### Start the Server

```bash
npm start
```

You’ll see:

```
[INFO] Vanessa AI Agent server running on port 3000
[INFO] Dashboard available at http://localhost:3000/dashboard.html
```


###  Expose with ngrok

In a **new terminal window**:

```bash
ngrok http 3000
```

Copy the public `https://` URL (e.g. `https://abc123.ngrok-free.app`)
Update `.env` → `BASE_URL=https://abc123.ngrok-free.app`
Then restart the server:

```bash
npm start
```

---

### Configure Twilio Webhook

1. Open: [Twilio Phone Numbers → Active Numbers](https://console.twilio.com/us1/develop/phone-numbers/manage/incoming)
2. Select your number
3. Scroll to **Voice Configuration**
4. Under **“A CALL COMES IN”**

   * Choose **Webhook**
   * URL: `https://your-ngrok-url.ngrok-free.app/voice/incoming`
   * Method: **POST**
5. Click **Save**

---

## Testing

### Inbound

Call your Twilio number from your phone — Vanessa should answer, follow her script, and log the result.

### Outbound

Open the dashboard:

```
http://localhost:3000/dashboard.html
```

You'll be prompted for the `DASHBOARD_API_KEY` you set in `.env` — this is required for every dashboard action, since these endpoints can place billed calls and expose caller data.

Enter a phone number → click **Start Call**
Watch the call connect and check logs in your terminal.

---

## Conversation Logic (Claude Tool Use)

Vanessa's replies come from a Claude call in `services/claude.js` on every turn, seeded with the full conversation transcript and a system prompt describing her persona and goals. Claude drives the conversation with natural replies and, when appropriate, calls one or both of these tools in the same turn:

| Tool | Purpose |
| ---- | ------- |
| `record_lead_details` | Records price expectation, timing, condition, or motivation as soon as the caller mentions it |
| `classify_call_outcome` | Classifies current intent (`do_not_call` / `not_interested` / `considering` / `interested` / `unknown`) and whether the caller is a qualified lead |

`routes/voice.js` reads these tool calls each turn to decide whether to end the call (do-not-call / not interested), transfer to a human (`qualified` + `interested` + at least a few exchanges), or continue the conversation with Claude's spoken reply. There's no fixed script or turn-counting — the model reasons over the whole transcript each time, so unexpected turns (interruptions, rambling answers, timeouts) don't derail it.


## Useful Commands

| Command       | Description                     |
| ------------- | ------------------------------- |
| `npm start`   | Run server normally             |
| `npm run dev` | Run with nodemon (auto-restart) |

---

## Troubleshooting

| Issue                                          | Fix                                                                                |
| ----------------------------------------------- | ------------------------------------------------------------------------------------ |
| No sound                                       | Make sure Twilio webhook is correct and using `POST`                              |
| “trial account” message                       | Twilio trial limitation; verify your number                                       |
| Inbound silent                                 | ngrok URL not updated in `.env` or Twilio console                                 |
| Outbound works, inbound doesn’t                | Webhook misconfigured or local server stopped                                     |
| “Cannot find module”                           | Run `npm install` again                                                           |
| `400 No signature header error` on `/voice/*`  | Requests must come from Twilio (or set `VALIDATE_TWILIO_SIGNATURE=false` locally) |
| `401` from `/dashboard/*`                      | Missing/wrong `x-api-key` — clear the dashboard's saved key and re-enter it        |
| `503` from `/dashboard/*`                      | `DASHBOARD_API_KEY` isn't set in `.env`                                           |

## Security Notes

* `/voice/*` webhooks validate the Twilio request signature by default — keep `BASE_URL` accurate and reachable over HTTPS in production (ngrok is fine for local testing).
* `/dashboard/*` requires a `DASHBOARD_API_KEY` sent as the `x-api-key` header — the dashboard prompts for it and stores it in `sessionStorage`. Treat it like a password; rotate it if it leaks.
* Call data (transcripts, phone numbers) lives in a local SQLite file (`DB_PATH`, gitignored) — the most recent 1000 completed calls are kept, older ones are pruned automatically.

---


##  License

MIT License © 2025
Created by Kritika Pandit

---
