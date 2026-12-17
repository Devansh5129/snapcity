
const Groq = require("groq-sdk");
const Place = require("../models/Place");

const SUPPORTED_CITIES = ["Indore", "Bhopal"];

const SUPPORTED_CATEGORIES = [
    "hostel",
    "mess",
    "restaurant",
    "hospital",
    "clinic",
    "temple"
];


// ==========================================
// STRUCTURED OUTPUT SCHEMA
// ==========================================

const searchSchema = {
    type: "object",
    additionalProperties: false,

    properties: {
        intent: {
            type: "string",
            enum: ["search", "clarify", "unsupported"]
        },

        city: {
            anyOf: [
                {
                    type: "string",
                    enum: ["Indore", "Bhopal"]
                },
                { type: "null" }
            ]
        },

        category: {
            anyOf: [
                {
                    type: "string",
                    enum: [
                        "hostel",
                        "mess",
                        "restaurant",
                        "hospital",
                        "clinic",
                        "temple"
                    ]
                },
                { type: "null" }
            ]
        },

        area: {
            anyOf: [
                { type: "string" },
                { type: "null" }
            ]
        },

        maxPrice: {
            anyOf: [
                { type: "number" },
                { type: "null" }
            ]
        },
        maxPriceInclusive: {
    type: "boolean"
},

        minRating: {
            anyOf: [
                { type: "number" },
                { type: "null" }
            ]
        },

        keywords: {
            type: "array",
            items: {
                type: "string"
            }
        },

        language: {
            type: "string",
            enum: ["english", "hindi", "hinglish"]
        },

        reply: {
            type: "string"
        }
    },

    required: [
        "intent",
        "city",
        "category",
        "area",
        "maxPrice",
        "minRating",
        "keywords",
        "language",
        "reply"
    ]
};


// ==========================================
// REGEX SAFETY
// ==========================================

function escapeRegex(value) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}


// ==========================================
// AI SEARCH CONTROLLER
// ==========================================

