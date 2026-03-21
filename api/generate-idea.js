const { generateIdeaFromAI, generateFallbackIdea } = require('./_lib/startup-ai');

module.exports = async function handler(req, res) {
    if (req.method !== 'POST') {
        res.setHeader('Allow', 'POST');
        return res.status(405).json({ success: false, error: 'Method Not Allowed' });
    }

    const { domain } = req.body || {};
    const domainTrimmed = typeof domain === 'string' ? domain.trim() : '';
    if (!domainTrimmed) {
        return res.status(400).json({ success: false, error: 'Missing or invalid "domain" in request body.' });
    }

    try {
        const idea = await generateIdeaFromAI(domainTrimmed);
        return res.status(200).json({
            success: true,
            idea,
            score: idea.score,
            pros: idea.pros,
            cons: idea.cons,
            verdict: idea.verdict
        });
    } catch (err) {
        const idea = generateFallbackIdea(domainTrimmed);
        return res.status(200).json({
            success: true,
            idea,
            score: idea.score,
            pros: idea.pros,
            cons: idea.cons,
            verdict: idea.verdict,
            fallback: true
        });
    }
};
