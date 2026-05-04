const db = require('../database/db');

const kx = db._knex;

exports.getAll = async (req, res) => {
    const userRole = req.user.role;
    const { from, to } = req.query;
    try {
        let q = kx('notifications').where({ role: userRole });
        if (from) {
            const fromVal = from.includes('T') ? from : `${from} 00:00:00`;
            q = q.andWhere('created_at', '>=', fromVal);
        }
        if (to) {
            q = q.andWhere('created_at', '<=', `${to} 23:59:59`);
        }
        const rows = await q.orderBy('created_at', 'desc').limit(200);
        res.json(rows || []);
    } catch (err) {
        console.error('[notificationController.getAll]', err.message);
        return res.status(500).json({ error: err.message });
    }
};

exports.getUnread = async (req, res) => {
    const userId = req.user.id;
    const userRole = req.user.role;
    try {
        const rows = await kx('notifications')
            .where({ is_read: false })
            .andWhere(function () {
                this.where({ user_id: userId }).orWhere({ role: userRole });
            })
            .orderBy('created_at', 'desc')
            .limit(20);
        res.json(rows || []);
    } catch (err) {
        console.error('[notificationController.getUnread]', err.message);
        return res.status(500).json({ error: err.message });
    }
};

exports.markAsRead = async (req, res) => {
    const { id } = req.params;
    try {
        const n = await kx('notifications').where({ id }).update({ is_read: true });
        if (!n) return res.status(404).json({ message: 'Notificación no encontrada' });
        res.json({ message: 'Notificación marcada como leída.' });
    } catch (err) {
        console.error('[notificationController.markAsRead]', err.message);
        return res.status(500).json({ error: err.message });
    }
};

exports.create = async (req, res) => {
    const { user_id, role, title, message } = req.body;
    try {
        const row = {
            user_id: user_id || null,
            role: role || null,
            title,
            message,
        };
        const client = kx.client.config.client;
        let id;
        if (client === 'pg') {
            const ret = await kx('notifications').insert(row).returning('id');
            id = ret[0] ? Number(ret[0].id) : null;
        } else {
            const insertRes = await kx('notifications').insert(row);
            id = Array.isArray(insertRes) ? Number(insertRes[0]) : Number(insertRes);
        }
        res.status(201).json({ id, success: true });
    } catch (err) {
        console.error('[notificationController.create]', err.message);
        return res.status(500).json({ error: err.message });
    }
};
