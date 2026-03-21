const { chatWithAI, fallbackChatAnswer } = require('../../api/_lib/startup-ai');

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

    const questionText = typeof body.question === 'string' ? body.question.trim() : '';
    if (!questionText) {
        return {
            statusCode: 400,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ success: false, error: 'Missing or invalid "question" in request body.' })
        };
    }

    try {
        const answer = await chatWithAI(questionText, body.idea || {});
        return {
            statusCode: 200,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ success: true, answer })
        };
    } catch (err) {
        return {
            statusCode: 200,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                success: true,
                answer: fallbackChatAnswer(questionText, body.idea || {}),
                fallback: true
            })
        };
    }
};
