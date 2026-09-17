const USE_AI_FALLBACK = true;
const CHAT_HISTORY_STORAGE_KEY = 'cropintel_chat_history';

// Rule-based fallback responses (offline mode)
const RULE_BASED_FALLBACKS = {
  soil: "Healthy soil is essential for good yields. Add organic compost, avoid excessive chemical use, and test soil regularly.",
  crop: "Crop management involves selecting suitable crops for the season, timely sowing, and monitoring pests and diseases.",
  crops: "Proper crop care includes crop rotation, pest control, balanced fertilization, and timely irrigation.",
  water: "Efficient water management includes drip or sprinkler irrigation and avoiding overwatering.",
  irrigation: "Irrigation should be scheduled based on crop growth stage and soil moisture levels.",
  fertilizer: "Fertilizers should be applied based on soil test results. Overuse can damage crops and soil health."
};

const DEFAULT_FALLBACK_MESSAGE =
  "I'm currently running in CropIntel platform assistance mode. Focus on soil health, proper irrigation, timely fertilization, and regular crop monitoring for maximum yields.";

const FALLBACK_MESSAGES = [
  "Try asking about crop diseases, irrigation planning, fertilizer management, or soil health.",
  "You can ask about crop recommendations, weather impact, pest control, or government farming schemes.",
  "Ask me about seasonal crops, disease prevention, or water conservation techniques."
];

const MIN_TYPING_DELAY_MS = 500;

