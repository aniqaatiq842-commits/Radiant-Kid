
/* =========================================================
   RADIANT KID
   KIDS CHIEF — AI COMPANION
   Students are called CAPTAINS.
   ========================================================= */

"use strict";

const appState = {
    completedActivities: [],
    currentActivity: null,
    currentStep: 0,
    recognition: null,
    isListening: false,
    speechRate: 0.88,
    chatHistory: [],
    activityRequestId: 0,
    savedProgress: {},
    progressSaveQueue: Promise.resolve(),
    progressLoaded: false
};

/* =========================================================
   FALLBACK ACTIVITIES
   ========================================================= */

const activityData = {
    stepwise: {
        title: "StepWise",
        icon: "🪥",
        description: "Let's practise an everyday activity, one small step at a time.",
        prompt: "Brushing teeth: create a simple, safe activity with short steps.",
        steps: [
            { picture: "🪥", text: "Let's find your toothbrush." },
            { picture: "🦷", text: "Put a little toothpaste on your toothbrush. Ask a grown-up if you need help." },
            { picture: "🪥", text: "Brush your teeth gently." },
            { picture: "💧", text: "Rinse your mouth with water." },
            { picture: "⭐", text: "You did it, Captain! Thank you for practising." }
        ]
    },

    feelings: {
        title: "FeelingsBridge",
        icon: "😊",
        description: "Every feeling matters. You can show or tell someone how you feel.",
        prompt: "Recognising and communicating feelings using simple choices.",
        steps: [
            { picture: "😊", text: "I feel happy." },
            { picture: "😢", text: "I feel sad." },
            { picture: "😟", text: "I feel worried." },
            { picture: "😡", text: "I feel angry." },
            { picture: "🤝", text: "I need help. A trusted grown-up can listen." }
        ]
    },

    routine: {
        title: "MyRoutine",
        icon: "🌈",
        description: "Let's make your day easier with a few small steps.",
        prompt: "Create a simple and flexible morning routine for a child.",
        steps: [
            { picture: "🌞", text: "Good morning, Captain. Let's wake up." },
            { picture: "🪥", text: "Now let's brush our teeth." },
            { picture: "👕", text: "Let's get dressed. You can ask for help." },
            { picture: "🥛", text: "It is time for breakfast." },
            { picture: "🎒", text: "Let's get ready for the day." }
        ]
    },

    learning: {
        title: "LearnMyWay",
        icon: "📚",
        description: "Let's discover something new at your own pace.",
        prompt: "Create a simple learning activity for an eight-year-old child.",
        steps: [
            { picture: "📖", text: "Choose something you would like to learn." },
            { picture: "👀", text: "Look carefully at the pictures or words." },
            { picture: "👂", text: "Listen to a short explanation." },
            { picture: "✏️", text: "Try a little practice activity." },
            { picture: "🏆", text: "Amazing effort, Captain. You kept learning!" }
        ]
    }
};

/* =========================================================
   HELPERS
   ========================================================= */

function element(id) {
    return document.getElementById(id);
}

function setText(id, value) {
    const node = element(id);
    if (node) node.textContent = value;
}

function updateCaptainMessage(message) {
    setText("captain-message", message);
}

function updateVoiceStatus(message) {
    setText("voice-status", message);
}

async function readResponse(response) {
    let data;

    try {
        data = await response.json();
    } catch {
        throw new Error("The server returned an invalid response.");
    }

    if (!response.ok) {
        const detail = Array.isArray(data.detail)
            ? data.detail.map(item => item.msg || "Invalid request").join(", ")
            : data.detail || "Request failed.";

        throw new Error(String(detail));
    }

    return data;
}

/* =========================================================
   GEMINI AI CHAT
   POST /api/chat
   ========================================================= */

