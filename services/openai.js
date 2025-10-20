const logger = require('../utils/logger');

// Rule-based conversation logic - NO OpenAI needed!
class AIService {
  async generateResponse(transcript, callDetails = {}) {
    try {
      const conversationStage = transcript.length;
      const lastUserMessage = transcript[transcript.length - 1]?.text.toLowerCase() || '';

      // Stage 1: Initial greeting response
      if (conversationStage === 2) {
        if (lastUserMessage.includes('yes') || lastUserMessage.includes('yeah') || lastUserMessage.includes('sure')) {
          return "Great! Are you the property owner?";
        }
        if (lastUserMessage.includes('no') || lastUserMessage.includes('busy')) {
          return "I understand! When would be a better time for me to call you back?";
        }
        return "I appreciate that. Are you the property owner of the property?";
      }

      // Stage 2: Confirm owner
      if (conversationStage === 4) {
        if (lastUserMessage.includes('yes') || lastUserMessage.includes('i am') || lastUserMessage.includes('owner')) {
          return "Perfect! Have you ever thought about selling your property, or are you open to hearing a fair cash offer?";
        }
        if (lastUserMessage.includes('no') || lastUserMessage.includes('not the owner')) {
          return "No problem! Could you tell me who the owner is, or do you have their contact information?";
        }
        return "Got it. So just to confirm, is this your property?";
      }

      // Stage 3: Gauge interest
      if (conversationStage === 6) {
        if (lastUserMessage.includes('not interested') || lastUserMessage.includes('no thanks')) {
          return "No worries at all! I appreciate your time. If anything changes, feel free to reach out. Have a great day!";
        }
        if (lastUserMessage.includes('remove') || lastUserMessage.includes('do not call')) {
          return "I completely understand. I'll remove your number right away. Sorry for the interruption!";
        }
        if (lastUserMessage.includes('maybe') || lastUserMessage.includes('thinking') || lastUserMessage.includes('not sure')) {
          return "That makes sense! What would need to happen for you to consider selling? Is it about timing, price, or something else?";
        }
        if (lastUserMessage.includes('yes') || lastUserMessage.includes('interested') || lastUserMessage.includes('tell me more')) {
          return "Wonderful! What price range were you thinking for the property? And are you looking to sell soon, or is this more of a future plan?";
        }
        return "I see. Can you tell me a bit more? Are you open to discussing a potential offer?";
      }

      // Stage 4: Gather details
      if (conversationStage === 8) {
        // Check for price mentions
        const priceMatch = lastUserMessage.match(/\d{3,}/);
        if (priceMatch) {
          callDetails.priceExpectation = priceMatch[0];
        }

        // Check for timing
        if (lastUserMessage.includes('soon') || lastUserMessage.includes('asap') || lastUserMessage.includes('now')) {
          callDetails.timing = 'immediate';
          return "That's great timing! And just to make sure we give you the best offer, what's the condition of the property? Would you say it needs work, or is it move-in ready?";
        }
        if (lastUserMessage.includes('month') || lastUserMessage.includes('few weeks')) {
          callDetails.timing = 'months';
          return "Perfect! And how would you describe the condition of the property? Does it need any major repairs?";
        }
        if (lastUserMessage.includes('year') || lastUserMessage.includes('long')) {
          callDetails.timing = 'long_term';
          return "I understand. Let me ask - what's the condition like? Any major repairs needed?";
        }
        
        return "Thanks for sharing that! And what's the condition of the property like? Does it need any work?";
      }

      // Stage 5: Condition and qualification
      if (conversationStage === 10) {
        if (lastUserMessage.includes('good') || lastUserMessage.includes('ready') || lastUserMessage.includes('move-in')) {
          callDetails.condition = 'good';
        } else if (lastUserMessage.includes('needs work') || lastUserMessage.includes('repairs') || lastUserMessage.includes('fixer')) {
          callDetails.condition = 'needs_work';
        }

        return "This sounds like a great fit! Let me connect you with my colleague on our acquisitions team who can discuss specific numbers and next steps. Does that work for you?";
      }

      // Stage 6: Transfer agreement
      if (conversationStage === 12) {
        if (lastUserMessage.includes('yes') || lastUserMessage.includes('sure') || lastUserMessage.includes('okay')) {
          return "Excellent! Transferring you now. One moment please!";
        }
        if (lastUserMessage.includes('no') || lastUserMessage.includes('not now')) {
          return "No problem! What's the best number and time for our team to reach you?";
        }
        return "Great! Hold on just a second while I connect you.";
      }

      // Default fallback responses
      const fallbacks = [
        "I see. Can you tell me more about that?",
        "That's helpful to know. What else should I know about the property?",
        "Got it. Is there anything specific you're concerned about?",
        "I understand. Would you like to hear more about how we work?"
      ];

      return fallbacks[Math.floor(Math.random() * fallbacks.length)];

    } catch (error) {
      logger.error('Error generating response', error);
      return "I apologize, I'm having technical difficulties. Can I have someone call you back shortly?";
    }
  }

  analyzeIntent(transcript) {
    // Intent detection based on keywords
    const fullText = transcript.map(t => t.text.toLowerCase()).join(' ');
    
    // Do not call
    if (fullText.includes('remove') || fullText.includes('do not call') || fullText.includes("don't call") || fullText.includes('take me off')) {
      return { intent: 'do_not_call', qualified: false };
    }
    
    // Not interested
    if (fullText.includes('not interested') || fullText.includes('no thanks') || fullText.includes("don't want") || fullText.includes('not selling')) {
      return { intent: 'not_interested', qualified: false };
    }
    
    // Considering/Maybe
    if (fullText.includes('maybe') || fullText.includes('think about') || fullText.includes('not sure') || fullText.includes('depends')) {
      return { intent: 'considering', qualified: false };
    }
    
    // Interested - qualified lead
    if ((fullText.includes('interested') || fullText.includes('yes') || fullText.includes('sell') || fullText.includes('offer')) && 
        transcript.length >= 8) {
      return { intent: 'interested', qualified: true };
    }

    // Unknown
    return { intent: 'unknown', qualified: false };
  }

  extractDetails(transcript) {
    const fullText = transcript.map(t => t.text.toLowerCase()).join(' ');
    const details = {};

    // Extract price mentions
    const priceMatch = fullText.match(/\$?\d{1,3}(?:,?\d{3})*(?:k|thousand)?/i);
    if (priceMatch) {
      details.priceExpectation = priceMatch[0];
    }

    // Extract timing
    if (fullText.includes('soon') || fullText.includes('now') || fullText.includes('asap') || fullText.includes('immediately')) {
      details.timing = 'immediate';
    } else if (fullText.includes('month') || fullText.includes('weeks')) {
      details.timing = 'months';
    } else if (fullText.includes('year') || fullText.includes('long term')) {
      details.timing = 'long_term';
    }

    // Extract condition
    if (fullText.includes('good condition') || fullText.includes('move-in ready') || fullText.includes('well maintained')) {
      details.condition = 'good';
    } else if (fullText.includes('needs work') || fullText.includes('repairs') || fullText.includes('fixer')) {
      details.condition = 'needs_work';
    }

    // Extract motivation
    if (fullText.includes('relocat') || fullText.includes('moving')) {
      details.motivation = 'relocation';
    } else if (fullText.includes('inherited') || fullText.includes('estate')) {
      details.motivation = 'inherited';
    } else if (fullText.includes('financial') || fullText.includes('divorce')) {
      details.motivation = 'financial';
    }

    return details;
  }
}

module.exports = new AIService();