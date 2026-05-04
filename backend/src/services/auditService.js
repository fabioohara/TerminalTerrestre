const db = require('../database/db');

function safeStringify(obj) {
    try {
        return JSON.stringify(obj);
    } catch {
        return null;
    }
}

function getIp(req) {
    const xf = req.headers['x-forwarded-for'];
    if (typeof xf === 'string' && xf.length > 0) return xf.split(',')[0].trim();
    return req.ip;
}

async function writeAudit({
    req,
    action,
    entity,
    entityId,
    metadata,
    user,
}) {
    const u = user || req.user || {};
    const meta = metadata ? safeStringify(metadata) : null;

    return new Promise((resolve) => {
        db.run(
            `INSERT INTO audit_logs (user_id, username, role, action, entity, entity_id, ip, user_agent, metadata)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                u.id || null,
                u.username || null,
                u.role || null,
                action,
                entity,
                entityId ? String(entityId) : null,
                getIp(req) || null,
                req.headers['user-agent'] || null,
                meta,
            ],
            function () {
                resolve();
            }
        );
    });
}

module.exports = { writeAudit };