async function askKidsChief(message) {
    const cleanMessage = String(message || "").trim();

    if (!cleanMessage) return;

    updateCaptainMessage("Kids Chief is thinking... 💗");
    updateVoiceStatus("One moment, Captain.");

    const history = appState.chatHistory.slice(-8);

    try {
        const response = await fetch("/api/chat", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Accept": "application/json"
            },
            body: JSON.stringify({
                message: cleanMessage.slice(0, 2000),
                history: history
            })
        });

        const data = await readResponse(response);
        const reply = String(data.reply || "").trim();

        if (!reply) {
            throw new Error("Kids Chief did not receive a response.");
        }

        appState.chatHistory.push(
            { role: "user", content: cleanMessage.slice(0, 1000) },
            { role: "assistant", content: reply.slice(0, 1000) }
        );

        appState.chatHistory = appState.chatHistory.slice(-8);

        updateCaptainMessage(reply);
        speakText(reply);

        return reply;

    } catch (error) {
        console.error("Kids Chief error:", error);

        const fallback =
            "I'm here with you, Captain! You can choose an activity picture, or try speaking again in a moment.";

        updateCaptainMessage(fallback);

        updateVoiceStatus(
            "AI connection unavailable. Your activities are still ready."
        );

        return null;
    }
}

/* =========================================================
   SPEECH OUTPUT
   ========================================================= */

function speakText(message) {
    if (!("speechSynthesis" in window)) {
        updateVoiceStatus("Voice playback is unavailable. You can read my message.");
        return;
    }

    window.speechSynthesis.cancel();

    const speech = new SpeechSynthesisUtterance(message);

    speech.lang = "en-US";
    speech.rate = appState.speechRate;
    speech.pitch = 1.12;
    speech.volume = 1;

    speech.onstart = () => {
        updateVoiceStatus("🔊 Kids Chief is speaking...");
    };

    speech.onend = () => {
        updateVoiceStatus("💗 I'm ready whenever you are, Captain.");
    };

    speech.onerror = () => {
        updateVoiceStatus("I couldn't play my voice. You can read my message.");
    };

    window.speechSynthesis.speak(speech);
}

function stopSpeechOnly() {
    if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
    }
}

/* =========================================================
   SQLITE PROGRESS API
   GET /api/progress
   POST /api/progress
   ========================================================= */

async function loadSavedProgress() {
    try {
        const response = await fetch("/api/progress", {
            method: "GET",
            headers: {
                "Accept": "application/json"
            },
            credentials: "same-origin"
        });

        const data = await readResponse(response);

        appState.savedProgress = {};
        appState.completedActivities = [];

        const activities = Array.isArray(data.activities)
            ? data.activities
            : [];

        activities.forEach(record => {
            if (!record || !record.activity_key) return;

            appState.savedProgress[record.activity_key] = record;

            if (
                record.is_completed &&
                !appState.completedActivities.includes(record.activity_key)
            ) {
                appState.completedActivities.push(record.activity_key);
            }
        });

        appState.progressLoaded = true;
        updateProgress();

        console.log(
            "Radiant Kid progress restored:",
            activities.length,
            "activity records"
        );

        return activities;

    } catch (error) {
        console.error("Could not load saved progress:", error);
        appState.progressLoaded = false;

        updateVoiceStatus(
            "Saved progress could not be loaded. You can still enjoy your activities."
        );

        return [];
    }
}

