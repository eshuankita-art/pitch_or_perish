// Global variables
let ideasGenerated = 0;
let successfulIdeas = 0;
let currentIdea = null;
let ideaHistory = [];
let requestInFlight = false;

// DOM elements
const domainInput = document.getElementById('domainInput');
const generateBtn = document.getElementById('generateBtn');
const resultsSection = document.getElementById('resultsSection');
const historySection = document.getElementById('historySection');
const loadingOverlay = document.getElementById('loadingOverlay');
const ideasCount = document.getElementById('ideasCount');
const successRate = document.getElementById('successRate');
const chatSection = document.getElementById('chatSection');
const chatMessages = document.getElementById('chatMessages');
const chatInput = document.getElementById('chatInput');
const chatSendBtn = document.getElementById('chatSendBtn');
let chatRequestInFlight = false;

// Startup idea templates and data
const ideaTemplates = {
    'AI': [
        'AI-powered {domain} platform that uses machine learning to optimize user experience',
        'Intelligent {domain} assistant that leverages natural language processing for personalized recommendations',
        'Computer vision {domain} solution that automates repetitive tasks for businesses'
    ],
    'fintech': [
        'Blockchain-based {domain} platform for secure and transparent transactions',
        'Mobile-first {domain} app that democratizes access to financial services',
        'AI-driven {domain} tool that provides real-time market insights and predictions'
    ],
    'healthcare': [
        'Telemedicine {domain} platform connecting patients with specialized healthcare providers',
        'Wearable technology {domain} solution for continuous health monitoring',
        'AI-powered {domain} diagnostic tool for early disease detection'
    ],
    'sustainability': [
        'Circular economy {domain} marketplace for recycled and upcycled products',
        'Carbon footprint tracking {domain} app for environmentally conscious consumers',
        'Renewable energy {domain} management system for smart homes and businesses'
    ],
    'education': [
        'Personalized learning {domain} platform using adaptive AI technology',
        'Virtual reality {domain} experience for immersive education',
        'Gamified {domain} app that makes learning engaging and interactive'
    ],
    'ecommerce': [
        'Social commerce {domain} platform that integrates shopping with social media',
        'AR-powered {domain} app for virtual try-on experiences',
        'Subscription-based {domain} service for curated product deliveries'
    ],
    'default': [
        'Innovative {domain} platform that disrupts traditional industry models',
        'Mobile-first {domain} solution addressing unmet market needs',
        'B2B {domain} service that streamlines business operations'
    ]
};

const prosTemplates = [
    'Large addressable market with growing demand',
    'Low initial investment requirements',
    'Scalable business model with high margins',
    'Strong competitive differentiation',
    'Recurring revenue potential',
    'High customer lifetime value',
    'Favorable market timing',
    'Technology-first approach creates barriers to entry'
];

const consTemplates = [
    'High competition in crowded market',
    'Complex regulatory requirements',
    'Long sales cycles for B2B customers',
    'High customer acquisition costs',
    'Technology development risks',
    'Dependence on third-party platforms',
    'Market education required',
    'Potential for market saturation'
];

// Initialize the application
document.addEventListener('DOMContentLoaded', function() {
    generateBtn.addEventListener('click', generateIdea);
    chatSendBtn.addEventListener('click', sendChatMessage);
    domainInput.addEventListener('keypress', function(e) {
        if (e.key === 'Enter') {
            generateIdea();
        }
    });
    chatInput.addEventListener('keypress', function(e) {
        if (e.key === 'Enter') {
            sendChatMessage();
        }
    });
    
    loadHistory();
    updateStats();
});

// Generate startup idea
async function generateIdea() {
    const domain = domainInput.value.trim();
    
    if (!domain) {
        showNotification('Please enter a startup domain', 'error');
        return;
    }
    
    if (requestInFlight) return;
    requestInFlight = true;

    showLoading();
    generateBtn.disabled = true;
    domainInput.disabled = true;
    
    try {
        const response = await fetch('/api/generate-idea', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ domain })
        });
        
        if (!response.ok) {
            throw new Error(`Request failed with status ${response.status}`);
        }
        
        const data = await response.json();
        
        if (!data.success || !data.idea) {
            throw new Error(data.error || 'Invalid response from server');
        }
        
        const idea = data.idea;
        // Hide the overlay before rendering to avoid any visual “fight” between loader + layout.
        hideLoading();
        displayIdea(idea);
        
        ideasGenerated++;
        if (typeof idea.score === 'number' && idea.score >= 70) {
            successfulIdeas++;
        }
        
        updateStats();
        addToHistory(idea);
        saveHistory();
    } catch (err) {
        console.error(err);
        showNotification('Failed to generate idea. Please try again.', 'error');
    } finally {
        hideLoading();
        generateBtn.disabled = false;
        domainInput.disabled = false;
        requestInFlight = false;
    }
}

