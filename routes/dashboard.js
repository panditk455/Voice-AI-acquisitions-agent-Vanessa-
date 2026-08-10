const express = require('express');
const twilio = require('twilio');
const callManager = require('../services/callManager');
const logger = require('../utils/logger');

const router = express.Router();

const twilioClient = twilio(
  process.env.TWILIO_ACCOUNT_SID,
  process.env.TWILIO_AUTH_TOKEN
);

// These endpoints expose caller PII and can spend money on Twilio's dime (make-call,
// batch-call), so require a shared-secret API key rather than being open to anyone
// who reaches the server.
function requireApiKey(req, res, next) {
  const configuredKey = process.env.DASHBOARD_API_KEY;

  if (!configuredKey) {
    logger.error('DASHBOARD_API_KEY is not set; refusing dashboard request');
    return res.status(503).json({ success: false, error: 'Dashboard API key is not configured on the server' });
  }

  if (req.header('x-api-key') !== configuredKey) {
    return res.status(401).json({ success: false, error: 'Invalid or missing API key' });
  }

  next();
}

router.use(requireApiKey);

// Get all call results
router.get('/results', (req, res) => {
  try {
    const results = callManager.getAllResults();
    res.json({
      success: true,
      total: results.length,
      qualified: results.filter(r => r.qualified).length,
      results
    });
  } catch (error) {
    logger.error('Error fetching results', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Get qualified leads only
router.get('/leads', (req, res) => {
  try {
    const leads = callManager.getQualifiedLeads();
    res.json({
      success: true,
      count: leads.length,
      leads
    });
  } catch (error) {
    logger.error('Error fetching leads', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Make an outbound call
router.post('/make-call', async (req, res) => {
  const { phoneNumber } = req.body;

  if (!phoneNumber) {
    return res.status(400).json({ success: false, error: 'Phone number required' });
  }

  try {
    const call = await twilioClient.calls.create({
      to: phoneNumber,
      from: process.env.TWILIO_PHONE_NUMBER,
      url: `${process.env.BASE_URL}/voice/incoming`,
      statusCallback: `${process.env.BASE_URL}/voice/status`,
      statusCallbackMethod: 'POST',
      statusCallbackEvent: ['initiated', 'ringing', 'answered', 'completed']
    });

    logger.info(`Initiated call to ${phoneNumber}`, { callSid: call.sid });

    res.json({
      success: true,
      callSid: call.sid,
      status: call.status
    });
  } catch (error) {
    logger.error('Error making call', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Batch call multiple numbers
router.post('/batch-call', async (req, res) => {
  const { phoneNumbers } = req.body;

  if (!phoneNumbers || !Array.isArray(phoneNumbers)) {
    return res.status(400).json({ success: false, error: 'Phone numbers array required' });
  }

  try {
    const calls = [];
    
    for (const phoneNumber of phoneNumbers) {
      try {
        const call = await twilioClient.calls.create({
          to: phoneNumber,
          from: process.env.TWILIO_PHONE_NUMBER,
          url: `${process.env.BASE_URL}/voice/incoming`,
          statusCallback: `${process.env.BASE_URL}/voice/status`,
          statusCallbackMethod: 'POST'
        });
        
        calls.push({ phoneNumber, callSid: call.sid, status: 'initiated' });
        
        // Add delay between calls to avoid rate limits
        await new Promise(resolve => setTimeout(resolve, 1000));
      } catch (error) {
        calls.push({ phoneNumber, error: error.message, status: 'failed' });
      }
    }

    res.json({
      success: true,
      total: phoneNumbers.length,
      initiated: calls.filter(c => c.status === 'initiated').length,
      calls
    });
  } catch (error) {
    logger.error('Error in batch call', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

module.exports = router;