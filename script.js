// Настройки Яндекс Cloud (ЗАМЕНИ НА СВОИ!!!)
const YANDEX_API_KEY = 'AQVNyEPW5q_Zr3hDx6YcsfjqKg64nylCXL6WY12_';
const FOLDER_ID = 'aje4bg53c9iqlpdssb5c';

// Элементы интерфейса
const startBtn = document.getElementById('startBtn');
const stopBtn = document.getElementById('stopBtn');
const statusDiv = document.getElementById('status');
const messagesDiv = document.getElementById('messages');
const textInput = document.getElementById('textInput');
const sendBtn = document.getElementById('sendBtn');

// Переменные для распознавания речи
let recognition;
let isRecording = false;

// Инициализация распознавания речи (Yandex SpeechKit STT)
function initSpeechRecognition() {
    // Используем браузерное распознавание, так как API Яндекса требует streaming,
    // для простоты используем Web Speech API, но с русским языком.
    if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
        alert('Ваш браузер не поддерживает распознавание речи');
        return;
    }
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    recognition = new SpeechRecognition();
    recognition.lang = 'ru-RU';
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
        isRecording = true;
        statusDiv.textContent = 'Слушаю...';
        startBtn.disabled = true;
        stopBtn.disabled = false;
    };

    recognition.onend = () => {
        isRecording = false;
        statusDiv.textContent = 'Готов';
        startBtn.disabled = false;
        stopBtn.disabled = true;
    };

    recognition.onresult = (event) => {
        const text = event.results[0][0].transcript;
        addMessage(text, 'user');
        statusDiv.textContent = 'Распознано: ' + text;
        // Отправляем запрос к YandexGPT
        askYandexGPT(text);
    };

    recognition.onerror = (event) => {
        statusDiv.textContent = 'Ошибка: ' + event.error;
        console.error(event);
    };
}

// Функция добавления сообщения в чат
function addMessage(text, sender) {
    const msgDiv = document.createElement('div');
    msgDiv.classList.add('message', sender);
    msgDiv.textContent = text;
    messagesDiv.appendChild(msgDiv);
    messagesDiv.scrollTop = messagesDiv.scrollHeight;
}

// Функция отправки запроса к YandexGPT
async function askYandexGPT(prompt) {
    statusDiv.textContent = 'Думаю...';
    const url = 'https://llm.api.cloud.yandex.net/foundationModels/v1/completion';
    const body = {
        modelUri: `gpt://${FOLDER_ID}/yandexgpt-lite`,
        completionOptions: {
            stream: false,
            temperature: 0.6,
            maxTokens: 1000
        },
        messages: [
            {
                role: 'system',
                text: 'Ты — JARVIS, полезный ассистент. Отвечай на русском языке кратко и по делу.'
            },
            {
                role: 'user',
                text: prompt
            }
        ]
    };

    try {
        const response = await fetch(url, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Api-Key ${YANDEX_API_KEY}`
            },
            body: JSON.stringify(body)
        });
        const data = await response.json();
        if (data.result && data.result.message && data.result.message.text) {
            const answer = data.result.message.text;
            addMessage(answer, 'assistant');
            statusDiv.textContent = 'Ответ получен';
            // Озвучиваем ответ
            speakText(answer);
        } else {
            throw new Error('Неверный ответ от API');
        }
    } catch (error) {
        statusDiv.textContent = 'Ошибка: ' + error.message;
        console.error(error);
        addMessage('Извините, произошла ошибка. Попробуйте позже.', 'assistant');
    }
}

// Функция синтеза речи (Yandex SpeechKit TTS)
async function speakText(text) {
    statusDiv.textContent = 'Озвучиваю...';
    const url = 'https://tts.api.cloud.yandex.net/speech/v1/tts:synthesize';
    const formData = new FormData();
    formData.append('text', text);
    formData.append('voice', 'alena'); // можно сменить: alena, filipp, oksana и др.
    formData.append('emotion', 'neutral');
    formData.append('format', 'oggopus');
    formData.append('lang', 'ru-RU');
    formData.append('folderId', FOLDER_ID);

    try {
        const response = await fetch(url, {
            method: 'POST',
            headers: {
                'Authorization': `Api-Key ${YANDEX_API_KEY}`
            },
            body: formData
        });
        if (!response.ok) throw new Error('Ошибка синтеза');
        const audioBlob = await response.blob();
        const audioUrl = URL.createObjectURL(audioBlob);
        const audio = new Audio(audioUrl);
        audio.onended = () => {
            statusDiv.textContent = 'Готов';
        };
        audio.play();
    } catch (error) {
        statusDiv.textContent = 'Ошибка озвучки';
        console.error(error);
    }
}

// Обработчики кнопок
startBtn.addEventListener('click', () => {
    if (!recognition) initSpeechRecognition();
    recognition.start();
});

stopBtn.addEventListener('click', () => {
    if (recognition && isRecording) {
        recognition.stop();
    }
});

sendBtn.addEventListener('click', () => {
    const text = textInput.value.trim();
    if (text) {
        addMessage(text, 'user');
        textInput.value = '';
        askYandexGPT(text);
    }
});

textInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        sendBtn.click();
    }
});

// Инициализация
initSpeechRecognition();