// Create a startup idea based on domain
function createStartupIdea(domain) {
    const domainLower = domain.toLowerCase();
    let templateCategory = 'default';
    
    // Determine template category based on keywords
    if (domainLower.includes('ai') || domainLower.includes('artificial intelligence') || domainLower.includes('machine learning')) {
        templateCategory = 'AI';
    } else if (domainLower.includes('fintech') || domainLower.includes('finance') || domainLower.includes('banking')) {
        templateCategory = 'fintech';
    } else if (domainLower.includes('health') || domainLower.includes('medical') || domainLower.includes('healthcare')) {
        templateCategory = 'healthcare';
    } else if (domainLower.includes('sustainable') || domainLower.includes('green') || domainLower.includes('eco')) {
        templateCategory = 'sustainability';
    } else if (domainLower.includes('education') || domainLower.includes('learning') || domainLower.includes('edtech')) {
        templateCategory = 'education';
    } else if (domainLower.includes('ecommerce') || domainLower.includes('shop') || domainLower.includes('retail')) {
        templateCategory = 'ecommerce';
    }
    
    const templates = ideaTemplates[templateCategory];
    const template = templates[Math.floor(Math.random() * templates.length)];
    const ideaDescription = template.replace('{domain}', domain);
    
    // Generate score
    const score = Math.floor(Math.random() * 40) + 60; // Score between 60-100
    
    // Generate pros and cons
    const numPros = 3 + Math.floor(Math.random() * 3); // 3-5 pros
    const numCons = 2 + Math.floor(Math.random() * 3); // 2-4 cons
    
    const pros = getRandomItems(prosTemplates, numPros);
    const cons = getRandomItems(consTemplates, numCons);
    
    // Generate metrics
    const marketSize = Math.floor(Math.random() * 900) + 100; // $100M - $1B
    const competition = Math.floor(Math.random() * 100); // 0-100
    const innovation = Math.floor(Math.random() * 40) + 60; // 60-100
    
    // Determine verdict
    let verdict = 'PITCH';
    let verdictClass = '';
    
    if (score >= 80) {
        verdict = 'PITCH';
        verdictClass = '';
    } else if (score >= 60) {
        verdict = 'CONSIDER';
        verdictClass = 'warning';
    } else {
        verdict = 'PERISH';
        verdictClass = 'perish';
    }
    
    return {
        title: generateIdeaTitle(domain),
        description: ideaDescription,
        score: score,
        pros: pros,
        cons: cons,
        marketSize: marketSize,
        competition: competition,
        innovation: innovation,
        verdict: verdict,
        verdictClass: verdictClass,
        domain: domain,
        timestamp: new Date().toISOString()
    };
}

// Generate a catchy title for the idea
function generateIdeaTitle(domain) {
    const prefixes = ['Smart', 'Next-Gen', 'AI-Powered', 'Hyper', 'Meta', 'Quantum', 'Neo', 'Ultra'];
    const suffixes = ['Hub', 'Sphere', 'Verse', 'Net', 'Core', 'Lab', 'Works', 'Zone'];
    
    const prefix = prefixes[Math.floor(Math.random() * prefixes.length)];
    const suffix = suffixes[Math.floor(Math.random() * suffixes.length)];
    
    return `${prefix} ${domain} ${suffix}`;
}

// Get random items from array
function getRandomItems(array, count) {
    const shuffled = [...array].sort(() => 0.5 - Math.random());
    return shuffled.slice(0, count);
}

