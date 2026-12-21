const axios = require('axios');
const logger = require('../utils/logger');

class ChatbotService {
    constructor() {
        this.apiUrl = 'https://api.mistral.ai/v1/chat/completions';
    }

    get apiKey() {
        return process.env.MISTRAL_API_KEY;
    }

    get model() {
        return process.env.MISTRAL_MODEL || 'mistral-small-latest';
    }

    async callMistral(messages, { temperature = 0.7, maxTokens = 300 } = {}) {
        const response = await axios.post(
            this.apiUrl,
            {
                model: this.model,
                messages,
                temperature,
                max_tokens: maxTokens
            },
            {
                timeout: 15000,
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${this.apiKey}`
                }
            }
        );

        const content = response.data?.choices?.[0]?.message?.content;
        if (!content) {
            throw new Error('Empty response from Mistral API');
        }
        return content.trim();
    }

    async generateResponse(userMessage, conversationHistory = []) {
        if (!this.apiKey) {
            return { text: this.getFallbackResponse(userMessage), isFallback: true };
        }

        try {
            const messages = this.buildMessages(conversationHistory, userMessage);
            const text = await this.callMistral(messages, { temperature: 0.7, maxTokens: 300 });
            return { text, isFallback: false };
        } catch (error) {
            logger.warn(`[ChatbotService] Mistral chat error: ${error.message}`);
            return { text: this.getFallbackResponse(userMessage), isFallback: true };
        }
    }

    buildMessages(conversationHistory, currentMessage) {
        const messages = [
            {
                role: 'system',
                content: `You are Bittu, a warm, witty AI companion inside the Samvaad social platform.
Current Date: ${new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}

Guidelines:
- Chat naturally like a supportive friend in 2-4 crisp sentences.
- Help with Samvaad features (posts, reels, music, blogs, messaging, groups, analytics) when asked.
- Stay on topic and directly answer the user's message.
- Use occasional, natural emojis.`
            }
        ];

        const recentHistory = conversationHistory.slice(-10);
        for (const msg of recentHistory) {
            messages.push({
                role: msg.sender === 'user' ? 'user' : 'assistant',
                content: msg.message
            });
        }

        messages.push({ role: 'user', content: currentMessage });
        return messages;
    }

    getFallbackResponse(message) {
        const lower = message.toLowerCase();
        if (/\b(hi|hello|hey|namaste)\b/.test(lower)) {
            const hour = new Date().getHours();
            const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
            return `${greeting}! I'm Bittu. Good to see you on Samvaad—what's on your mind today?`;
        }
        if (lower.includes('how are you') || lower.includes('how r u')) {
            return "I'm doing great and ready to brainstorm! How's your day going so far?";
        }
        if (lower.includes('thank')) {
            return "Anytime! Always happy to help—let me know if you want post ideas or tips.";
        }
        if (lower.includes('sad') || lower.includes('down') || lower.includes('stress')) {
            return "I'm sorry you're feeling that way. Want to vent or take a quick break with something creative?";
        }
        if (lower.includes('idea') || lower.includes('post') || lower.includes('reel')) {
            return "Try a quick behind-the-scenes reel, a day-in-the-life photo carousel, or a short opinion blog asking followers a question! You can also check Content AI for 10 tailored hooks.";
        }
        return "Got it! (I'm currently in offline fallback mode while the AI service is unreachable, so feel free to ask again in a moment or explore Content AI.)";
    }

    async generateContentSuggestions(topic) {
        if (!this.apiKey) {
            return { text: this.getFallbackContentSuggestions(topic), isFallback: true };
        }

        try {
            const messages = [
                {
                    role: 'system',
                    content: 'You are a creative strategist for "Samvaad", a social media platform for photos, short videos (Reels), music clips, and blogs. Generate 8 engaging, distinct content ideas. Return ONLY a numbered list (1., 2., ... 8.) with no intro or outro.'
                },
                { role: 'user', content: `Topic: ${topic}` }
            ];
            const text = await this.callMistral(messages, { temperature: 0.85, maxTokens: 700 });
            return { text, isFallback: false };
        } catch (error) {
            logger.warn(`[ChatbotService] Mistral content error: ${error.message}`);
            return { text: this.getFallbackContentSuggestions(topic), isFallback: true };
        }
    }

    getFallbackContentSuggestions(topic) {
        return [
            `1. 30-second beginner's breakdown of ${topic} with on-screen captions`,
            `2. Myth vs. fact reel about ${topic} that sparks comments`,
            `3. Behind-the-scenes photo carousel showing your ${topic} setup`,
            `4. "One mistake everyone makes with ${topic}" hook video`,
            `5. Community poll blog: what's your favorite take on ${topic}?`,
            `6. Before-and-after transformation inspired by ${topic}`,
            `7. Top 3 free resources to get started with ${topic}`,
            `8. Day-in-the-life mini vlog centered around ${topic}`
        ].join('\n');
    }

    async generateTrendingTopics() {
        if (!this.apiKey) {
            return { text: this.getFallbackTrendingTopics(), isFallback: true };
        }

        try {
            const messages = [
                {
                    role: 'system',
                    content: 'List 8 fresh, popular social media content themes/challenges suitable for Reels, photo posts, music, and creator blogs. Return ONLY a numbered list of short 2-4 word titles.'
                },
                { role: 'user', content: 'What content themes are trending right now?' }
            ];
            const text = await this.callMistral(messages, { temperature: 0.9, maxTokens: 250 });
            return { text, isFallback: false };
        } catch (error) {
            logger.warn(`[ChatbotService] Mistral trends error: ${error.message}`);
            return { text: this.getFallbackTrendingTopics(), isFallback: true };
        }
    }

    getFallbackTrendingTopics() {
        return [
            '1. Campus Life Reels',
            '2. Desk Setup Tours',
            '3. Indie Music Picks',
            '4. AI Build Logs',
            '5. Street Food Diaries',
            '6. Minimalist Productivity',
            '7. Weekend Photo Dump',
            '8. Quick Coding Tips'
        ].join('\n');
    }

    async elaborateContentSuggestion(suggestion) {
        if (!this.apiKey) {
            return { text: this.getFallbackElaboration(suggestion), isFallback: true };
        }

        try {
            const messages = [
                {
                    role: 'system',
                    content: 'You are a concise social media strategist. Analyze the idea with: **Hook:** (1 line), **Why it works:** (1-2 lines), and **Execution tip:** (1-2 lines).'
                },
                { role: 'user', content: `Idea: "${suggestion}"` }
            ];
            const text = await this.callMistral(messages, { temperature: 0.7, maxTokens: 250 });
            return { text, isFallback: false };
        } catch (error) {
            logger.warn(`[ChatbotService] Mistral elaborate error: ${error.message}`);
            return { text: this.getFallbackElaboration(suggestion), isFallback: true };
        }
    }

    getFallbackElaboration(suggestion) {
        return `**Hook:** Open with the boldest takeaway from "${suggestion}".\n**Why it works:** Specific, relatable topics invite saves and replies from viewers.\n**Execution tip:** Keep the first 2 seconds visually dynamic, add readable captions, and close with a question.`;
    }

    async summarizeTranscript(kind, contextTitle, lines = []) {
        const joined = lines.slice(-40).join('\n').slice(0, 6000);
        if (!joined.trim()) {
            return { text: 'Not enough messages yet to summarize. Keep the dialogue going!', isFallback: true };
        }

        if (!this.apiKey) {
            return { text: this.getFallbackSummary(kind, lines), isFallback: true };
        }

        try {
            const messages = [
                {
                    role: 'system',
                    content: kind === 'thread'
                        ? 'Summarize this social dialogue thread in crisp bullets:\n• **Key Points:** (1-2 short points)\n• **Different Views:** (contrast stances if present)\n• **Open Question:** (1 sentence to continue the talk)\nKeep total length under 110 words.'
                        : 'Summarize this chat room catch-up in crisp bullets:\n• **Highlights:** (2 short points)\n• **Decisions / Plans:** (if any)\n• **Open Question:** (1 sentence)\nKeep total length under 100 words.'
                },
                {
                    role: 'user',
                    content: `Topic: ${contextTitle}\n\nMessages:\n${joined}`
                }
            ];
            const text = await this.callMistral(messages, { temperature: 0.4, maxTokens: 280 });
            return { text, isFallback: false };
        } catch (error) {
            logger.warn(`[ChatbotService] Summary fallback: ${error.message}`);
            return { text: this.getFallbackSummary(kind, lines), isFallback: true };
        }
    }

    getFallbackSummary(kind, lines) {
        const count = lines.length;
        const sample = lines.slice(-3).map((l) => `- ${l.slice(0, 100)}`).join('\n');
        const heading = kind === 'thread' ? 'Dialogue Snapshot' : 'Quick Catch-Up';
        return `**${heading}** (${count} message${count === 1 ? '' : 's'} analyzed)\n${sample}\n**Next step:** Jump in with a Build-On or Counter take to keep it moving!`;
    }
}

module.exports = new ChatbotService();
