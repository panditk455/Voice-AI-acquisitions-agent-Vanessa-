# Vanessa AI Agent - Complete Setup Guide

##  Prerequisites

1. **Node.js** (v16 or higher) - [Download here](https://nodejs.org/)
2. **Twilio Account** - [Sign up here](https://www.twilio.com/try-twilio)
3. **OpenAI API Key** - [Get one here](https://platform.openai.com/api-keys)
4. **ngrok** (for testing) - [Download here](https://ngrok.com/download)

## Step-by-Step Setup

### 1. Create Project Structure

```bash
mkdir vanessa-ai-agent
cd vanessa-ai-agent
mkdir routes services utils public
```

### 2. Create All Files

Copy all the code files I provided into their respective locations:
- `package.json` (root)
- `server.js` (root)
- `.env.example` (root)
- `routes/voice.js`
- `routes/dashboard.js`
- `services/callManager.js`
- `services/openai.js`
- `utils/logger.js`
- `public/dashboard.html`

### 3. Install Dependencies

```bash
npm install
```

### 4. Configure Environment Variables

Create a `.env` file (copy from `.env.example`):

```bash
cp .env.example .env
```

Edit `.env` with your actual credentials:

```env
# Get these from Twilio Console
TWILIO_ACCOUNT_SID=ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
TWILIO_AUTH_TOKEN=your_auth_token_here
TWILIO_PHONE_NUMBER=+1234567890

# Get from OpenAI
OPENAI_API_KEY=sk-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx

# Local setup
PORT=3000
BASE_URL=https://your-ngrok-url.ngrok.io

# Your acquisitions lead phone number
TRANSFER_PHONE_NUMBER=+1234567890
```

### 5. Get Your Twilio Credentials

#### A. Account SID and Auth Token
1. Log into [Twilio Console](https://console.twilio.com/)
2. Find your **Account SID** and **Auth Token** on the dashboard
3. Copy them to your `.env` file

#### B. Get a Phone Number
1. Go to Phone Numbers → [Buy a Number](https://console.twilio.com/us1/develop/phone-numbers/manage/search)
2. Search for a number with **Voice** capability
3. Purchase the number
4. Copy the number to your `.env` file as `TWILIO_PHONE_NUMBER`

### 6. Get OpenAI API Key

1. Go to [OpenAI API Keys](https://platform.openai.com/api-keys)
2. Create a new secret key
3. Copy it to your `.env` file as `OPENAI_API_KEY`
4. **Important:** Make sure you have credits in your OpenAI account

### 7. Start Your Server Locally

```bash
npm start
```

You should see:
```
[INFO] Vanessa AI Agent server running on port 3000
[INFO] Dashboard available at http://localhost:3000/dashboard.html
```

### 8. Expose Your Server with ngrok

In a **new terminal window**:

```bash
ngrok http 3000
```

You'll see output like:
```
Forwarding  https://abc123.ngrok.io -> http://localhost:3000
```

Copy the `https://` URL (e.g., `https://abc123.ngrok.io`)

### 9. Update Your .env with ngrok URL

Edit your `.env` file:
```env
BASE_URL=https://abc123.ngrok.io
```

**Restart your server** after updating:
```bash
# Stop the server (Ctrl+C) then:
npm start
```

### 10. Configure Twilio Webhooks

1. Go to [Twilio Phone Numbers](https://console.twilio.com/us1/develop/phone-numbers/manage/incoming)
2. Click on your purchased phone number
3. Scroll to **Voice Configuration**
4. Under "A CALL COMES IN":
   - Set to **Webhook**
   - URL: `https://your-ngrok-url.ngrok.io/voice/incoming`
   - HTTP: **POST**
5. Click **Save**

## 🧪 Testing Your Setup

### Option 1: Test Inbound Call
1. Call your Twilio number from your phone
2. Vanessa should answer and start the conversation
3. Watch the logs in your terminal

### Option 2: Test Outbound Call via Dashboard
1. Open `http://localhost:3000/dashboard.html` in your browser
2. Enter a phone number (your own for testing)
3. Click "Start Call"
4. You should receive a call from Vanessa

### Option 3: Test with cURL

```bash
curl -X POST http://localhost:3000/dashboard/make-call \
  -H "Content-Type: application/json" \
  -d '{"phoneNumber": "+1234567890"}'
```

## 📊 Using the Dashboard

Navigate to `http://localhost:3000/dashboard.html`

Features:
- **Stats**: View total calls, qualified leads, and conversion rate
- **Make Call**: Test single outbound calls
- **Batch Calling**: Call multiple numbers at once
- **Results**: View all call results with transcripts

## 🔧 Troubleshooting

### Issue: "Cannot find module"
**Solution:** Run `npm install` again

### Issue: Twilio webhook not working
**Solutions:**
- Verify ngrok is running
- Check your BASE_URL in `.env` matches ngrok URL
- Restart your server after changing `.env`
- Verify webhook URL in Twilio console is correct

### Issue: "OpenAI API error"
**Solutions:**
- Verify your API key is correct
- Check you have credits in OpenAI account
- Try using `gpt-3.5-turbo` instead of `gpt-4-turbo-preview` (edit in `services/openai.js`)

### Issue: Call connects but no speech
**Solutions:**
- Check microphone permissions
- Try calling from a different phone
- Check Twilio call logs in console

### Issue: ngrok URL expires
**Solution:** Free ngrok URLs change when you restart. Update:
1. Get new URL from ngrok
2. Update `.env` BASE_URL
3. Update Twilio webhook URL
4. Restart server

## 🚀 Production Deployment

For production, deploy to:
- **Heroku**: Easy setup with free tier
- **Railway**: Modern platform with simple deployment
- **Render**: Great for Node.js apps
- **DigitalOcean**: Full control with droplets

### Quick Heroku Deploy:

```bash
# Install Heroku CLI
# Then:
heroku create vanessa-ai-agent
heroku config:set TWILIO_ACCOUNT_SID=ACxxx...
heroku config:set TWILIO_AUTH_TOKEN=xxx...
heroku config:set TWILIO_PHONE_NUMBER=+1xxx...
heroku config:set OPENAI_API_KEY=sk-xxx...
heroku config:set TRANSFER_PHONE_NUMBER=+1xxx...
git push heroku main
```

Then update Twilio webhook to your Heroku URL: `https://your-app.herokuapp.com/voice/incoming`

## 📝 Important Notes

1. **Testing Costs**: Each call uses Twilio minutes (~$0.01-0.02/min) and OpenAI tokens (~$0.01-0.05/call)
2. **Rate Limits**: Free Twilio accounts have limitations. Upgrade for production use
3. **Privacy**: This demo stores data in memory. Use a database (MongoDB, PostgreSQL) for production
4. **Phone Numbers**: For batch calling, ensure numbers are opted-in to avoid spam violations
5. **Compliance**: Follow TCPA regulations for automated calling in the US

## 🎯 Next Steps

1. Test thoroughly with your own phone number
2. Adjust Vanessa's personality in `services/openai.js`
3. Add database integration for persistent storage
4. Implement proper lead notifications (email, SMS, Slack)
5. Add authentication to dashboard
6. Deploy to production

## 📞 Support

If you encounter issues:
1. Check server logs for errors
2. Check Twilio debugger: https://console.twilio.com/us1/monitor/logs/debugger
3. Verify all environment variables are set correctly

Good luck with your build! 🚀