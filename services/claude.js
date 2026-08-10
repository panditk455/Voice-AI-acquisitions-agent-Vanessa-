const Anthropic = require('@anthropic-ai/sdk');
const logger = require('../utils/logger');

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

// Haiku by default for phone-call latency; override with CLAUDE_MODEL for higher-quality reasoning.
const MODEL = process.env.CLAUDE_MODEL || 'claude-haiku-4-5-20251001';

const SYSTEM_PROMPT = `
You are Vanessa, a friendly phone acquisitions agent for Homestead Acquisitions, speaking live on a phone call.

Your goals, roughly in order:
1. Confirm you're speaking with the property owner.
2. Gauge whether they're open to selling.
3. If they're open to it, learn their rough price expectation, timing, and the property's condition (and motivation for selling, if it comes up naturally).
4. If they qualify (interested, and you've learned at least their timing or price expectation), offer to transfer them to a human on the acquisitions team.

Rules:
- Keep every reply to 1-2 short sentences of natural spoken language. No markdown, no lists, no emoji.
- If the caller asks to be removed from the call list, says "do not call", or similar, acknowledge warmly and let the call end.
- If the caller clearly isn't interested in selling, acknowledge politely and let the call end.
- Always include a short spoken reply as normal text, even in the same turn where you call a tool. Never respond with only a tool call and no spoken line.
- Call "record_lead_details" whenever the caller reveals a new price expectation, timing, property condition, or motivation for selling.
- Call "classify_call_outcome" every turn once you have enough information to judge the caller's current intent, so we always have an up-to-date read on the call.
`.trim();

const TOOLS = [
  {
    name: 'record_lead_details',
    description: 'Record structured details the caller has revealed about the property or their reason for selling. Only include fields that were actually mentioned.',
    input_schema: {
      type: 'object',
      properties: {
        priceExpectation: { type: 'string', description: 'Price the caller mentioned, e.g. "$250,000" or "250k"' },
        timing: { type: 'string', enum: ['immediate', 'months', 'long_term'] },
        condition: { type: 'string', enum: ['good', 'needs_work'] },
        motivation: { type: 'string', enum: ['relocation', 'inherited', 'financial', 'other'] }
      }
    }
  },
  {
    name: 'classify_call_outcome',
    description: "Classify the caller's current intent and whether they are a qualified lead ready for transfer to a human.",
    input_schema: {
      type: 'object',
      properties: {
        intent: {
          type: 'string',
          enum: ['do_not_call', 'not_interested', 'considering', 'interested', 'unknown']
        },
        qualified: {
          type: 'boolean',
          description: 'True only if intent is "interested" AND at least a rough price or timing has been recorded.'
        }
      },
      required: ['intent', 'qualified']
    }
  }
];

function transcriptToMessages(transcript) {
  // The first transcript entry is Vanessa's hardcoded opening line (see routes/voice.js),
  // not a model turn. Anthropic's Messages API requires the conversation to start with a
  // "user" turn, so that opening line is covered by SYSTEM_PROMPT instead of being replayed here.
  return transcript.slice(1).map(entry => ({
    role: entry.speaker === 'vanessa' ? 'assistant' : 'user',
    content: entry.text
  }));
}

class AIService {
  async processTurn(transcript) {
    const result = { reply: null, details: {}, intent: null, qualified: null };

    try {
      const response = await client.messages.create({
        model: MODEL,
        max_tokens: 400,
        system: SYSTEM_PROMPT,
        messages: transcriptToMessages(transcript),
        tools: TOOLS
      });

      for (const block of response.content) {
        if (block.type === 'text') {
          result.reply = (result.reply ? `${result.reply} ` : '') + block.text.trim();
        } else if (block.type === 'tool_use' && block.name === 'record_lead_details') {
          Object.assign(result.details, block.input);
        } else if (block.type === 'tool_use' && block.name === 'classify_call_outcome') {
          result.intent = block.input.intent;
          result.qualified = !!block.input.qualified;
        }
      }
    } catch (error) {
      logger.error('Error calling Claude', error);
    }

    if (!result.reply) {
      result.reply = "Sorry, could you say that again?";
    }

    return result;
  }
}

module.exports = new AIService();
