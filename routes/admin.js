// backend/routes/admin.js
const express = require('express');
const Url = require('../models/Url');
const router = express.Router();

// Simple authentication middleware (for demo purposes)
const adminAuth = (req, res, next) => {
    const adminKey = req.headers['admin-key'] || req.query.adminKey;
    
    // Use environment variable for admin key
    if (adminKey !== process.env.ADMIN_KEY) {
        return res.status(401).json({ error: 'Unauthorized access' });
    }
    
    next();
};

// GET /api/admin/urls - List all shortened URLs with analytics
router.get('/urls', adminAuth, async (req, res) => {
    try {
        const { page = 1, limit = 10, sortBy = 'createdAt', order = 'desc' } = req.query;
        
        const sortOptions = {};
        sortOptions[sortBy] = order === 'desc' ? -1 : 1;
        
        const urls = await Url.find({})
            .sort(sortOptions)
            .limit(limit * 1)
            .skip((page - 1) * limit)
            .select('originalUrl shortCode clicks createdAt updatedAt');
        
        const total = await Url.countDocuments();
        const totalClicks = await Url.aggregate([
            { $group: { _id: null, totalClicks: { $sum: '$clicks' } } }
        ]);
        
        res.json({
            urls,
            pagination: {
                currentPage: page,
                totalPages: Math.ceil(total / limit),
                totalUrls: total,
                limit: parseInt(limit)
            },
            stats: {
                totalUrls: total,
                totalClicks: totalClicks[0]?.totalClicks || 0,
                avgClicksPerUrl: total > 0 ? (totalClicks[0]?.totalClicks || 0) / total : 0
            }
        });
    } catch (error) {
        res.status(500).json({ error: 'Server error' });
    }
});

// GET /api/admin/stats - Get overall statistics
router.get('/stats', adminAuth, async (req, res) => {
    try {
        const totalUrls = await Url.countDocuments();
        const totalClicks = await Url.aggregate([
            { $group: { _id: null, totalClicks: { $sum: '$clicks' } } }
        ]);
        
        // Get top 10 most clicked URLs
        const topUrls = await Url.find({})
            .sort({ clicks: -1 })
            .limit(10)
            .select('originalUrl shortCode clicks');
        
        // Get recent URLs (last 7 days)
        const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
        const recentUrls = await Url.countDocuments({
            createdAt: { $gte: sevenDaysAgo }
        });
        
        // Daily stats for the last 7 days
        const dailyStats = await Url.aggregate([
            {
                $match: {
                    createdAt: { $gte: sevenDaysAgo }
                }
            },
            {
                $group: {
                    _id: {
                        year: { $year: '$createdAt' },
                        month: { $month: '$createdAt' },
                        day: { $dayOfMonth: '$createdAt' }
                    },
                    count: { $sum: 1 },
                    clicks: { $sum: '$clicks' }
                }
            },
            {
                $sort: { '_id.year': 1, '_id.month': 1, '_id.day': 1 }
            }
        ]);
        
        res.json({
            totalUrls,
            totalClicks: totalClicks[0]?.totalClicks || 0,
            avgClicksPerUrl: totalUrls > 0 ? (totalClicks[0]?.totalClicks || 0) / totalUrls : 0,
            recentUrls,
            topUrls,
            dailyStats
        });
    } catch (error) {
        res.status(500).json({ error: 'Server error' });
    }
});

// DELETE /api/admin/urls/:shortCode - Delete a URL (admin only)
router.delete('/urls/:shortCode', adminAuth, async (req, res) => {
    try {
        const deletedUrl = await Url.findOneAndDelete({ 
            shortCode: req.params.shortCode 
        });
        
        if (!deletedUrl) {
            return res.status(404).json({ error: 'URL not found' });
        }
        
        res.json({ message: 'URL deleted successfully', deletedUrl });
    } catch (error) {
        res.status(500).json({ error: 'Server error' });
    }
});

// PUT /api/admin/urls/:shortCode - Update URL (admin only)
router.put('/urls/:shortCode', adminAuth, async (req, res) => {
    try {
        const { originalUrl } = req.body;
        
        const updatedUrl = await Url.findOneAndUpdate(
            { shortCode: req.params.shortCode },
            { originalUrl },
            { new: true }
        );
        
        if (!updatedUrl) {
            return res.status(404).json({ error: 'URL not found' });
        }
        
        res.json({ message: 'URL updated successfully', updatedUrl });
    } catch (error) {
        res.status(500).json({ error: 'Server error' });
    }
});

module.exports = router;
