
const API_BASE_URL = "http://127.0.0.1:5000";

const aiForm = document.getElementById("aiSearchForm");
const aiInput = document.getElementById("aiInput");
const aiMessages = document.getElementById("aiMessages");
const aiResults = document.getElementById("aiResults");
const submitButton = document.getElementById("aiSubmitButton");


// ==========================================
// ADD CHAT MESSAGE
// ==========================================

function addMessage(type, text) {

    const message = document.createElement("div");

    message.className = `ai-message ${type}`;
    message.textContent = text;

    aiMessages.appendChild(message);

    aiMessages.scrollTop = aiMessages.scrollHeight;

    return message;
}


// ==========================================
// CREATE PLACE CARD
// ==========================================

function createPlaceCard(place) {

    const card = document.createElement("article");
    card.className = "ai-place-card";

    // Image section

    const imageWrapper = document.createElement("div");
    imageWrapper.className = "ai-place-image";

    if (typeof place.image === "string" && place.image.trim()) {

        try {

            const imageURL = new URL(place.image);

            if (
                imageURL.protocol === "https:" ||
                imageURL.protocol === "http:"
            ) {

                const image = document.createElement("img");

                image.src = imageURL.href;
                image.alt = place.name || "Place image";
                image.loading = "lazy";

                image.addEventListener("error", function () {
                    image.remove();
                    imageWrapper.textContent = "Image unavailable";
                });

                imageWrapper.appendChild(image);

            } else {

                imageWrapper.textContent = "SnapCity Place";

            }

        } catch (error) {

            imageWrapper.textContent = "SnapCity Place";

        }

    } else {

        imageWrapper.textContent = "SnapCity Place";

    }


    // Card content

    const content = document.createElement("div");
    content.className = "ai-place-content";

    const category = document.createElement("p");
    category.className = "ai-place-category";
    category.textContent = place.category;

    const title = document.createElement("h3");
    title.textContent = place.name;

    const location = document.createElement("p");
    location.className = "ai-place-location";
    location.textContent = `📍 ${place.area}, ${place.city}`;

    const details = document.createElement("div");
    details.className = "ai-place-details";

    const rating = document.createElement("span");
    rating.textContent = `⭐ ${place.rating ?? "Not rated"}`;

    const price = document.createElement("span");

    price.textContent =
        place.price !== null && place.price !== undefined
            ? `₹${place.price}`
            : "Contact for price";

    details.appendChild(rating);
    details.appendChild(price);


    // Details link

    const link = document.createElement("a");

    link.className = "ai-place-link";
    link.textContent = "View Details →";

    if (place._id) {

        link.href =
            `place.html?id=${encodeURIComponent(place._id)}`;

    } else {

        link.textContent = "Details unavailable";

    }


    content.appendChild(category);
    content.appendChild(title);
    content.appendChild(location);
    content.appendChild(details);
    content.appendChild(link);

    card.appendChild(imageWrapper);
    card.appendChild(content);

    return card;
}


// ==========================================
// DISPLAY RESULTS
// ==========================================

function displayResults(data) {

    aiResults.replaceChildren();

    if (data.intent !== "search") {
        return;
    }

    const places = Array.isArray(data.places)
        ? data.places
        : [];

    const heading = document.createElement("h2");

    heading.textContent = `Search Results (${places.length})`;

    aiResults.appendChild(heading);


    // No matching places

    if (places.length === 0) {

        const emptyMessage = document.createElement("p");

        emptyMessage.className = "ai-empty-message";

        const messages = {
            english:
                "No matching places found. Try changing your city, area or budget.",

            hindi:
                "आपकी शर्तों के अनुसार कोई जगह नहीं मिली। अपना शहर, क्षेत्र या बजट बदलकर देखें।",

            hinglish:
                "Aapki requirements ke according koi place nahi mila. Apni search change karke dekhein."
        };

        emptyMessage.textContent =
            messages[data.language] || messages.english;

        aiResults.appendChild(emptyMessage);

        return;
    }


    // Create place grid

    const grid = document.createElement("div");

    grid.className = "ai-place-grid";

    places.forEach(function (place) {

        grid.appendChild(
            createPlaceCard(place)
        );

    });

    aiResults.appendChild(grid);
}


// ==========================================
// SEARCH WITH AI
// ==========================================

async function searchWithAI(message) {

    const loadingMessage = addMessage(
        "assistant",
        "Understanding your request and finding matching places..."
    );

    submitButton.disabled = true;
    submitButton.textContent = "Searching...";

    aiResults.replaceChildren();

    try {

        const response = await fetch(
            `${API_BASE_URL}/api/ai/search`,
            {
                method: "POST",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify({
                    message: message
                })
            }
        );

        const result = await response.json();

        if (!response.ok || !result.success) {

            throw new Error(
                result.message || "AI search failed."
            );

        }

        loadingMessage.remove();

        // Show AI reply

        addMessage(
            "assistant",
            result.reply || "I have processed your request."
        );

        // Display actual MongoDB results

        displayResults(result);

    } catch (error) {

        console.error("SnapCity AI error:", error);

        loadingMessage.remove();

        addMessage(
            "assistant",
            error.message || "Unable to connect to SnapCity AI. Please try again."
        );

    } finally {

        submitButton.disabled = false;
        submitButton.textContent = "Search with AI →";

    }
}