function saveActivityProgress(
    activityKey,
    activityName,
    completedSteps,
    totalSteps,
    isCompleted = false
) {
    if (!activityKey || !totalSteps) {
        return Promise.resolve(false);
    }

    const safeCompletedSteps = Math.max(
        0,
        Math.min(Number(completedSteps) || 0, Number(totalSteps))
    );

    const payload = {
        activity_key: activityKey,
        activity_name: activityName,
        completed_steps: safeCompletedSteps,
        total_steps: Number(totalSteps),
        is_completed: Boolean(isCompleted)
    };

    const saveTask = appState.progressSaveQueue.then(async () => {
        const response = await fetch("/api/progress", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Accept": "application/json"
            },
            credentials: "same-origin",
            body: JSON.stringify(payload)
        });

        const data = await readResponse(response);

        appState.savedProgress[activityKey] = {
            activity_key: activityKey,
            activity_name: activityName,
            completed_steps: safeCompletedSteps,
            total_steps: Number(totalSteps),
            is_completed: Boolean(isCompleted),
            updated_at: new Date().toISOString()
        };

        if (isCompleted) {
            if (!appState.completedActivities.includes(activityKey)) {
                appState.completedActivities.push(activityKey);
            }
        } else {
            appState.completedActivities =
                appState.completedActivities.filter(
                    key => key !== activityKey
                );
        }

        updateProgress();
        console.log("Activity progress saved:", data);

        return true;
    });

    appState.progressSaveQueue = saveTask.catch(error => {
        console.error("Could not save activity progress:", error);

        updateVoiceStatus(
            "Your activity is still here, but progress could not be saved. Please try again later."
        );

        return false;
    });

    return appState.progressSaveQueue;
}

/* =========================================================
   START JOURNEY
   ========================================================= */

function startJourney() {
    const activities = element("activities");

    if (activities) {
        activities.scrollIntoView({
            behavior: "smooth",
            block: "start"
        });
    }

    askKidsChief(
        "Welcome me to Radiant Kid. You are Kids Chief and I am a student Captain. Greet me warmly and invite me to choose an activity. Use one or two short sentences."
    );
}

function speakCaptain() {
    askKidsChief(
        "Say hello to me as Kids Chief. I am a student Captain. Ask what I would like help with today. Keep it short and friendly."
    );
}

/* =========================================================
   MICROPHONE INPUT
   ========================================================= */

function listenToCaptain() {
    const SpeechRecognition =
        window.SpeechRecognition ||
        window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
        updateCaptainMessage(
            "Captain, voice input is unavailable in this browser. You can still choose an activity using the pictures."
        );

        updateVoiceStatus("Voice input unavailable. Picture activities are ready.");
        return;
    }

    if (appState.isListening) {
        updateVoiceStatus("🎤 I'm already listening, Captain!");
        return;
    }

    const recognition = new SpeechRecognition();

    appState.recognition = recognition;

    recognition.lang = "en-US";
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
        appState.isListening = true;
        updateVoiceStatus("🎤 I'm listening, Captain!");
    };

    recognition.onresult = event => {
        const words = event.results[0][0].transcript;

        updateCaptainMessage("I heard you, Captain: " + words);

        understandRequest(words);
    };

    recognition.onerror = event => {
        appState.isListening = false;

        if (event.error === "not-allowed") {
            updateVoiceStatus("Microphone permission is blocked. You can use the pictures instead.");
        } else if (event.error === "no-speech") {
            updateVoiceStatus("I didn't hear anything. Would you like to try again?");
        } else {
            updateVoiceStatus("I couldn't hear that clearly. Please try again.");
        }
    };

    recognition.onend = () => {
        appState.isListening = false;
        appState.recognition = null;
    };

    try {
        recognition.start();
    } catch (error) {
        appState.isListening = false;
        updateVoiceStatus("The microphone could not start. Please try again.");
    }
}

function stopCaptain() {
    stopSpeechOnly();

    if (appState.recognition) {
        try {
            appState.recognition.stop();
        } catch (error) {
            console.log("Microphone already stopped.");
        }
    }

    appState.isListening = false;
    appState.recognition = null;

    updateVoiceStatus("⏹ Kids Chief is resting.");
}

/* =========================================================
   SPOKEN REQUESTS GO TO GEMINI
   ========================================================= */

function understandRequest(spokenText) {
    return askKidsChief(spokenText);
}

/* =========================================================
   GEMINI ACTIVITY GENERATION
   POST /api/activity/generate
   ========================================================= */

function extractActivityText(data) {
    if (typeof data === "string") return data;

    const possible = [
        data.activity,
        data.generated_activity,
        data.content,
        data.result,
        data.text,
        data.reply,
        data.message
    ];

    for (const value of possible) {
        if (typeof value === "string" && value.trim()) {
            return value.trim();
        }

        if (value && typeof value === "object") {
            for (const key of ["activity", "text", "content", "result"]) {
                if (typeof value[key] === "string" && value[key].trim()) {
                    return value[key].trim();
                }
            }
        }
    }

    return "";
}