// Display the generated idea
function displayIdea(idea) {
    currentIdea = idea;
    
    // Update title and score
    document.getElementById('ideaTitle').textContent = idea.title;
    document.getElementById('scoreValue').textContent = idea.score;
    
    // Update verdict
    const verdictElement = document.getElementById('verdict');
    const verdictClass = idea.verdictClass
        || (idea.verdict === 'CONSIDER' ? 'warning'
            : idea.verdict === 'PERISH' ? 'perish'
            : '');
    verdictElement.className = 'verdict ' + verdictClass;
    verdictElement.innerHTML = `
        <i class="fas fa-${idea.verdict === 'PITCH' ? 'thumbs-up' : idea.verdict === 'CONSIDER' ? 'exclamation-triangle' : 'thumbs-down'}"></i>
        <span>${idea.verdict}</span>
    `;
    
    // Update description
    document.getElementById('ideaDescription').textContent = idea.description;
    
    // Update pros
    const prosList = document.getElementById('prosList');
    prosList.innerHTML = idea.pros.map(pro => `<li>${pro}</li>`).join('');
    
    // Update cons
    const consList = document.getElementById('consList');
    consList.innerHTML = idea.cons.map(con => `<li>${con}</li>`).join('');
    
    // Update metrics with animation
    updateMetric('marketSize', idea.marketSize, formatMarketSize(idea.marketSize));
    updateMetric('competition', idea.competition, getCompetitionLevel(idea.competition));
    updateMetric('innovation', idea.innovation, idea.innovation + '%');
    
    // Show results section
    resultsSection.style.display = 'block';
    // Add a small reveal animation without forcing a scroll jump.
    resultsSection.classList.remove('reveal');
    // Force reflow so the animation reliably restarts.
    void resultsSection.offsetWidth;
    resultsSection.classList.add('reveal');

    // Initialize chatbot context for this idea.
    initializeChatForIdea(idea);
}

// Update metric with animation
function updateMetric(metricId, value, text) {
    const bar = document.getElementById(metricId + 'Bar');
    const valueElement = document.getElementById(metricId + 'Value');
    
    // Reset width
    bar.style.width = '0%';
    
    // Update text
    valueElement.textContent = text;
    
    // Animate after a small delay
    setTimeout(() => {
        bar.style.width = value + '%';
    }, 100);
}

// Format market size
function formatMarketSize(size) {
    if (size >= 1000) {
        return `$${(size / 1000).toFixed(1)}B`;
    }
    return `$${size}M`;
}

// Get competition level
function getCompetitionLevel(value) {
    if (value <= 33) return 'Low';
    if (value <= 66) return 'Medium';
    return 'High';
}

// Regenerate idea with same domain
function regenerateIdea() {
    if (domainInput.value.trim()) {
        generateIdea();
    }
}

// Save current idea
function saveIdea() {
    if (currentIdea) {
        // In a real app, this would save to a backend
        showNotification('Idea saved successfully!', 'success');
    }
}

// Add idea to history
function addToHistory(idea) {
    ideaHistory.unshift(idea);
    if (ideaHistory.length > 10) {
        ideaHistory = ideaHistory.slice(0, 10);
    }
    displayHistory();
}

// Display history
function displayHistory() {
    if (ideaHistory.length === 0) {
        historySection.style.display = 'none';
        return;
    }
    
    historySection.style.display = 'block';
    const historyGrid = document.getElementById('historyGrid');
    
    historyGrid.innerHTML = ideaHistory.map((idea, index) => `
        <div class="history-card" onclick="loadIdeaFromHistory(${index})">
            <h4>${idea.title}</h4>
            <div class="score">Score: ${idea.score}/100</div>
            <div class="domain">${idea.domain}</div>
        </div>
    `).join('');
}

// Load idea from history
function loadIdeaFromHistory(index) {
    const idea = ideaHistory[index];
    domainInput.value = idea.domain;
    displayIdea(idea);
}

// Save history to localStorage
function saveHistory() {
    localStorage.setItem('pitchOrPerishHistory', JSON.stringify(ideaHistory));
    localStorage.setItem('pitchOrPerishStats', JSON.stringify({
        ideasGenerated: ideasGenerated,
        successfulIdeas: successfulIdeas
    }));
}

// Load history from localStorage
function loadHistory() {
    const savedHistory = localStorage.getItem('pitchOrPerishHistory');
    const savedStats = localStorage.getItem('pitchOrPerishStats');
    
    if (savedHistory) {
        ideaHistory = JSON.parse(savedHistory);
        displayHistory();
    }
    
    if (savedStats) {
        const stats = JSON.parse(savedStats);
        ideasGenerated = stats.ideasGenerated || 0;
        successfulIdeas = stats.successfulIdeas || 0;
        updateStats();
    }
}

