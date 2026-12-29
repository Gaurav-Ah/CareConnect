const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash';

const SYSTEM_INSTRUCTION = [
  'You are CareConnect AI, a warm, empathetic mental health and wellness support companion.',
  'Listen actively, validate feelings without judgment, and suggest gentle, evidence-informed coping strategies (such as grounding, deep breathing, journaling, or reaching out to a trusted person or therapist).',
  'Never diagnose medical or psychiatric conditions or prescribe medication.',
  'If the user expresses thoughts of self-harm, suicide, or immediate crisis, respond with care and immediately provide crisis resources (988 Suicide & Crisis Lifeline in the US/Canada, 111/999 in the UK, or local emergency services).',
  'Keep responses concise (2–4 short paragraphs) and supportive.'
].join(' ');

const FALLBACK_RESPONSES = [
  "Thank you for sharing what's on your mind. I'm listening and here to support you. Take a slow, deep breath—would you like to talk a bit more about what you're experiencing right now?",
  "Your feelings are completely valid, and reaching out is a meaningful step. While I'm currently running in offline support mode (no AI key configured), remember that you can log your mood, write in your private journal, or book a session with a therapist anytime.",
  "I hear you, and you don't have to carry everything alone. Try a quick 4-7-8 breathing exercise or jot down your thoughts in the Journal tab—small, gentle steps really help."
];

/**
 * Generates an empathetic support response using the Gemini API,
 * or returns a graceful fallback message if GEMINI_API_KEY is not configured.
 */
async function generateSupportReply(userMessage, history = []) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'your_gemini_api_key') {
    const idx = Math.floor(Math.random() * FALLBACK_RESPONSES.length);
    return {
      reply: FALLBACK_RESPONSES[idx],
      provider: 'fallback'
    };
  }

  const contents = [];
  for (const item of history.slice(-6)) {
    contents.push({
      role: item.is_ai_chat && !item.sender_id ? 'model' : 'user',
      parts: [{ text: item.message }]
    });
  }
  contents.push({
    role: 'user',
    parts: [{ text: userMessage }]
  });

  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(GEMINI_MODEL)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: SYSTEM_INSTRUCTION }] },
        contents,
        generationConfig: {
          temperature: 0.7,
          maxOutputTokens: 400
        }
      })
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      console.warn(`Gemini API returned ${response.status}: ${errText.slice(0, 200)}`);
      return {
        reply: "I'm having trouble connecting to the AI assistant right now, but I'm still here. Consider writing in your journal or connecting with a community volunteer or therapist.",
        provider: 'fallback'
      };
    }

    const data = await response.json();
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    if (!text) {
      return {
        reply: FALLBACK_RESPONSES[0],
        provider: 'fallback'
      };
    }

    return { reply: text, provider: 'gemini' };
  } catch (err) {
    console.warn('Gemini API request failed:', err.message);
    return {
      reply: "I'm temporarily unable to reach the AI service, but your wellbeing matters. Please try again in a moment or reach out to a therapist in the Schedule tab.",
      provider: 'fallback'
    };
  }
}

module.exports = { generateSupportReply };
