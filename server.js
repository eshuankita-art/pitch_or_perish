const express = require('express');
const path = require('path');
const cors = require('cors');
const https = require('https');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;

// Minimal .env loader (so you can keep OPENAI_API_KEY in a local .env file).
// If env vars are already set in the OS, they take precedence.
function loadEnvFile() {
    try {
        const envPath = path.join(__dirname, '.env');
        if (!fs.existsSync(envPath)) return;

        const content = fs.readFileSync(envPath, 'utf8');
        const lines = content.split(/\r?\n/);

        for (const rawLine of lines) {
            const line = rawLine.trim();
            if (!line || line.startsWith('#')) continue;

            const idx = line.indexOf('=');
            if (idx === -1) continue;

            const key = line.slice(0, idx).trim();
            let value = line.slice(idx + 1).trim();

            // Remove surrounding quotes: KEY="value"
            if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
                value = value.slice(1, -1);
            }

            if (!process.env[key]) process.env[key] = value;
        }
    } catch (e) {
        // Ignore .env parse errors and fall back to process.env
    }
}

loadEnvFile();

const OPENAI_API_KEY = process.env.OPENAI_API_KEY;
const OPENAI_MODEL = process.env.OPENAI_MODEL || 'gpt-4o-mini';

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static('.'));

// Routes
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

function safeNumber(value, fallback) {
    const n = typeof value === 'number' ? value : Number(value);
    return Number.isFinite(n) ? n : fallback;
}

function extractFirstJsonObject(text) {
    const start = text.indexOf('{');
    const end = text.lastIndexOf('}');
    if (start === -1 || end === -1 || end <= start) {
        throw new Error('No JSON object found in model response.');
    }
    return JSON.parse(text.slice(start, end + 1));
}

function normalizeIdea(raw) {
    const title = typeof raw?.title === 'string' ? raw.title.trim() : 'Startup Idea';
    const description = typeof raw?.description === 'string' ? raw.description.trim() : '';
    const score = Math.max(0, Math.min(100, Math.round(safeNumber(raw?.score, 0))));

    const pros = Array.isArray(raw?.pros) ? raw.pros.map(String).map(s => s.trim()).filter(Boolean) : [];
    const cons = Array.isArray(raw?.cons) ? raw.cons.map(String).map(s => s.trim()).filter(Boolean) : [];

    const verdict = ['PITCH', 'CONSIDER', 'PERISH'].includes(raw?.verdict) ? raw.verdict : (
        score >= 80 ? 'PITCH' : score >= 60 ? 'CONSIDER' : 'PERISH'
    );

    const verdictClass = verdict === 'CONSIDER' ? 'warning' : verdict === 'PERISH' ? 'perish' : '';

    // These metrics are used by your existing UI; if the model doesn't provide them, we set reasonable defaults.
    const marketSize = safeNumber(raw?.marketSize, 500); // numeric value used for bar width in existing UI
    const competition = Math.max(0, Math.min(100, Math.round(safeNumber(raw?.competition, 50))));
    const innovation = Math.max(0, Math.min(100, Math.round(safeNumber(raw?.innovation, 70))));

    return {
        title,
        description,
        score,
        pros,
        cons,
        verdict,
        verdictClass,
        marketSize,
        competition,
        innovation
    };
}

function generateFallbackIdea(domain) {
    // Seeded RNG so the fallback is stable per domain (useful for debugging/UI).
    let seed = 0;
    for (let i = 0; i < domain.length; i++) {
        seed = (seed * 31 + domain.charCodeAt(i)) >>> 0;
    }

    function rand() {
        // LCG: https://en.wikipedia.org/wiki/Linear_congruential_generator
        seed = (seed * 1664525 + 1013904223) >>> 0;
        return seed / 4294967296;
    }

    const score = Math.floor(60 + rand() * 35); // 60-94
    const verdict = score >= 80 ? 'PITCH' : score >= 60 ? 'CONSIDER' : 'PERISH';
    const verdictClass = verdict === 'CONSIDER' ? 'warning' : verdict === 'PERISH' ? 'perish' : '';

    const pros = [
        'Clear customer pain with measurable ROI',
        'A scalable product path (start simple, expand features)'
    ];

    const cons = [
        'Competitive pressure from incumbents and fast followers',
        'Distribution risk: winning channels before margins compress'
    ];

    const marketSize = Math.floor(100 + rand() * 900); // 100-999 (used by UI bar width)
    const competition = Math.floor(rand() * 101); // 0-100
    const innovation = Math.floor(55 + rand() * 45); // 55-99 (used by UI metric)

    const title = `Neo ${domain} Insight Engine`;
    const description =
        `A startup idea for "${domain}" that turns a messy problem into a repeatable, revenue-generating workflow. ` +
        `The thesis: focus on one painful job-to-be-done, deliver fast measurable outcomes, then expand into adjacent use cases.`;

    return {
        title,
        description,
        score,
        pros,
        cons,
        verdict,
        verdictClass,
        marketSize,
        competition,
        innovation
    };
}

