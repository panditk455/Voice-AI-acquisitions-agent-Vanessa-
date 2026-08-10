const db = require('./db');
const logger = require('../utils/logger');

// Cap how many completed calls we keep, so the database doesn't grow forever.
const MAX_STORED_CALLS = 1000;

function rowToCall(row) {
  if (!row) return undefined;

  const transcript = db
    .prepare('SELECT speaker, text, timestamp FROM transcripts WHERE callSid = ? ORDER BY id ASC')
    .all(row.callSid)
    .map(t => ({ ...t, timestamp: new Date(t.timestamp) }));

  return {
    callSid: row.callSid,
    phoneNumber: row.phoneNumber,
    startTime: new Date(row.startTime),
    endTime: row.endTime ? new Date(row.endTime) : undefined,
    duration: row.duration ?? undefined,
    status: row.status,
    qualified: !!row.qualified,
    intent: row.intent,
    endReason: row.endReason ?? undefined,
    details: JSON.parse(row.details),
    transcript
  };
}

class CallManager {
  createCall(callSid, phoneNumber) {
    db.prepare(
      `INSERT INTO calls (callSid, phoneNumber, startTime, status, qualified, intent, details)
       VALUES (?, ?, ?, 'active', 0, 'unknown', '{}')`
    ).run(callSid, phoneNumber, Date.now());

    logger.info(`Created call ${callSid} for ${phoneNumber}`);
    return this.getCall(callSid);
  }

  getCall(callSid) {
    const row = db.prepare('SELECT * FROM calls WHERE callSid = ?').get(callSid);
    return rowToCall(row);
  }

  addTranscript(callSid, speaker, text) {
    const exists = db.prepare('SELECT 1 FROM calls WHERE callSid = ?').get(callSid);
    if (!exists) return;

    db.prepare(
      'INSERT INTO transcripts (callSid, speaker, text, timestamp) VALUES (?, ?, ?, ?)'
    ).run(callSid, speaker, text, Date.now());
  }

  updateCallDetails(callSid, updates) {
    const row = db.prepare('SELECT details FROM calls WHERE callSid = ?').get(callSid);
    if (!row) return;

    const details = { ...JSON.parse(row.details), ...updates };
    db.prepare('UPDATE calls SET details = ? WHERE callSid = ?').run(JSON.stringify(details), callSid);
    logger.info(`Updated call ${callSid}`, updates);
  }

  markQualified(callSid, qualified, intent) {
    const result = db
      .prepare('UPDATE calls SET qualified = ?, intent = ? WHERE callSid = ?')
      .run(qualified ? 1 : 0, intent, callSid);

    if (result.changes) {
      logger.info(`Call ${callSid} marked as ${qualified ? 'qualified' : 'not qualified'} with intent: ${intent}`);
    }
  }

  endCall(callSid, reason) {
    const row = db.prepare('SELECT startTime FROM calls WHERE callSid = ?').get(callSid);
    if (!row) return undefined;

    const endTime = Date.now();
    const duration = Math.floor((endTime - row.startTime) / 1000);

    db.prepare(
      `UPDATE calls SET status = 'completed', endTime = ?, duration = ?, endReason = ? WHERE callSid = ?`
    ).run(endTime, duration, reason, callSid);

    logger.info(`Call ${callSid} ended: ${reason}. Duration: ${duration}s`);

    this.pruneOldResults();
    return this.getCall(callSid);
  }

  pruneOldResults() {
    const { count } = db.prepare(`SELECT COUNT(*) as count FROM calls WHERE status = 'completed'`).get();
    if (count <= MAX_STORED_CALLS) return;

    db.prepare(
      `DELETE FROM calls WHERE callSid IN (
         SELECT callSid FROM calls WHERE status = 'completed' ORDER BY startTime ASC LIMIT ?
       )`
    ).run(count - MAX_STORED_CALLS);
  }

  getAllResults() {
    return db
      .prepare(`SELECT * FROM calls WHERE status = 'completed' ORDER BY startTime DESC`)
      .all()
      .map(rowToCall);
  }

  getQualifiedLeads() {
    return db
      .prepare(`SELECT * FROM calls WHERE status = 'completed' AND qualified = 1 ORDER BY startTime DESC`)
      .all()
      .map(rowToCall);
  }
}

module.exports = new CallManager();
