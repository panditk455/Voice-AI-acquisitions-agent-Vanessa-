const express = require('express');
const twilio = require('twilio');
const VoiceResponse = twilio.twiml.VoiceResponse;
const callManager = require('../services/callManager');
const aiService = require('../services/claude');
const logger = require('../utils/logger');

const router = express.Router();

// Reject requests that don't carry a valid Twilio signature, so this webhook can't be
// driven by arbitrary callers who find the URL. Only disable for local curl testing.
const validateTwilioSignature = process.env.VALIDATE_TWILIO_SIGNATURE !== 'false';
router.use(twilio.webhook({ validate: validateTwilioSignature }));

// Initial call webhook - Twilio hits this when call connects
router.post('/incoming', async (req, res) => {
  const { CallSid, To, From } = req.body;
  const twiml = new VoiceResponse();

  try {
    // Create call record
    callManager.createCall(CallSid, To || From);

    // Vanessa's opening line
    const greeting = "Hi! This is Vanessa calling from Homestead Acquisitions. " +
                    "Is this a good time to chat for just a minute about your property?";

    callManager.addTranscript(CallSid, 'vanessa', greeting);

    // Use Gather to collect speech input
    const gather = twiml.gather({
      input: 'speech',
      action: '/voice/process',
      method: 'POST',
      speechTimeout: 'auto',
      speechModel: 'phone_call',
      enhanced: true
    });

    gather.say({ voice: 'Polly.Joanna' }, greeting);

    // If no input, redirect to handle timeout
    twiml.redirect('/voice/timeout');

    res.type('text/xml');
    res.send(twiml.toString());

  } catch (error) {
    logger.error('Error in incoming call handler', error);
    twiml.say("I'm sorry, we're experiencing technical difficulties. Goodbye.");
    twiml.hangup();
    res.type('text/xml');
    res.send(twiml.toString());
  }
});

// Process speech input
router.post('/process', async (req, res) => {
  const { CallSid, SpeechResult } = req.body;
  const twiml = new VoiceResponse();

  try {
    const call = callManager.getCall(CallSid);

    if (!call) {
      twiml.say("I'm sorry, something went wrong. Goodbye.");
      twiml.hangup();
      res.type('text/xml');
      return res.send(twiml.toString());
    }

    // Add user's response to transcript
    callManager.addTranscript(CallSid, 'user', SpeechResult);
    logger.info(`User said: "${SpeechResult}"`);

    // Check call duration (soft limit at 150 seconds, hard limit at 180)
    const duration = Math.floor((Date.now() - call.startTime) / 1000);

    if (duration > 180) {
      const closing = "I appreciate your time. Let me have someone call you back to continue this conversation. Have a great day!";
      twiml.say({ voice: 'Polly.Joanna' }, closing);
      twiml.hangup();
      callManager.endCall(CallSid, 'timeout');
      res.type('text/xml');
      return res.send(twiml.toString());
    }

    // Ask Claude for the next reply plus any structured intent/details it can now infer,
    // via tool use (record_lead_details / classify_call_outcome). See services/claude.js.
    const updatedCall = callManager.getCall(CallSid);
    const turn = await aiService.processTurn(updatedCall.transcript);

    if (Object.keys(turn.details).length > 0) {
      callManager.updateCallDetails(CallSid, turn.details);
    }
    if (turn.intent) {
      callManager.markQualified(CallSid, !!turn.qualified, turn.intent);
    }

    // Handle do not call requests immediately
    if (turn.intent === 'do_not_call') {
      const response = "I completely understand. I'll make sure we remove your number from our list right away. Have a great day!";
      twiml.say({ voice: 'Polly.Joanna' }, response);
      twiml.hangup();
      callManager.endCall(CallSid, 'do_not_call');
      res.type('text/xml');
      return res.send(twiml.toString());
    }

    // Handle not interested
    if (turn.intent === 'not_interested') {
      const response = "No problem at all! If anything changes down the road, feel free to reach out. Have a wonderful day!";
      twiml.say({ voice: 'Polly.Joanna' }, response);
      twiml.hangup();
      callManager.endCall(CallSid, 'not_interested');
      res.type('text/xml');
      return res.send(twiml.toString());
    }

    callManager.addTranscript(CallSid, 'vanessa', turn.reply);

    // Check if qualified for transfer - require a few exchanges first so we don't
    // transfer on a single premature "yes".
    const userTurns = updatedCall.transcript.filter(t => t.speaker === 'user').length;
    const readyToTransfer = turn.qualified && turn.intent === 'interested' && userTurns >= 3;

    if (readyToTransfer && process.env.TRANSFER_PHONE_NUMBER) {
      const transferMsg = "Great! Let me connect you with my colleague who can discuss the details and give you a fair offer. One moment please.";
      twiml.say({ voice: 'Polly.Joanna' }, transferMsg);

      twiml.dial({
        timeout: 30,
        action: '/voice/transfer-complete'
      }, process.env.TRANSFER_PHONE_NUMBER);

      res.type('text/xml');
      return res.send(twiml.toString());
    }

    // Continue conversation
    const gather = twiml.gather({
      input: 'speech',
      action: '/voice/process',
      method: 'POST',
      speechTimeout: 'auto',
      speechModel: 'phone_call',
      enhanced: true
    });

    gather.say({ voice: 'Polly.Joanna' }, turn.reply);

    twiml.redirect('/voice/timeout');

    res.type('text/xml');
    res.send(twiml.toString());

  } catch (error) {
    logger.error('Error processing speech', error);
    twiml.say("I apologize, I'm having trouble hearing you. Let me have someone call you back.");
    twiml.hangup();
    res.type('text/xml');
    res.send(twiml.toString());
  }
});

// Handle timeouts (no speech detected)
router.post('/timeout', (req, res) => {
  const { CallSid } = req.body;
  const twiml = new VoiceResponse();

  const call = callManager.getCall(CallSid);
  if (call) {
    twiml.say({ voice: 'Polly.Joanna' },
      "I'm sorry, I didn't catch that. Let me have someone give you a call back. Have a great day!");
    twiml.hangup();
    callManager.endCall(CallSid, 'no_response');
  } else {
    twiml.hangup();
  }

  res.type('text/xml');
  res.send(twiml.toString());
});

// Handle transfer completion
router.post('/transfer-complete', (req, res) => {
  const { CallSid, DialCallStatus } = req.body;
  const twiml = new VoiceResponse();

  if (DialCallStatus === 'completed') {
    callManager.endCall(CallSid, 'transferred_successfully');
  } else {
    twiml.say({ voice: 'Polly.Joanna' },
      "I'm sorry, my colleague isn't available right now. We'll call you back shortly. Thank you!");
    callManager.endCall(CallSid, 'transfer_failed');
  }

  twiml.hangup();
  res.type('text/xml');
  res.send(twiml.toString());
});

// Status callback (optional - for call tracking)
router.post('/status', (req, res) => {
  const { CallSid, CallStatus } = req.body;
  logger.info(`Call ${CallSid} status: ${CallStatus}`);
  res.sendStatus(200);
});

module.exports = router;