// ==========================================
// FORM SUBMISSION
// ==========================================

aiForm.addEventListener("submit", function (event) {

    event.preventDefault();

    const message = aiInput.value.trim();

    if (!message) {
        return;
    }

    addMessage("user", message);

    aiInput.value = "";

    searchWithAI(message);

});


// ==========================================
// SUGGESTION BUTTONS
// ==========================================

document.querySelectorAll(".ai-prompt").forEach(function (button) {

    button.addEventListener("click", function () {

        aiInput.value = button.dataset.prompt;

        aiInput.focus();

    });

});

// ==========================================
// SNAPCITY VOICE SEARCH
// ==========================================

const voiceButton =
    document.getElementById("voiceButton");

const voiceLanguage =
    document.getElementById("voiceLanguage");

const voiceStatus =
    document.getElementById("voiceStatus");


// Browser speech recognition support

const SpeechRecognitionAPI =
    window.SpeechRecognition ||
    window.webkitSpeechRecognition;

let recognition = null;

let isListening = false;

let voiceBaseText = "";

let voiceErrorOccurred = false;


// ==========================================
// CHECK BROWSER SUPPORT
// ==========================================

if (!SpeechRecognitionAPI) {

    voiceButton.disabled = true;

    voiceStatus.textContent =
        "Voice search is not supported in this browser. Please type your request.";

} else {

    // Initialize speech recognition

    recognition = new SpeechRecognitionAPI();

    recognition.continuous = false;

    recognition.interimResults = true;

    recognition.maxAlternatives = 1;


    // ==========================================
    // START / STOP VOICE SEARCH
    // ==========================================

    voiceButton.addEventListener("click", function () {

        if (isListening) {

            recognition.stop();

            return;

        }

        try {

            voiceErrorOccurred = false;

            voiceBaseText = aiInput.value.trim();

            // Select recognition language

            recognition.lang = voiceLanguage.value;

            // Start microphone recognition

            recognition.start();

        } catch (error) {

            console.error(
                "Voice start error:",
                error
            );

            voiceStatus.textContent =
                "Unable to start microphone. Please try again.";

        }

    });


    // ==========================================
    // WHEN LISTENING STARTS
    // ==========================================

    recognition.onstart = function () {

        isListening = true;

        voiceButton.textContent =
            "⏹ Stop Listening";

        voiceButton.classList.add("recording");

        voiceStatus.textContent =
            "Listening... Speak now.";

    };


    // ==========================================
    // RECOGNIZE SPEECH
    // ==========================================

    recognition.onresult = function (event) {

        let transcript = "";

        for (
            let i = 0;
            i < event.results.length;
            i++
        ) {

            transcript +=
                event.results[i][0].transcript + " ";

        }


        transcript = transcript.trim();


        // Add recognized speech to the search box

        aiInput.value = [
            voiceBaseText,
            transcript
        ]
        .filter(Boolean)
        .join(" ")
        .slice(0, 500);


        if (transcript) {

            voiceStatus.textContent =
                "Speech recognized. You can review the text.";

        }

    };


    // ==========================================
    // HANDLE RECOGNITION ERRORS
    // ==========================================

    recognition.onerror = function (event) {

        console.error(
            "Speech recognition error:",
            event.error
        );

        voiceErrorOccurred = true;


        const errorMessages = {

            "not-allowed":
                "Microphone permission denied. Please allow microphone access.",

            "service-not-allowed":
                "Speech recognition service is unavailable.",

            "audio-capture":
                "No microphone was detected.",

            "no-speech":
                "No speech detected. Please try again.",

            "network":
                "Network error during speech recognition.",

            "language-not-supported":
                "This recognition language is not supported."

        };


        voiceStatus.textContent =
            errorMessages[event.error] ||
            "Voice recognition failed. Please try again.";

    };


    // ==========================================
    // WHEN LISTENING ENDS
    // ==========================================

    recognition.onend = function () {

        isListening = false;

        voiceButton.textContent =
            "🎙 Start Voice Search";

        voiceButton.classList.remove("recording");


        if (!voiceErrorOccurred) {

            if (aiInput.value.trim()) {

                voiceStatus.textContent =
                    "Transcript ready. Review it and click Search with AI.";

            } else {

                voiceStatus.textContent =
                    "No speech captured. Please try again.";

            }

        }


        // Focus the search box

        aiInput.focus();

    };

}


// ==========================================
// STOP VOICE INPUT BEFORE FORM SUBMISSION
// ==========================================

aiForm.addEventListener("submit", function () {

    if (recognition && isListening) {

        recognition.stop();

    }

});
