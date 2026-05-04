const db = require('../database/db');
const kx = db._knex;

function periodRange(period) {
    const today = new Date();
    const end = today.toISOString().split('T')[0];
    let start = end;
    if (period === 'week') {
        const d = new Date(today);
        d.setDate(d.getDate() - 6);
        start = d.toISOString().split('T')[0];
    } else if (period === 'month') {
        const d = new Date(today.getFullYear(), today.getMonth(), 1);
        start = d.toISOString().split('T')[0];
    }
    return { start, end };
}

exports.getDashboardStats = (req, res) => {
    const period = ['day', 'week', 'month'].includes(req.query.period) ? req.query.period : 'day';
    const { start, end } = periodRange(period);
    const month = new Date().toISOString().substring(0, 7);
    const year = new Date().toISOString().substring(0, 4);

    const dateClause = 'departure_date >= ? AND departure_date <= ?';
    const dateParams = [start, end];

    const queries = {
        period_sales: `SELECT SUM(amount_charged) as total FROM tickets WHERE ${dateClause} AND status != 'voided'`,
        period_trips: `SELECT COUNT(*) as total FROM tickets WHERE ${dateClause}`,
        month_sales: `SELECT SUM(amount_charged) as total FROM tickets WHERE departure_date LIKE ? AND status != 'voided'`,
        year_sales: `SELECT SUM(amount_charged) as total FROM tickets WHERE departure_date LIKE ? AND status != 'voided'`,
        by_terminal: `SELECT departure_terminal, COUNT(*) as count FROM tickets WHERE ${dateClause} GROUP BY departure_terminal`,
        by_driver: `SELECT driver_name, plate, COUNT(*) as count FROM tickets WHERE ${dateClause} AND status != 'voided' GROUP BY driver_name, plate`,
        by_company: `SELECT company, COUNT(*) as count FROM tickets WHERE ${dateClause} AND company IS NOT NULL AND company != '' GROUP BY company`,
        by_cashier: `SELECT u.name as cashier_name, SUM(t.amount_charged) as total FROM tickets t JOIN users u ON t.departure_cashier_id = u.id WHERE ${dateClause} AND t.status != 'voided' GROUP BY t.departure_cashier_id, u.name`,
    };

    const results = { period, range: { start, end } };
    let completed = 0;
    const totalQueries = 8;

    const checkComplete = () => {
        if (completed === totalQueries) res.json(results);
    };

    db.get(queries.period_sales, dateParams, (err, row) => {
        results.period_sales = row ? row.total || 0 : 0;
        completed++;
        checkComplete();
    });

    db.get(queries.period_trips, dateParams, (err, row) => {
        results.period_trips = row ? row.total || 0 : 0;
        completed++;
        checkComplete();
    });

    db.get(queries.month_sales, [`${month}%`], (err, row) => {
        results.month_sales = row ? row.total || 0 : 0;
        completed++;
        checkComplete();
    });

    db.get(queries.year_sales, [`${year}%`], (err, row) => {
        results.year_sales = row ? row.total || 0 : 0;
        completed++;
        checkComplete();
    });

    db.all(queries.by_terminal, dateParams, (err, rows) => {
        results.by_terminal = rows || [];
        completed++;
        checkComplete();
    });

    db.all(queries.by_driver, dateParams, (err, rows) => {
        results.by_driver = rows || [];
        completed++;
        checkComplete();
    });

    db.all(queries.by_company, dateParams, (err, rows) => {
        results.by_company = rows || [];
        completed++;
        checkComplete();
    });

    db.all(queries.by_cashier, dateParams, (err, rows) => {
        results.by_cashier = rows || [];
        completed++;
        checkComplete();
    });
};

exports.getDetailedReport = (req, res) => {
    const { startDate, endDate, terminal, cashierId, status } = req.query;

    let query = `SELECT * FROM tickets WHERE 1=1 `;
    const params = [];

    if (startDate) {
        query += ` AND departure_date >= ?`;
        params.push(startDate);
    }
    if (endDate) {
        query += ` AND departure_date <= ?`;
        params.push(endDate);
    }
    if (status && ['active', 'used', 'voided'].includes(status)) {
        query += ` AND status = ?`;
        params.push(status);
    }
    if (terminal) {
        query += ` AND departure_terminal = ?`;
        params.push(terminal);
    }
    if (cashierId) {
        query += ` AND departure_cashier_id = ?`;
        params.push(cashierId);
    }

    if (req.user.role === 'cajero' && req.user.terminal_name) {
        query += ` AND departure_terminal = ?`;
        params.push(req.user.terminal_name);
    }

    query += ` ORDER BY departure_date DESC, departure_time DESC`;

    db.all(query, params, (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
};

function isoDate(d) {
    return d.toISOString().split('T')[0];
}

/** Ingresos agregados para reportes (admin / contador). */
exports.getIncomeAnalytics = async (req, res) => {
    try {
        const preset = ['day', 'month', 'year', 'custom'].includes(req.query.preset) ? req.query.preset : 'custom';
        const today = new Date();
        let start;
        let end;
        if (preset === 'day') {
            start = end = isoDate(today);
        } else if (preset === 'month') {
            start = isoDate(new Date(today.getFullYear(), today.getMonth(), 1));
            end = isoDate(today);
        } else if (preset === 'year') {
            start = `${today.getFullYear()}-01-01`;
            end = isoDate(today);
        } else {
            start = (req.query.start || '').trim();
            end = (req.query.end || '').trim();
            if (!start || !end || start.length < 8 || end.length < 8) {
                return res.status(400).json({ message: 'Indique start y end (YYYY-MM-DD) para el rango personalizado.' });
            }
        }

        if (start > end) {
            return res.status(400).json({ message: 'La fecha inicial no puede ser posterior a la final.' });
        }

        const totalRow = await kx('tickets')
            .whereNot('status', 'voided')
            .whereBetween('departure_date', [start, end])
            .sum({ total: 'amount_charged' })
            .first();
        const total = Number(totalRow?.total || 0);

        const ticketCountRow = await kx('tickets')
            .whereNot('status', 'voided')
            .whereBetween('departure_date', [start, end])
            .count({ c: '*' })
            .first();
        const ticketCount = Number(ticketCountRow?.c || 0);

        const byDayRows = await kx('tickets')
            .whereNot('status', 'voided')
            .whereBetween('departure_date', [start, end])
            .groupBy('departure_date')
            .select('departure_date')
            .sum({ amount: 'amount_charged' })
            .orderBy('departure_date', 'asc');

        const byTerminalRows = await kx('tickets')
            .whereNot('status', 'voided')
            .whereBetween('departure_date', [start, end])
            .groupBy('departure_terminal')
            .select('departure_terminal')
            .sum({ amount: 'amount_charged' })
            .orderByRaw('sum(amount_charged) DESC');

        const num = (v) => Number(v || 0);

        res.json({
            preset,
            range: { start, end },
            total,
            ticket_count: ticketCount,
            byDay: (byDayRows || []).map((r) => ({
                date: r.departure_date,
                amount: num(r.amount),
            })),
            byTerminal: (byTerminalRows || []).map((r) => ({
                terminal: r.departure_terminal,
                amount: num(r.amount),
            })),
        });
    } catch (e) {
        console.error('[reportController.getIncomeAnalytics]', e);
        return res.status(500).json({ error: e.message || 'Error al generar reporte de ingresos' });
    }
};
