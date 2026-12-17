
const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");

require("dotenv").config();

// Import routes
const placeRoutes = require("./routes/placeRoutes");
const authRoutes = require("./routes/authRoutes");
const aiRoutes = require("./routes/aiRoutes");

const app = express();


// ==========================================
// CORS CONFIGURATION
// ==========================================

const allowedOrigins = [
    process.env.FRONTEND_URL
].filter(Boolean);

app.use(cors({

    origin: (origin, callback) => {

        const isLocalDevelopment =
            origin &&
            /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin);

        if (
            !origin ||
            isLocalDevelopment ||
            allowedOrigins.includes(origin)
        ) {
            return callback(null, true);
        }

        return callback(
            new Error("Origin not allowed by CORS")
        );

    }

}));


// ==========================================
// MIDDLEWARE
// ==========================================

app.use(express.json({
    limit: "1mb"
}));


// ==========================================
// HEALTH CHECK
// ==========================================

app.get("/", (req, res) => {

    res.json({
        message: "SnapCity API is running"
    });

});

app.get("/health", (req, res) => {

    const databaseConnected =
        mongoose.connection.readyState === 1;

    res.status(databaseConnected ? 200 : 503).json({

        success: databaseConnected,

        server: "running",

        database: databaseConnected
            ? "connected"
            : "disconnected"

    });

});


// ==========================================
// API ROUTES
// ==========================================

app.use("/api/places", placeRoutes);

app.use("/api/auth", authRoutes);

app.use("/api/ai", aiRoutes);


// ==========================================
// SERVER STARTUP
// ==========================================

const PORT = process.env.PORT || 5000;

async function startServer() {

    try {

        if (!process.env.MONGO_URI) {
            throw new Error("MONGO_URI is missing.");
        }

        await mongoose.connect(
            process.env.MONGO_URI
        );

        console.log("MongoDB connected successfully");


        app.listen(PORT, "0.0.0.0", () => {

            console.log(
                `SnapCity server running on port ${PORT}`
            );

        });

    } catch (error) {

        console.error(
            "SnapCity startup failed:",
            error.message
        );

        process.exit(1);

    }

}

startServer();
