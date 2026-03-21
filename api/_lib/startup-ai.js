const https = require('https');

const OPENAI_API_KEY = process.env.OPENAI_API_KEY;
const OPENAI_MODEL = process.env.OPENAI_MODEL || 'gpt-4o-mini';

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

    const pros = Array.isArray(raw?.pros) ? raw.pros.map(String).map((s) => s.trim()).filter(Boolean) : [];
    const cons = Array.isArray(raw?.cons) ? raw.cons.map(String).map((s) => s.trim()).filter(Boolean) : [];

    const verdict = ['PITCH', 'CONSIDER', 'PERISH'].includes(raw?.verdict)
        ? raw.verdict
        : (score >= 80 ? 'PITCH' : score >= 60 ? 'CONSIDER' : 'PERISH');

    const verdictClass = verdict === 'CONSIDER' ? 'warning' : verdict === 'PERISH' ? 'perish' : '';
    const marketSize = safeNumber(raw?.marketSize, 500);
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
    let seed = 0;
    for (let i = 0; i < domain.length; i++) {
        seed = (seed * 31 + domain.charCodeAt(i)) >>> 0;
    }

    function rand() {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        return seed / 4294967296;
    }

    const score = Math.floor(60 + rand() * 35);
    const verdict = score >= 80 ? 'PITCH' : score >= 60 ? 'CONSIDER' : 'PERISH';
    const verdictClass = verdict === 'CONSIDER' ? 'warning' : verdict === 'PERISH' ? 'perish' : '';

    return {
        title: `Neo ${domain} Insight Engine`,
        description:
            `A startup idea for "${domain}" that turns a messy problem into a repeatable, revenue-generating workflow. ` +
            `The thesis: focus on one painful job-to-be-done, deliver fast measurable outcomes, then expand into adjacent use cases.`,
        score,
        pros: [
            'Clear customer pain with measurable ROI',
            'A scalable product path (start simple, expand features)'
        ],
        cons: [
            'Competitive pressure from incumbents and fast followers',
            'Distribution risk: winning channels before margins compress'
        ],
        verdict,
        verdictClass,
        marketSize: Math.floor(100 + rand() * 900),
        competition: Math.floor(rand() * 101),
        innovation: Math.floor(55 + rand() * 45)
    };
}

function requestOpenAI(messages, temperature = 0.5) {
    if (!OPENAI_API_KEY) {
        const err = new Error('Missing OPENAI_API_KEY environment variable.');
        err.statusCode = 500;
        throw err;
    }

    const payload = JSON.stringify({
        model: OPENAI_MODEL,
        messages,
        temperature
    });

    return new Promise((resolve, reject) => {
        const req = https.request(
            {
                method: 'POST',
                hostname: 'api.openai.com',
                path: '/v1/chat/completions',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${OPENAI_API_KEY}`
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
                    try {
                        const parsed = JSON.parse(body);
                        const content = parsed?.choices?.[0]?.message?.content;
                        if (!content || typeof content !== 'string') {
                            return reject(new Error('OpenAI response missing message content.'));
                        }
                        resolve(content);
                    } catch (e) {
                        reject(new Error(`Failed to parse OpenAI response: ${e.message}`));
                    }
                });
            }
        );

        req.on('error', reject);
        req.on('timeout', () => req.destroy(new Error('OpenAI request timed out.')));
        req.write(payload);
        req.end();
    });
}

async function generateIdeaFromAI(domain) {
    const messages = [
        {
            role: 'system',
            content:
                'You are a startup idea analyst. Return ONLY valid JSON (no markdown). ' +
                'Shape: { "title": string, "description": string, "score": number, "pros": string[], "cons": string[], ' +
                '"verdict": "PITCH"|"CONSIDER"|"PERISH", "marketSize": number, "competition": number, "innovation": number }. ' +
                'Verdict rule: >=80 PITCH, >=60 CONSIDER, else PERISH.'
        },
        {
            role: 'user',
            content:
                `Analyze this startup domain/topic: "${domain}". ` +
                'Provide one strong idea, with 3-5 pros and 2-4 cons.'
        }
    ];

    const content = await requestOpenAI(messages, 0.4);
    const parsed = extractFirstJsonObject(content);
    return normalizeIdea(parsed);
}

async function chatWithAI(question, idea) {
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

    const content = await requestOpenAI(messages, 0.5);
    return content.trim();
}

function fallbackChatAnswer(question, idea) {
    const base = idea?.title || idea?.domain || 'your startup';
    const q = String(question || '').toLowerCase();

    if (q.includes('pricing') || q.includes('price')) {
        return (
            `Pricing take for ${base}: start simple and charge immediately.\n` +
            '- Pick one paid pilot tier first (monthly), do not launch 5 plans on day one.\n' +
            '- Anchor pricing to measurable ROI (time saved, revenue gained, errors reduced).\n' +
            '- Interview 10 prospects and test two price points this week.\n' +
            '- If nobody pays, your value proposition needs work.'
        );
    }

    if (q.includes('customer') || q.includes('segment') || q.includes('who should')) {
        return (
            `Customer segment take for ${base}: pick the group with urgent pain and budget.\n` +
            '- Start with users already using manual hacks/spreadsheets.\n' +
            '- Prioritize a segment where one buyer can decide quickly.\n' +
            '- Run 10 interviews, then ask top-fit users for paid pilots.\n' +
            '- Broad targeting usually means slow failure.'
        );
    }

    return (
        `Blunt investor take on ${base}:\n` +
        '- Validate demand before writing more code: talk to 10 target users this week.\n' +
        '- Pick one painful use case and one ICP; broad ideas die broad deaths.\n' +
        '- Ask for paid pilots early. Compliments are not traction.\n' +
        '- Run one measurable experiment this week and decide with data.'
    );
}

module.exports = {
    generateIdeaFromAI,
    generateFallbackIdea,
    chatWithAI,
    fallbackChatAnswer
};