async function callOpenAI(domain) {
    if (!OPENAI_API_KEY) {
        const err = new Error('Missing OPENAI_API_KEY environment variable.');
        err.statusCode = 500;
        throw err;
    }

    const messages = [
        {
            role: 'system',
            content:
                'You are a startup idea analyst. ' +
                'Return ONLY valid JSON (no markdown, no extra text). ' +
                'The JSON must match this shape: ' +
                '{ "title": string, "description": string, "score": number, ' +
                '"pros": string[], "cons": string[], ' +
                '"verdict": "PITCH"|"CONSIDER"|"PERISH", ' +
                '"marketSize": number, "competition": number, "innovation": number } ' +
                'Verdict should align with score: >=80 PITCH, >=60 CONSIDER, else PERISH.'
        },
        {
            role: 'user',
            content:
                `Analyze the startup concept for the following domain/topic: "${domain}". ` +
                'Provide 1 strong startup idea and include 3-5 pros and 2-4 cons.'
        }
    ];

    const payload = JSON.stringify({
        model: OPENAI_MODEL,
        messages,
        temperature: 0.4
    });

    return new Promise((resolve, reject) => {
        const req = https.request(
            {
                method: 'POST',
                hostname: 'api.openai.com',
                path: '/v1/chat/completions',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${OPENAI_API_KEY}`
                },
                timeout: 60000
            },
            (resp) => {
                let body = '';
                resp.setEncoding('utf8');
                resp.on('data', (chunk) => { body += chunk; });
                resp.on('end', () => {
                    if (resp.statusCode < 200 || resp.statusCode >= 300) {
                        return reject(new Error(`OpenAI request failed: ${resp.statusCode} ${body}`));
                    }

                    const parsed = JSON.parse(body);
                    const content = parsed?.choices?.[0]?.message?.content;
                    if (!content || typeof content !== 'string') {
                        return reject(new Error('OpenAI response missing message content.'));
                    }

                    try {
                        const jsonObj = extractFirstJsonObject(content);
                        resolve(jsonObj);
                    } catch (e) {
                        reject(new Error(`Failed to parse JSON from model response: ${e.message}`));
                    }
                });
            }
        );

        req.on('error', reject);
        req.on('timeout', () => {
            req.destroy(new Error('OpenAI request timed out.'));
        });

        req.write(payload);
        req.end();
    });
}

async function callOpenAIChat(question, idea) {
    if (!OPENAI_API_KEY) {
        const err = new Error('Missing OPENAI_API_KEY environment variable.');
        err.statusCode = 500;
        throw err;
    }

    const messages = [
        {
            role: 'system',
            content:
                'You are a brutally honest startup investor advisor. ' +
                'Be concise, practical, slightly sarcastic, and helpful. ' +
                'Answer in plain text with direct recommendations.'
        },
        {
            role: 'user',
            content:
                `Startup idea context:\n` +
                `- Title: ${idea?.title || 'N/A'}\n` +
                `- Domain: ${idea?.domain || 'N/A'}\n` +
                `- Description: ${idea?.description || 'N/A'}\n` +
                `- Score: ${idea?.score ?? 'N/A'}\n` +
                `- Pros: ${(idea?.pros || []).join('; ') || 'N/A'}\n` +
                `- Cons: ${(idea?.cons || []).join('; ') || 'N/A'}\n` +
                `- Verdict: ${idea?.verdict || 'N/A'}\n\n` +
                `User question: ${question}`
        }
    ];

    const payload = JSON.stringify({
        model: OPENAI_MODEL,
        messages,
        temperature: 0.5
    });

    return new Promise((resolve, reject) => {
        const req = https.request(
            {
                method: 'POST',
                hostname: 'api.openai.com',
                path: '/v1/chat/completions',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${OPENAI_API_KEY}`
                },
                timeout: 60000
            },
            (resp) => {
                let body = '';
                resp.setEncoding('utf8');
                resp.on('data', (chunk) => { body += chunk; });
                resp.on('end', () => {
                    if (resp.statusCode < 200 || resp.statusCode >= 300) {
                        return reject(new Error(`OpenAI request failed: ${resp.statusCode} ${body}`));
                    }
                    const parsed = JSON.parse(body);
                    const content = parsed?.choices?.[0]?.message?.content;
                    if (!content || typeof content !== 'string') {
                        return reject(new Error('OpenAI chat response missing message content.'));
                    }
                    resolve(content.trim());
                });
            }
        );

        req.on('error', reject);
        req.on('timeout', () => {
            req.destroy(new Error('OpenAI chat request timed out.'));
        });

        req.write(payload);
        req.end();
    });
}

