const logger = require('../utils/logger');

// In-memory storage for call states (use a database in production)
const calls = new Map();
const callResults = [];

class CallManager {
  createCall(callSid, phoneNumber) {
    const call = {
      callSid,
      phoneNumber,
      startTime: new Date(),
      transcript: [],
      status: 'active',
      qualified: false,
      intent: 'unknown',
      details: {}
    };
    calls.set(callSid, call);
    logger.info(`Created call ${callSid} for ${phoneNumber}`);
    return call;
  }

  getCall(callSid) {
    return calls.get(callSid);
  }

  addTranscript(callSid, speaker, text) {
    const call = calls.get(callSid);
    if (call) {
      call.transcript.push({
        speaker,
        text,
        timestamp: new Date()
      });
    }
  }

  updateCallDetails(callSid, updates) {
    const call = calls.get(callSid);
    if (call) {
      Object.assign(call.details, updates);
      logger.info(`Updated call ${callSid}`, updates);
    }
  }

  markQualified(callSid, qualified, intent) {
    const call = calls.get(callSid);
    if (call) {
      call.qualified = qualified;
      call.intent = intent;
      logger.info(`Call ${callSid} marked as ${qualified ? 'qualified' : 'not qualified'} with intent: ${intent}`);
    }
  }

  endCall(callSid, reason) {
    const call = calls.get(callSid);
    if (call) {
      call.endTime = new Date();
      call.duration = Math.floor((call.endTime - call.startTime) / 1000);
      call.status = 'completed';
      call.endReason = reason;
      
      // Move to results
      callResults.push(call);
      calls.delete(callSid);
      
      logger.info(`Call ${callSid} ended: ${reason}. Duration: ${call.duration}s`);
      return call;
    }
  }

  getAllResults() {
    return callResults.sort((a, b) => b.startTime - a.startTime);
  }

  getQualifiedLeads() {
    return callResults.filter(call => call.qualified);
  }
}

module.exports = new CallManager();