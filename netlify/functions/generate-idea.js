const { generateIdeaFromAI, generateFallbackIdea } = require('../../api/_lib/startup-ai');

exports.handler = async function (event) {
    if (event.httpMethod !== 'POST') {
        return {
            statusCode: 405,
            headers: { 'Allow': 'POST', 'Content-Type': 'application/json' },
            body: JSON.stringify({ success: false, error: 'Method Not Allowed' })
        };
    }

    let body;
    try {
        body = JSON.parse(event.body || '{}');
    } catch {
        return {
            statusCode: 400,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ success: false, error: 'Invalid JSON body.' })
        };
    }

    const domainTrimmed = typeof body.domain === 'string' ? body.domain.trim() : '';
    if (!domainTrimmed) {
        return {
            statusCode: 400,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ success: false, error: 'Missing or invalid "domain" in request body.' })
        };
    }

    try {
        const idea = await generateIdeaFromAI(domainTrimmed);
        return {
            statusCode: 200,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                success: true,
                idea,
                score: idea.score,
                pros: idea.pros,
                cons: idea.cons,
                verdict: idea.verdict
            })
        };
    } catch (err) {
        const idea = generateFallbackIdea(domainTrimmed);
        return {
            statusCode: 200,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                success: true,
                idea,
                score: idea.score,
                pros: idea.pros,
                cons: idea.cons,
                verdict: idea.verdict,
                fallback: true
            })
        };
    }
};