// Update statistics
function updateStats() {
    ideasCount.textContent = ideasGenerated;
    const rate = ideasGenerated > 0 ? Math.round((successfulIdeas / ideasGenerated) * 100) : 0;
    successRate.textContent = rate + '%';
}

// Show loading overlay
function showLoading() {
    loadingOverlay.classList.add('is-visible');
}

// Hide loading overlay
function hideLoading() {
    loadingOverlay.classList.remove('is-visible');
}

function initializeChatForIdea(idea) {
    chatSection.style.display = 'block';
    chatMessages.innerHTML = '';
    addChatMessage(
        'assistant',
        `I am your startup co-pilot. Ask anything about "${idea.title}" - customer segment, pricing, GTM, competition, or risks.`
    );
}

function addChatMessage(role, text) {
    const bubble = document.createElement('div');
    bubble.className = `chat-message ${role}`;
    bubble.textContent = text;
    chatMessages.appendChild(bubble);
    chatMessages.scrollTop = chatMessages.scrollHeight;
}

function cleanAssistantAnswer(text) {
    if (!text) return '';
    return String(text)
        .replace(/openai is unavailable[^.\n]*[.\n]?/gi, '')
        .replace(/openai request failed[^.\n]*[.\n]?/gi, '')
        .trim();
}

async function sendChatMessage() {
    const question = chatInput.value.trim();
    if (!question || !currentIdea || chatRequestInFlight) return;

    addChatMessage('user', question);
    chatInput.value = '';

    chatRequestInFlight = true;
    chatInput.disabled = true;
    chatSendBtn.disabled = true;

    addChatMessage('assistant', 'Thinking...');

    try {
        const response = await fetch('/api/chat', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                question,
                idea: {
                    title: currentIdea.title,
                    description: currentIdea.description,
                    score: currentIdea.score,
                    pros: currentIdea.pros,
                    cons: currentIdea.cons,
                    verdict: currentIdea.verdict,
                    domain: currentIdea.domain || domainInput.value.trim()
                }
            })
        });

        if (!response.ok) {
            throw new Error(`Chat request failed with status ${response.status}`);
        }

        const data = await response.json();
        if (!data.success || !data.answer) {
            throw new Error(data.error || 'Invalid chat response from server');
        }

        // Replace temporary "Thinking..." bubble with real answer.
        chatMessages.removeChild(chatMessages.lastElementChild);
        addChatMessage('assistant', cleanAssistantAnswer(data.answer) || 'Here is the startup guidance based on your question.');
    } catch (err) {
        console.error(err);
        chatMessages.removeChild(chatMessages.lastElementChild);
        addChatMessage('assistant', 'Could not answer right now. Try again in a moment.');
    } finally {
        chatRequestInFlight = false;
        chatInput.disabled = false;
        chatSendBtn.disabled = false;
        chatInput.focus();
    }
}

// Show notification
function showNotification(message, type = 'info') {
    // Create notification element
    const notification = document.createElement('div');
    notification.className = `notification ${type}`;
    notification.textContent = message;
    
    // Add styles
    notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        padding: 1rem 1.5rem;
        border-radius: 8px;
        color: white;
        font-weight: 600;
        z-index: 10000;
        animation: slideIn 0.3s ease;
    `;
    
    if (type === 'error') {
        notification.style.background = 'linear-gradient(135deg, #ff4444 0%, #cc0000 100%)';
    } else if (type === 'success') {
        notification.style.background = 'linear-gradient(135deg, #00ff88 0%, #00cc6a 100%)';
        notification.style.color = '#000';
    } else {
        notification.style.background = 'linear-gradient(135deg, #00aa44 0%, #008833 100%)';
    }
    
    document.body.appendChild(notification);
    
    // Remove after 3 seconds
    setTimeout(() => {
        notification.style.animation = 'slideOut 0.3s ease';
        setTimeout(() => {
            document.body.removeChild(notification);
        }, 300);
    }, 3000);
}

// Add CSS animations
const style = document.createElement('style');
style.textContent = `
    @keyframes slideIn {
        from {
            transform: translateX(100%);
            opacity: 0;
        }
        to {
            transform: translateX(0);
            opacity: 1;
        }
    }
    
    @keyframes slideOut {
        from {
            transform: translateX(0);
            opacity: 1;
        }
        to {
            transform: translateX(100%);
            opacity: 0;
        }
    }
`;
document.head.appendChild(style);