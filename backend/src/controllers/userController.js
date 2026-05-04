const db = require('../database/db');
const bcrypt = require('bcrypt');
const { writeAudit } = require('../services/auditService');

exports.getAll = (req, res) => {
    const sql = `
        SELECT u.id, u.name, u.username, u.role, u.status, u.terminal_id, t.name AS terminal_name
        FROM users u
        LEFT JOIN terminals t ON u.terminal_id = t.id
        WHERE u.status = 'active'
        ORDER BY u.name ASC
    `;
    db.all(sql, [], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
};

exports.getById = (req, res) => {
    const sql = `
        SELECT u.id, u.name, u.username, u.role, u.status, u.terminal_id, t.name AS terminal_name
        FROM users u
        LEFT JOIN terminals t ON u.terminal_id = t.id
        WHERE u.id = ?
    `;
    db.get(sql, [req.params.id], (err, row) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!row) return res.status(404).json({ message: 'User not found' });
        res.json(row);
    });
};

exports.create = async (req, res) => {
    const { name, username, password, role, terminal_id } = req.body;
    const tid = role === 'cajero' ? terminal_id : null;
    try {
        const hashedPassword = await bcrypt.hash(password, 10);
        db.run(
            'INSERT INTO users (name, username, password, role, terminal_id) VALUES (?, ?, ?, ?, ?)',
            [name, username, hashedPassword, role, tid],
            function (err) {
                if (err) {
                    if (err.code === 'ER_DUP_ENTRY' || err.code === '23505' || String(err.message).includes('UNIQUE')) {
                        return res.status(409).json({ message: 'Ese nombre de usuario ya está en uso. Elija otro.' });
                    }
                    return res.status(500).json({ error: err.message });
                }
                writeAudit({
                    req,
                    action: 'create',
                    entity: 'user',
                    entityId: this.lastID,
                    metadata: { username, role, terminal_id: tid },
                }).catch(() => {});
                res.status(201).json({ id: this.lastID, name, username, role, status: 'active', terminal_id: tid });
            }
        );
    } catch (error) {
        res.status(500).json({ error: 'Error processing password' });
    }
};

exports.update = async (req, res) => {
    const { name, username, password, role, terminal_id } = req.body;
    const tid = role === 'cajero' ? terminal_id : null;

    try {
        let query, params;

        if (password && password.trim() !== '') {
            const hashedPassword = await bcrypt.hash(password.trim(), 10);
            query =
                'UPDATE users SET name = ?, username = ?, password = ?, role = ?, terminal_id = ? WHERE id = ?';
            params = [name, username, hashedPassword, role, tid, req.params.id];
        } else {
            query = 'UPDATE users SET name = ?, username = ?, role = ?, terminal_id = ? WHERE id = ?';
            params = [name, username, role, tid, req.params.id];
        }

        db.run(query, params, function (err) {
            if (err) {
                if (err.code === 'ER_DUP_ENTRY' || err.code === '23505' || String(err.message).includes('UNIQUE')) {
                    return res.status(409).json({ message: 'Ese nombre de usuario ya está en uso. Elija otro.' });
                }
                return res.status(500).json({ error: err.message });
            }
            if (this.changes === 0) return res.status(404).json({ message: 'User not found' });
            writeAudit({
                req,
                action: 'update',
                entity: 'user',
                entityId: req.params.id,
                metadata: { username, role, terminal_id: tid },
            }).catch(() => {});
            res.json({ message: 'User updated successfully' });
        });
    } catch (error) {
        res.status(500).json({ error: 'Error processing password hash' });
    }
};

exports.delete = (req, res) => {
    // Usualmente no borramos usuarios por integridad referencial, mejor cambiar status a inactive
    db.run("UPDATE users SET status = 'inactive' WHERE id = ?", [req.params.id], function (err) {
        if (err) return res.status(500).json({ error: err.message });
        if (this.changes === 0) return res.status(404).json({ message: 'User not found' });
        writeAudit({
            req,
            action: 'deactivate',
            entity: 'user',
            entityId: req.params.id,
        }).catch(() => {});
        res.json({ message: 'User deactivated successfully' });
    });
};
