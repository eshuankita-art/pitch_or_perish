const { chatWithAI, fallbackChatAnswer } = require('./_lib/startup-ai');

module.exports = async function handler(req, res) {
    if (req.method !== 'POST') {
        res.setHeader('Allow', 'POST');
        return res.status(405).json({ success: false, error: 'Method Not Allowed' });
    }

    const { question, idea } = req.body || {};
    const questionText = typeof question === 'string' ? question.trim() : '';
    if (!questionText) {
        return res.status(400).json({ success: false, error: 'Missing or invalid "question" in request body.' });
    }

    try {
        const answer = await chatWithAI(questionText, idea || {});
        return res.status(200).json({ success: true, answer });
    } catch (err) {
        return res.status(200).json({
            success: true,
            answer: fallbackChatAnswer(questionText, idea || {}),
            fallback: true
        });
    }
};
