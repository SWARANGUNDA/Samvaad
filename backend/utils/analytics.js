const { PostAnalytics } = require('../models');

/**
 * Atomically increments a daily PostAnalytics metric for a post.
 */
async function recordPostMetric(postId, field, delta = 1, transaction = null) {
    const allowed = new Set(['likes', 'comments', 'shares', 'views']);
    if (!allowed.has(field)) return;

    const today = new Date().toISOString().split('T')[0];
    try {
        const opts = transaction ? { transaction } : {};
        const [record] = await PostAnalytics.findOrCreate({
            where: { postId, date: today },
            defaults: { postId, date: today, likes: 0, comments: 0, shares: 0, views: 0 },
            ...opts
        });

        const nextValue = Math.max(0, (record[field] || 0) + delta);
        await record.update({ [field]: nextValue }, opts);
    } catch (err) {
        // Non-fatal: don't break core post interactions if analytics write races
        if (err.name === 'SequelizeUniqueConstraintError') {
            const record = await PostAnalytics.findOne({ where: { postId, date: today }, ...(transaction ? { transaction } : {}) });
            if (record) {
                const nextValue = Math.max(0, (record[field] || 0) + delta);
                await record.update({ [field]: nextValue }, ...(transaction ? [{ transaction }] : []));
            }
        }
    }
}

module.exports = { recordPostMetric };