function fallbackChatAnswer(question, idea) {
    const base = idea?.title || idea?.domain || 'your startup';
    const q = String(question || '').toLowerCase();

    if (q.includes('pricing') || q.includes('price')) {
        return (
            `Pricing take for ${base}: start simple and charge immediately.\n` +
            `- Pick one paid pilot tier first (monthly), do not launch 5 plans on day one.\n` +
            `- Anchor pricing to measurable ROI (time saved, revenue gained, errors reduced).\n` +
            `- Interview 10 prospects and test two price points this week.\n` +
            `- If everyone says "cool idea" but nobody pays, the price is not your problem - value is.`
        );
    }

    if (q.includes('customer') || q.includes('segment') || q.includes('who should')) {
        return (
            `Customer segment take for ${base}: pick the group with urgent pain and budget.\n` +
            `- Start with users who already use spreadsheets/manual hacks for this problem.\n` +
            `- Prioritize the segment where one decision-maker can say yes quickly.\n` +
            `- Run 10 interviews, then ask for a paid pilot from top 3 fits.\n` +
            `- Broad targeting feels safe, but it is usually how startups die slowly.`
        );
    }

    if (q.includes('gtm') || q.includes('go to market') || q.includes('marketing') || q.includes('distribution')) {
        return (
            `GTM take for ${base}: one channel, one message, one ICP.\n` +
            `- Pick a single acquisition channel and commit for 4 weeks.\n` +
            `- Message outcome, not features ("save X hours", not "AI-powered").\n` +
            `- Ship weekly customer proof (case snippet, pilot result, testimonial).\n` +
            `- If CAC math does not work early, scaling only scales the problem.`
        );
    }

    return (
        `Blunt investor take on ${base}:\n` +
        `- Validate demand before writing more code: speak with 10 target users this week.\n` +
        `- Pick one painful use case and one ICP; broad ideas die broad deaths.\n` +
        `- Ask for paid pilots early. Compliments are not traction.\n` +
        `- Convert your question into one measurable experiment this week, then decide with data.`
    );
}

// API endpoint: generates a startup idea via OpenAI
app.post('/api/generate-idea', async (req, res) => {
    const { domain } = req.body || {};
    const domainTrimmed = typeof domain === 'string' ? domain.trim() : '';

    if (!domainTrimmed) {
        return res.status(400).json({ success: false, error: 'Missing or invalid "domain" in request body.' });
    }

    try {
        const rawIdea = await callOpenAI(domainTrimmed);
        const idea = normalizeIdea(rawIdea);

        // Frontend expects `data.idea` to include score/pros/cons/verdict; we also return flattened keys for clarity.
        return res.json({
            success: true,
            idea,
            score: idea.score,
            pros: idea.pros,
            cons: idea.cons,
            verdict: idea.verdict
        });
    } catch (err) {
        console.error(err);
        // Fallback so the UI keeps working even if OpenAI is unavailable (quota, billing, parsing issues, etc.).
        const idea = generateFallbackIdea(domainTrimmed);
        return res.json({
            success: true,
            idea,
            score: idea.score,
            pros: idea.pros,
            cons: idea.cons,
            verdict: idea.verdict,
            fallback: true,
            warning: err && err.message ? err.message : 'OpenAI request failed; returned fallback idea.'
        });
    }
});

// API endpoint: startup chatbot Q&A
app.post('/api/chat', async (req, res) => {
    const { question, idea } = req.body || {};
    const questionText = typeof question === 'string' ? question.trim() : '';

    if (!questionText) {
        return res.status(400).json({ success: false, error: 'Missing or invalid "question" in request body.' });
    }

    try {
        const answer = await callOpenAIChat(questionText, idea || {});
        return res.json({ success: true, answer });
    } catch (err) {
        console.error(err);
        return res.json({
            success: true,
            answer: fallbackChatAnswer(questionText, idea || {}),
            fallback: true
        });
    }
});

// Start server
app.listen(PORT, () => {
    console.log(`Pitch or Perish server running on http://localhost:${PORT}`);
    console.log(`Open your browser and navigate to http://localhost:${PORT}`);
});