const searchWithAI = async (req, res) => {

    try {

        // 1. Validate user input

        const message =
            typeof req.body?.message === "string"
                ? req.body.message.trim()
                : "";

        if (!message) {
            return res.status(400).json({
                success: false,
                message: "Please enter your search request."
            });
        }

        if (message.length > 500) {
            return res.status(400).json({
                success: false,
                message: "Search request must be 500 characters or fewer."
            });
        }


        // 2. Check Groq API key

        if (!process.env.GROQ_API_KEY) {
            return res.status(503).json({
                success: false,
                message: "Groq API key is not configured."
            });
        }


        // 3. Initialize Groq client

        const groq = new Groq({
            apiKey: process.env.GROQ_API_KEY,
            maxRetries: 1,
            timeout: 30000
        });


        // 4. AI instructions

        const instructions = `
You are SnapCity's multilingual place-search assistant.

SnapCity currently supports two cities:
Indore and Bhopal.

You understand:
- English
- Hindi written in Devanagari
- Hinglish written in English letters

Your task is to extract search filters from the user's request.

SUPPORTED CATEGORIES:

hostel: hostel, PG, paying guest, student accommodation
mess: mess, tiffin service, monthly food service
restaurant: restaurant, cafe, dining place
hospital: hospital
clinic: clinic
temple: temple, mandir, मंदिर

RULES:

1. Set intent to "search" only when both a supported
   city and a supported category are identified.

2. Set intent to "clarify" when the user wants to search
   but has not specified a supported city or category.

3. Set intent to "unsupported" when the requested city
   or category is not supported.

4. Extract area only when the user explicitly mentions it.
   Example: near Vijay Nagar = Vijay Nagar.

5. Extract maxPrice only when an actual numeric maximum
   budget is provided.

   Example: under 7000 = 7000.

6. Do not invent budgets from words like cheap or affordable.

7. Extract minRating only when a numeric minimum rating
   is explicitly mentioned.

8. Translate useful Hindi and Hinglish keywords into
   English equivalents where appropriate.

9. Never invent city, category, budget or area values.

10. Use null for fields not specified and an empty array
    when no additional keywords are available.

11. Return the reply in the same language style as the user.

12. Never claim that a place has been found.
    The database search happens after your response.

13. Never invent place names, addresses, prices or ratings.
IMPORTANT JSON OUTPUT RULES:

Return ONLY one valid JSON object.

Do not return:
- Markdown
- Code fences
- Explanations outside JSON
- An object containing only an "answer" field

Always return these exact fields:

{
  "intent": "search",
  "city": "Indore",
  "category": "hostel",
  "area": "Vijay Nagar",
  "maxPrice": 7000,
  "minRating": null,
  "keywords": [],
  "language": "hinglish",
  "reply": "I understood your requirements."
}

All nine keys must always be present.

Use null for unavailable city, category, area,
maxPrice or minRating.

Use an empty array when there are no keywords.

Use a valid boolean-free JSON representation
for all fields except where specified.
`;


        // 5. Send request to Groq

        const completion = await groq.chat.completions.create({

            model:
                process.env.GROQ_MODEL ||
                "qwen/qwen3.8-27b",

            messages: [
                {
                    role: "system",
                    content: instructions
                },
                {
                    role: "user",
                    content: message
                }
            ],

           response_format: {
    type: "json_object"
},

reasoning_effort: "none",
temperature: 0.7

        });


        // 6. Read AI response

        const output =
            completion.choices?.[0]?.message?.content;

        if (!output) {
            throw new Error("Groq returned an empty response.");
        }

        const parsed = JSON.parse(output);

        const requiredFields = [
    "intent",
    "city",
    "category",
    "area",
    "maxPrice",
    "minRating",
    "keywords",
    "language",
    "reply"
];

const missingFields = requiredFields.filter(
    field => !Object.prototype.hasOwnProperty.call(parsed, field)
);

if (missingFields.length > 0) {
    throw new Error(
        "Groq response missing fields: " +
        missingFields.join(", ")
    );
}


        // 7. Validate response

        const intent = [
            "search",
            "clarify",
            "unsupported"
        ].includes(parsed.intent)
            ? parsed.intent
            : "unsupported";

        const language = [
            "english",
            "hindi",
            "hinglish"
        ].includes(parsed.language)
            ? parsed.language
            : "english";

        const reply =
            typeof parsed.reply === "string"
                ? parsed.reply.slice(0, 400)
                : "Please describe what you are looking for.";


        // 8. Handle clarification or unsupported request

        if (intent !== "search") {
            return res.json({
                success: true,
                intent,
                language,
                reply,
                count: 0,
                places: []
            });
        }


        // 9. Validate city and category

        const city = SUPPORTED_CITIES.includes(parsed.city)
            ? parsed.city
            : null;

        const category =
            SUPPORTED_CATEGORIES.includes(parsed.category)
                ? parsed.category
                : null;

        if (!city || !category) {
            return res.json({
                success: true,
                intent: "clarify",
                language,
                reply: "Please specify a supported city and place category.",
                count: 0,
                places: []
            });
        }


        // 10. Validate optional filters

        const area =
            typeof parsed.area === "string"
                ? parsed.area.trim().slice(0, 80)
                : "";

        const maxPrice =
            typeof parsed.maxPrice === "number" &&
            Number.isFinite(parsed.maxPrice) &&
            parsed.maxPrice >= 0 &&
            parsed.maxPrice <= 1000000
                ? parsed.maxPrice
                : null;

        const minRating =
            typeof parsed.minRating === "number" &&
            Number.isFinite(parsed.minRating) &&
            parsed.minRating >= 0 &&
            parsed.minRating <= 5
                ? parsed.minRating
                : null;

        const keywords = Array.isArray(parsed.keywords)
            ? [
                ...new Set(
                    parsed.keywords
                        .filter(item => typeof item === "string")
                        .map(item => item.trim())
                        .filter(
                            item =>
                                item.length > 0 &&
                                item.length <= 60
                        )
                )
            ].slice(0, 5)
            : [];


        // 11. Build MongoDB query ourselves

        const filter = {};

        filter.city = new RegExp(
            "^" + escapeRegex(city) + "$",
            "i"
        );

        filter.category = new RegExp(
            "^" + escapeRegex(category) + "$",
            "i"
        );

        if (area) {
            filter.area = new RegExp(
                escapeRegex(area),
                "i"
            );
        }
if (maxPrice !== null) {
    filter.price = {
        $lte: maxPrice
    };
}

        if (minRating !== null) {
            filter.rating = {
                $gte: minRating
            };
        }

        if (keywords.length > 0) {

            filter.$or = keywords.flatMap(keyword => {

                const regex = new RegExp(
                    escapeRegex(keyword),
                    "i"
                );

                return [
                    { name: regex },
                    { area: regex },
                    { address: regex },
                    { description: regex },
                    { facilities: regex }
                ];

            });

        }


        // 12. Search actual MongoDB records

        const sortOrder =
            maxPrice !== null
                ? { price: 1, rating: -1 }
                : { rating: -1 };

        const places = await Place.find(filter)
            .select(
                "_id name city category area address price rating image"
            )
            .sort(sortOrder)
            .limit(20)
            .lean();


        // 13. Return results

        return res.json({

            success: true,

            intent: "search",

            language,

            reply,

            filters: {
                city,
                category,
                area: area || null,
                maxPrice,
                minRating,
                keywords
            },

            count: places.length,

            places

        });


    } catch (error) {

        console.error(
            "SnapCity AI error:",
            error.message
        );

        const status = error.status === 429 ? 429 : 502;

        return res.status(status).json({
            success: false,
            message:
                status === 429
                    ? "AI usage limit reached. Please try again later."
                    : "AI search is temporarily unavailable."
        });

    }

};


module.exports = {
    searchWithAI
};
