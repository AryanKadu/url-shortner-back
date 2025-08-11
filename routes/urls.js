// backend/routes/urls.js
const express = require('express');
const shortid = require('shortid');
const Url = require('../models/Url');
const router = express.Router();

// POST /api/shorten
router.post('/shorten', async (req, res) => {
    try {
        const { originalUrl } = req.body;
        
        if (!originalUrl) {
            return res.status(400).json({ error: 'URL is required' });
        }
        
        const shortCode = shortid.generate();
        
        const url = new Url({
            originalUrl,
            shortCode
        });
        
        await url.save();
        
        res.json({
            originalUrl: url.originalUrl,
            shortCode: url.shortCode,
            shortUrl: `https://url-shortner-back-7xsy.onrender.com/${url.shortCode}`
        });
    } catch (error) {
        res.status(500).json({ error: 'Server error' });
    }
});

// GET /:shortcode - Redirect
router.get('/:shortcode', async (req, res) => {
    try {
        const url = await Url.findOne({ shortCode: req.params.shortcode });
        
        if (!url) {
            return res.status(404).json({ error: 'URL not found' });
        }
        
        url.clicks++;
        await url.save();
        
        res.redirect(url.originalUrl);
    } catch (error) {
        res.status(500).json({ error: 'Server error' });
    }
});

module.exports = router;