document.addEventListener('DOMContentLoaded', () => {
  const yearElement = document.getElementById('current-year');
  if (yearElement) {
    yearElement.textContent = new Date().getFullYear();
  }

  const chatWindow = document.getElementById('chat-window');
  const chatForm = document.getElementById('chat-form');
  const chatInput = document.getElementById('chat-input');
  const sendBtn = document.getElementById('send-button');
  const clearChatBtn = document.getElementById('clear-chat-btn');

  const jsonChatbot = typeof JSONChatbot !== 'undefined' ? new JSONChatbot() : null;
  let chatHistory = [];

  const persistChatHistory = () => {
    try {
      localStorage.setItem(CHAT_HISTORY_STORAGE_KEY, JSON.stringify(chatHistory));
    } catch (error) {
      console.warn('Unable to persist chat history:', error);
    }
  };

  const loadChatHistory = () => {
    try {
      const rawHistory = localStorage.getItem(CHAT_HISTORY_STORAGE_KEY);
      const parsedHistory = rawHistory ? JSON.parse(rawHistory) : [];
      return Array.isArray(parsedHistory)
        ? parsedHistory.filter((entry) => entry && typeof entry.messageContent === 'string' && (entry.sender === 'user' || entry.sender === 'bot'))
        : [];
    } catch (error) {
      console.warn('Unable to load chat history:', error);
      return [];
    }
  };

  const saveMessageToHistory = (messageContent, sender, time) => {
    chatHistory.push({
      messageContent,
      sender,
      time: time || new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    });
    persistChatHistory();
  };

  const renderSavedHistory = () => {
    if (!chatHistory.length) return false;

    const welcomeMessage = chatWindow.querySelector('.welcome-message');
    if (welcomeMessage) {
      welcomeMessage.remove();
    }

    chatHistory.forEach(({ messageContent, sender, time }) => {
      displayMessage(messageContent, sender, time, false);
    });

    return true;
  };

  const clearChatHistory = () => {
    chatHistory = [];
    persistChatHistory();
    chatWindow.innerHTML = `
      <div class="welcome-message">
        <h3><i class="fas fa-leaf"></i> Welcome to CropIntel Assistant!</h3>
        <p>
          I'm powered by AI to help with all your farming
          questions and guide you through CropIntel platform features.
        </p>

        <div class="suggestions">
          <div class="suggestion">What can I do on CropIntel?</div>
          <div class="suggestion">How to use crop recommendation?</div>
          <div class="suggestion">Best crops for this season?</div>
          <div class="suggestion">Organic pest control methods</div>
          <div class="suggestion">Water conservation techniques</div>
          <div class="suggestion">Soil health improvement</div>
          <div class="suggestion">How to use crop disease detection?</div>
          <div class="suggestion">How does labour scheduling work?</div>
          <div class="suggestion">How to access farmer forum?</div>
          <div class="suggestion">How to check weather updates?</div>
          <div class="suggestion">Government schemes for farmers</div>
          <div class="suggestion">Fertilizer recommendations</div>
        </div>
      </div>
    `;
  };

  function escapeHtml(text) {
    return String(text || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#x27;');
  }

  function displayMessage(messageContent, sender, timeOverride, shouldPersist = true) {
    const messageElement = document.createElement('div');
    messageElement.className = `message ${sender}`;

    const time = timeOverride || new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const name = sender === 'user' ? 'You' : 'CropIntel Assistant';

    const headerDiv = document.createElement('div');
    headerDiv.className = 'message-header';

    const icon = document.createElement('i');
    icon.className = `fas fa-${sender === 'user' ? 'user' : 'robot'}`;
    headerDiv.appendChild(icon);
    headerDiv.appendChild(document.createTextNode(` ${name}`));

    const textDiv = document.createElement('div');
    textDiv.className = 'message-text';
    textDiv.innerHTML = escapeHtml(messageContent).replace(/\n/g, '<br>');

    const timeDiv = document.createElement('div');
    timeDiv.className = 'timestamp';
    timeDiv.textContent = time;

    messageElement.appendChild(headerDiv);
    messageElement.appendChild(textDiv);
    messageElement.appendChild(timeDiv);

    chatWindow.appendChild(messageElement);
    chatWindow.scrollTop = chatWindow.scrollHeight;

    if (shouldPersist) {
      saveMessageToHistory(messageContent, sender, time);
    }
  }

  const showTyping = (labelText) => {
    const typing = document.createElement('div');
    typing.className = 'typing-indicator';
    typing.innerHTML = `<div class="typing-text">${escapeHtml(labelText || 'CropIntel Assistant is typing')}</div><span></span><span></span><span></span>`;
    chatWindow.appendChild(typing);
    chatWindow.scrollTop = chatWindow.scrollHeight;
    return typing;
  };

  const setTypingText = (typingElement, text) => {
    if (!typingElement) return;
    const textElement = typingElement.querySelector('.typing-text');
    if (textElement) {
      textElement.textContent = text;
    }
  };

  const toggleInput = (disable) => {
    if (sendBtn) sendBtn.disabled = disable;
    if (chatInput) chatInput.disabled = disable;
    if (!disable && chatInput) chatInput.focus();
  };

  const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  const getRandomFallbackMessage = () => {
    const randomIndex = Math.floor(Math.random() * FALLBACK_MESSAGES.length);
    return FALLBACK_MESSAGES[randomIndex] || DEFAULT_FALLBACK_MESSAGE;
  };

  const getRuleBasedFallback = (input) => {
    const lowerInput = (input || '').toLowerCase().trim();
    if (['1', '1.', 'option 1', 'option1', 'opt 1', 'opt1', 'first'].includes(lowerInput) || lowerInput.includes('crop') || lowerInput.includes('recommend')) {
      return "🌾 **Option 1: Crop Selection & Cultivation Guide**:\n\n- Rice: Requires clayey/loamy soil, heavy rainfall (150-300mm), and 20-30°C temperature.\n- Wheat: Prefers well-drained loamy soil, cool winters (15-22°C).\n- Cotton: Thrives in deep black cotton soils with warm climate.\n- Maize: Requires well-drained fertile soil with balanced NPK ratio.";
    }
    if (['2', '2.', 'option 2', 'option2', 'opt 2', 'opt2', 'second'].includes(lowerInput) || lowerInput.includes('disease') || lowerInput.includes('blight')) {
      return "🔬 **Option 2: Plant Disease Diagnosis & Treatment Guide**:\n\n- Early & Late Blight: Apply Copper Oxychloride or Mancozeb fungicide.\n- Bacterial Spot: Spray Streptomycin sulfate or Copper hydroxide.\n- Powdery Mildew: Spray Sulfur-based fungicide or Neem oil solution.\n- Leaf Curl Virus: Spray Imidacloprid (0.5ml/L).";
    }
    if (['3', '3.', 'option 3', 'option3', 'opt 3', 'opt3', 'third'].includes(lowerInput) || lowerInput.includes('fertilizer') || lowerInput.includes('soil') || lowerInput.includes('npk')) {
      return "🌱 **Option 3: Soil Health & Fertilizer Management**:\n\n1. Nitrogen (N): Apply Urea (46% N) at basal & tillering stages.\n2. Phosphorus (P): Apply DAP (18-46-0) during sowing.\n3. Potassium (K): Apply MOP (Muriate of Potash).\n4. Soil pH: Optimal range is 6.0 - 7.5.";
    }
    if (['4', '4.', 'option 4', 'option4', 'opt 4', 'opt4', 'fourth'].includes(lowerInput) || lowerInput.includes('loan') || lowerInput.includes('scheme') || lowerInput.includes('kcc')) {
      return "🏦 **Option 4: Agricultural Financial Support & Government Schemes**:\n\n- Kisan Credit Card (KCC): Credit up to ₹3 Lakh at 4% effective interest rate.\n- PM-KISAN: Direct income support of ₹6,000 annually paid in 3 installments.\n- PM Fasal Bima Yojana (PMFBY): Comprehensive crop insurance.";
    }
    if (['5', '5.', 'option 5', 'option5', 'opt 5', 'opt5', 'fifth'].includes(lowerInput) || lowerInput.includes('water') || lowerInput.includes('irrigat')) {
      return "💧 **Option 5: Smart Irrigation & Water Management**:\n\n- Drip Irrigation: Saves up to 60% water while delivering fertigation directly to roots.\n- Sprinkler Systems: Excellent for close-growing crops like wheat & pulses.\n- Optimal Scheduling: Water during early morning or evening hours.";
    }
    for (const keyword in RULE_BASED_FALLBACKS) {
      if (lowerInput.includes(keyword)) {
        return RULE_BASED_FALLBACKS[keyword];
      }
    }
    return getRandomFallbackMessage();
  };

  const resolveLocalResponse = async (input) => {
    if (jsonChatbot) {
      try {
        const details = await jsonChatbot.getResponseDetails(input);
        if (details && details.response) {
          return details.response;
        }
      } catch (error) {
        console.warn('Local response matching failed:', error);
      }
    }
    return getRuleBasedFallback(input);
  };

  const handleSendMessage = async () => {
    if (!chatInput) return;
    const input = chatInput.value.trim();
    const hasImage = Boolean(window.selectedImageBase64);

    if (!input && !hasImage) return;

    if (input.length > 1000) {
      alert('Message too long. Please keep messages under 1000 characters.');
      return;
    }

    displayMessage(input || "Analyzing uploaded image...", 'user');
    chatInput.value = '';
    chatInput.style.height = 'auto';

    const typing = showTyping(hasImage ? 'CropIntel Assistant is analyzing image' : 'CropIntel Assistant is typing');
    toggleInput(true);
    const startedAt = Date.now();

    try {
      let reply = "";

      try {
        setTypingText(typing, hasImage ? 'Analyzing crop image...' : 'Understanding your question...');
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            message: input || "Analyze crop image.",
            image: window.selectedImageBase64 || null
          })
        });

        if (res.ok) {
          const data = await res.json();
          reply = data.reply || "";
        }
      } catch (apiErr) {
        console.warn("Backend API unavailable, using offline fallback response:", apiErr);
      }

      if (!reply) {
        reply = await resolveLocalResponse(input);
      }

      const elapsed = Date.now() - startedAt;
      if (elapsed < MIN_TYPING_DELAY_MS) {
        await delay(MIN_TYPING_DELAY_MS - elapsed);
      }

      displayMessage(reply || DEFAULT_FALLBACK_MESSAGE, 'bot');

      if (typeof clearImage === "function") {
        clearImage();
      }
    } catch (error) {
      console.error('Chatbot Error:', error);
      const fallbackReply = await resolveLocalResponse(input);
      displayMessage(fallbackReply, 'bot');
    } finally {
      if (typing && typing.parentNode) {
        typing.remove();
      }
      toggleInput(false);
    }
  };

  if (chatForm) {
    chatForm.addEventListener('submit', (e) => {
      e.preventDefault();
      handleSendMessage();
    });
  }

  document.addEventListener('click', (e) => {
    const target = e.target.closest('.suggestion');
    if (target && chatInput) {
      chatInput.value = target.textContent.trim();
      handleSendMessage();
    }
  });

  if (chatInput) {
    chatInput.addEventListener('input', function () {
      this.style.height = 'auto';
      this.style.height = this.scrollHeight + 'px';
    });

    chatInput.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        handleSendMessage();
      }
    });
  }

  chatHistory = loadChatHistory();
  setTimeout(() => {
    if (!renderSavedHistory()) {
      displayMessage(
        "Hello! 🌱 I'm CropIntel Assistant, your AI helper for farming guidance and platform features. How can I assist you today?",
        'bot',
        undefined,
        false
      );
    }
  }, 300);

  if (clearChatBtn) {
    clearChatBtn.addEventListener('click', clearChatHistory);
  }

  if (chatInput) {
    chatInput.focus();
  }
});