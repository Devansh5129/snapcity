const express = require("express");

const {
    searchWithAI
} = require("../controllers/aiController");

const router = express.Router();

// POST /api/ai/search
router.post("/search", searchWithAI);

module.exports = router;
