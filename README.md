# Vanessa – Voice AI Acquisitions Agent 

**Vanessa** is a simple, rule-based voice acquisitions assistant powered by Twilio.
She makes and receives phone calls, asks property owners about selling interest, gathers a few key details, and logs the outcome on a dashboard — all **without** any AI or external API calls.

## Features

* **Inbound & outbound calling** via Twilio Voice
* **Rule-based scripted conversation** (no OpenAI required)
* **Simple web dashboard** for viewing call results
* **Lead qualification** (interested / not interested / follow-up)
* **Configurable transfer** to a human acquisitions lead
* **Local testing** with ngrok tunnel

## Project Structure

```
vanessa-ai-agent/
├─ server.js                # Express server setup
├─ package.json             # Dependencies & scripts
├─ .env.example             # Environment variable template
├─ routes/
│  ├─ voice.js              # Twilio voice webhook routes
│  └─ dashboard.js          # REST endpoints for dashboard
├─ services/
│  ├─ callManager.js        # Call tracking & stats
│  └─ openai.js             # Rule-based conversation logic
├─ utils/
│  └─ logger.js             # Simple console logger
└─ public/
   └─ dashboard.html        # Web UI for monitoring & manual calls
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

Edit `.env` with your Twilio credentials:

```env
TWILIO_ACCOUNT_SID=ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
TWILIO_AUTH_TOKEN=your_auth_token_here
TWILIO_PHONE_NUMBER=+1XXXYYYZZZZ
TRANSFER_PHONE_NUMBER=+1AAA BBB CCCC
PORT=3000
BASE_URL=https://your-ngrok-url.ngrok-free.app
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

Enter a phone number → click **Start Call**
Watch the call connect and check logs in your terminal.

---

## Conversation Logic (Rule-Based)

Vanessa uses a simple keyword + stage system in `services/openai.js`:

| Stage | Vanessa’s Message                            | Expected Keywords    | Next Action      |
| ----- | -------------------------------------------- | -------------------- | ---------------- |
| 1     | “Hi, is this the homeowner?”                 | yes/no               | move to interest |
| 2     | “Would you consider selling your property?”  | yes / maybe / no     | qualify          |
| 3     | “Roughly what price range are you thinking?” | numeric / unsure     | record & move    |
| 4     | “When are you looking to sell?”              | soon / months / year | record & move    |
| 5     | “Does it need any work or updates?”          | yes/no               | record & wrap up |
| End   | Transfer or thank & hang up                  | —                    | —                |

All logic is local — no API calls or external models.


## Useful Commands

| Command       | Description                     |
| ------------- | ------------------------------- |
| `npm start`   | Run server normally             |
| `npm run dev` | Run with nodemon (auto-restart) |

---

## Troubleshooting

| Issue                           | Fix                                                  |
| ------------------------------- | ---------------------------------------------------- |
| No sound                        | Make sure Twilio webhook is correct and using `POST` |
| “trial account” message         | Twilio trial limitation; verify your number          |
| Inbound silent                  | ngrok URL not updated in `.env` or Twilio console    |
| Outbound works, inbound doesn’t | Webhook misconfigured or local server stopped        |
| “Cannot find module”            | Run `npm install` again                              |

---


##  License

MIT License © 2025
Created by Kritika Pandit

---