function parseGeneratedSteps(text) {
    const lines = String(text)
        .split(/\r?\n/)
        .map(line => line.trim())
        .filter(Boolean);

    let steps = lines
        .map(line => line.match(/^(?:step\s*)?\d+[.)\-:]\s*(.+)$/i))
        .filter(Boolean)
        .map(match => match[1].trim());

    if (steps.length < 2) {
        steps = lines
            .filter(line => !/^#{1,6}\s/.test(line))
            .filter(line => !/^(title|activity|encouragement|note)\s*:/i.test(line))
            .map(line => line.replace(/^[-*•]\s*/, "").trim())
            .filter(line => line.length > 12);
    }

    return steps.slice(0, 6).map((text, index) => ({
        picture: ["🌟", "👀", "👐", "🎯", "💗", "🏆"][index],
        text: text
    }));
}

async function generateActivityWithGemini(activityName, requestId) {
    const activity = activityData[activityName];

    if (!activity) return;

    updateVoiceStatus("✨ Kids Chief is preparing your activity...");

    try {
        const response = await fetch("/api/activity/generate", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Accept": "application/json"
            },
            body: JSON.stringify({
                activity_name: activity.prompt || activity.title,
                age: 8
            })
        });

        const data = await readResponse(response);

        if (requestId !== appState.activityRequestId) return;

        const generatedText = extractActivityText(data);
        const generatedSteps = parseGeneratedSteps(generatedText);

        if (generatedSteps.length >= 2) {
            activity.steps = generatedSteps;

            activity.description =
                "Kids Chief has prepared some small steps. Go at your own pace.";

            appState.currentStep = Math.min(
                appState.currentStep,
                activity.steps.length - 1
            );

            showCurrentStep();

            updateVoiceStatus(
                data.generated_by === "Gemini"
                    ? "🌟 Gemini created your activity, Captain!"
                    : "🌟 Your AI activity is ready, Captain!"
            );

        } else {
            updateVoiceStatus(
                "Your activity is ready with its picture steps."
            );

            console.warn("Could not parse AI activity:", generatedText);
        }

    } catch (error) {
        console.error("Activity generation error:", error);

        updateVoiceStatus(
            "AI activity generation is unavailable. The ready-made activity is still here."
        );
    }
}

/* =========================================================
   OPEN ACTIVITY
   ========================================================= */

function openActivity(activityName) {
    const activity = activityData[activityName];

    if (!activity) return;

    stopSpeechOnly();

    appState.currentActivity = activityName;

    const saved = appState.savedProgress[activityName];

    appState.currentStep = (
        saved && !saved.is_completed
    )
        ? Math.min(
            Number(saved.completed_steps) || 0,
            activity.steps.length - 1
        )
        : 0;

    const icon = element("modal-icon");
    const title = element("modal-title");
    const description = element("modal-description");
    const modal = element("activity-modal");

    if (icon) icon.textContent = activity.icon;
    if (title) title.textContent = activity.title + " 🌟";
    if (description) description.textContent = activity.description;

    if (modal) modal.hidden = false;

    document.body.style.overflow = "hidden";

    showCurrentStep();

    updateCaptainMessage(
        "Wonderful choice, Captain! Let's do this together."
    );

    speakText(
        "Wonderful choice, Captain! " + activity.description
    );

    const requestId = ++appState.activityRequestId;

    generateActivityWithGemini(activityName, requestId);
}

/* =========================================================
   DISPLAY CURRENT STEP
   ========================================================= */

