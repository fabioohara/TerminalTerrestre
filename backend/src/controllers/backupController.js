const { runDailyBackup } = require('../services/backupService');

exports.run = async (req, res) => {
    try {
        const { date } = req.query; // opcional: YYYY-MM-DD
        const result = await runDailyBackup(date);
        res.json({ ok: true, ...result });
    } catch (err) {
        res.status(500).json({ ok: false, message: err.message });
    }
};

