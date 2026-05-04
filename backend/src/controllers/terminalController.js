const db = require('../database/db');
const kx = db._knex;
const { isSystemDefaultTerminal } = require('../constants/terminals');

exports.getAll = async (req, res) => {
    try {
        const terminals = await kx('terminals').select('*').orderBy('name', 'asc');
        const cashiers = await kx('users')
            .select('id', 'name', 'username', 'terminal_id')
            .where({ role: 'cajero', status: 'active' })
            .whereNotNull('terminal_id');

        const byTerm = {};
        for (const c of cashiers) {
            if (!byTerm[c.terminal_id]) byTerm[c.terminal_id] = [];
            byTerm[c.terminal_id].push({ id: c.id, name: c.name, username: c.username });
        }

        const out = terminals.map((t) => ({
            ...t,
            assigned_cashiers: byTerm[t.id] || [],
            is_system_default: isSystemDefaultTerminal(t.name),
        }));
        res.json(out);
    } catch (e) {
        db.all('SELECT * FROM terminals ORDER BY name ASC', [], (err, rows) => {
            if (err) return res.status(500).json({ error: err.message });
            res.json(
                (rows || []).map((t) => ({
                    ...t,
                    assigned_cashiers: [],
                    is_system_default: isSystemDefaultTerminal(t.name),
                }))
            );
        });
    }
};

exports.create = (req, res) => {
    const { name, city, address } = req.body;
    if (!name || !city) return res.status(400).json({ message: 'Nombre y ciudad son requeridos.' });
    db.run('INSERT INTO terminals (name, city, address) VALUES (?, ?, ?)', [name, city, address || ''],
        function(err) {
            if (err) return res.status(500).json({ error: err.message });
            res.status(201).json({ id: this.lastID, name, city, address, assigned_cashiers: [] });
        }
    );
};

exports.update = async (req, res) => {
    const { name, city, address } = req.body;
    try {
        const existing = await kx('terminals').where({ id: req.params.id }).first();
        if (!existing) return res.status(404).json({ message: 'Terminal no encontrada' });
        if (isSystemDefaultTerminal(existing.name) && String(name || '').trim() !== existing.name) {
            return res.status(403).json({
                message: 'No se puede cambiar el nombre de las terminales del sistema (Lima y Huancayo).',
            });
        }
        const n = await kx('terminals')
            .where({ id: req.params.id })
            .update({ name, city, address: address || '' });
        if (!n) return res.status(404).json({ message: 'Terminal no encontrada' });
        res.json({ message: 'Terminal actualizada' });
    } catch (err) {
        return res.status(500).json({ error: err.message });
    }
};

exports.delete = async (req, res) => {
    try {
        const row = await kx('terminals').where({ id: req.params.id }).first();
        if (!row) return res.status(404).json({ message: 'Terminal no encontrada' });
        if (isSystemDefaultTerminal(row.name)) {
            return res.status(403).json({
                message: 'No se pueden eliminar las terminales por defecto (Terminal Lima y Terminal Huancayo).',
            });
        }
        const n = await kx('terminals').where({ id: req.params.id }).delete();
        if (!n) return res.status(404).json({ message: 'Terminal no encontrada' });
        res.json({ message: 'Terminal eliminada' });
    } catch (err) {
        if (err.code === 'ER_ROW_IS_REFERENCED' || err.code === '23503') {
            return res.status(400).json({
                message: 'No se puede eliminar: hay usuarios o datos asociados a esta terminal.',
            });
        }
        return res.status(500).json({ error: err.message });
    }
};