function showCurrentStep() {
    const activity = activityData[appState.currentActivity];

    if (!activity || !activity.steps.length) return;

    const step = activity.steps[appState.currentStep];

    if (!step) return;

    setText("step-picture", step.picture);
    setText("step-text", step.text);

    setText(
        "step-counter",
        "Step " + (appState.currentStep + 1) +
        " of " + activity.steps.length
    );

    const previous = element("previous-button");
    const next = element("next-button");

    if (previous) {
        previous.disabled = appState.currentStep === 0;
    }

    if (next) {
        next.textContent =
            appState.currentStep === activity.steps.length - 1
                ? "Finish ⭐"
                : "Next step →";
    }
}

/* =========================================================
   SPEAK CURRENT STEP
   ========================================================= */

function speakCurrentStep() {
    const activity = activityData[appState.currentActivity];

    if (!activity) return;

    const step = activity.steps[appState.currentStep];

    if (!step) return;

    updateCaptainMessage(step.text);
    speakText(step.text);
}

/* =========================================================
   NEXT STEP
   ========================================================= */

function nextStep() {
    const activity = activityData[appState.currentActivity];

    if (!activity) return;

    if (appState.currentStep < activity.steps.length - 1) {
        appState.currentStep++;

        showCurrentStep();
        speakCurrentStep();

        saveActivityProgress(
            appState.currentActivity,
            activity.title,
            appState.currentStep,
            activity.steps.length,
            false
        );

    } else {
        finishActivity();
    }
}

/* =========================================================
   PREVIOUS STEP
   ========================================================= */

function previousStep() {
    if (appState.currentStep > 0) {
        appState.currentStep--;

        showCurrentStep();
        speakCurrentStep();

        const activity = activityData[appState.currentActivity];

        if (activity) {
            saveActivityProgress(
                appState.currentActivity,
                activity.title,
                appState.currentStep,
                activity.steps.length,
                false
            );
        }
    }
}

/* =========================================================
   FINISH ACTIVITY
   ========================================================= */

function finishActivity() {
    const activityName = appState.currentActivity;

    if (!activityName) return;

    const activity = activityData[activityName];

    if (!activity) return;

    if (!appState.completedActivities.includes(activityName)) {
        appState.completedActivities.push(activityName);
    }

    updateProgress();

    saveActivityProgress(
        activityName,
        activity.title,
        activity.steps.length,
        activity.steps.length,
        true
    );

    closeActivity();

    const message =
        "Wonderful work, Captain! You completed your activity. Thank you for trying each step. You can be proud of your effort.";

    updateCaptainMessage("🌟 Wonderful effort, Captain! You did it!");

    speakText(message);
}

/* =========================================================
   CLOSE ACTIVITY
   ========================================================= */

function closeActivity() {
    const modal = element("activity-modal");

    if (modal) modal.hidden = true;

    document.body.style.overflow = "";

    stopSpeechOnly();

    appState.currentActivity = null;
    appState.currentStep = 0;
    appState.activityRequestId++;

    updateVoiceStatus(
        "💗 Choose another activity whenever you're ready, Captain!"
    );
}

/* =========================================================
   PROGRESS TRACKER
   ========================================================= */

function updateProgress() {
    const completed = appState.completedActivities.length;
    const total = Object.keys(activityData).length;

    const percentage = (completed / total) * 100;

    const progressFill = element("progress-fill");

    if (progressFill) {
        progressFill.style.width = percentage + "%";
    }

    const message =
        completed + " of " + total + " activities completed";

    setText("progress-text", message);

    const caregiverProgress = element("caregiver-progress");

    if (caregiverProgress) {
        caregiverProgress.textContent =
            message + ". Progress is saved for this browser session.";
    }
}

/* =========================================================
   CAREGIVER AREA
   ========================================================= */

function showCaregiver() {
    updateProgress();

    const modal = element("caregiver-modal");

    if (modal) modal.hidden = false;

    document.body.style.overflow = "hidden";
}

function closeCaregiver() {
    const modal = element("caregiver-modal");

    if (modal) modal.hidden = true;

    document.body.style.overflow = "";
}

/* =========================================================
   WELLKNOWN AI AGENT AND TOOL DISCOVERY
   GET /api/wellknown/search

   Discovery only.
   External agents are NOT executed automatically.
   ========================================================= */

async function searchWellknown(event) {
    if (event) {
        event.preventDefault();
    }

    const queryInput = element("wellknown-query");
    const resultsContainer = element("wellknown-results");
    const status = element("wellknown-status");
    const searchButton = element("wellknown-search-button");

    if (!queryInput || !resultsContainer || !status) {
        return;
    }

    const query = queryInput.value.trim();

    if (query.length < 3) {
        status.textContent = "Please enter at least 3 characters.";
        return;
    }

    resultsContainer.replaceChildren();

    status.textContent = "✨ Searching Wellknown...";

    if (searchButton) {
        searchButton.disabled = true;
        searchButton.textContent = "Searching...";
    }

    try {
        const params = new URLSearchParams({
            q: query,
            limit: "5"
        });

        const response = await fetch(
            "/api/wellknown/search?" + params.toString(),
            {
                method: "GET",
                headers: {
                    "Accept": "application/json"
                },
                credentials: "same-origin"
            }
        );

        const data = await readResponse(response);

        if (!data.success) {
            throw new Error("Wellknown search was unsuccessful.");
        }

        const results = Array.isArray(data.results)
            ? data.results
            : [];

        if (results.length === 0) {
            status.textContent =
                "No matching tools were found. Try a broader search.";

            return;
        }

        status.textContent =
            "🌟 Found " + results.length +
            " tools through Wellknown!";

        results.forEach(tool => {
            const card = document.createElement("div");
            card.className = "wellknown-result-card";

            const name = document.createElement("h4");
            name.textContent = String(tool.name || "Unnamed AI Tool");

            const description = document.createElement("p");
            description.textContent = String(
                tool.description || "No description is available."
            );

            const metadata = document.createElement("p");
            metadata.className = "wellknown-metadata";
            metadata.textContent =
                "Type: " + String(tool.kind || "Not specified") +
                " | Status: " + String(tool.status || "Unknown");

            const id = document.createElement("small");
            id.textContent =
                "Wellknown ID: " + String(tool.id || "Not available");

            card.appendChild(name);
            card.appendChild(description);
            card.appendChild(metadata);
            card.appendChild(id);

            // Only display a link if Wellknown provides a valid HTTPS URL.
            if (typeof tool.url === "string") {
                try {
                    const parsedUrl = new URL(tool.url);

                    if (parsedUrl.protocol === "https:") {
                        const link = document.createElement("a");

                        link.href = parsedUrl.href;
                        link.target = "_blank";
                        link.rel = "noopener noreferrer";
                        link.textContent = "Visit service ↗";

                        card.appendChild(link);
                    }
                } catch (error) {
                    console.warn("Ignoring invalid tool URL.");
                }
            }

            resultsContainer.appendChild(card);
        });

    } catch (error) {
        console.error("Wellknown discovery error:", error);

        status.textContent =
            "We couldn't retrieve tools right now. Please try again.";

    } finally {
        if (searchButton) {
            searchButton.disabled = false;
            searchButton.textContent = "🔎 Discover AI Tools";
        }
    }
}

/* =========================================================
   KEYBOARD ACCESSIBILITY
   ========================================================= */

document.addEventListener("keydown", function(event) {
    if (event.key !== "Escape") return;

    const activityModal = element("activity-modal");
    const caregiverModal = element("caregiver-modal");

    if (activityModal && !activityModal.hidden) {
        closeActivity();
    }

    if (caregiverModal && !caregiverModal.hidden) {
        closeCaregiver();
    }
});

/* =========================================================
   INITIALIZE
   ========================================================= */

document.addEventListener("DOMContentLoaded", function() {
    updateProgress();

    updateCaptainMessage(
        "Hello, Captain! I'm Kids Chief. I'm happy you're here! 🌟"
    );

    updateVoiceStatus(
        "Choose an activity or say hello to Kids Chief."
    );

    loadSavedProgress();

    console.log(
        "Radiant Kid is ready. Kids Chief welcomes all Captains!"
    );
});
