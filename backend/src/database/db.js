/**
 * DB portable (MySQL o PostgreSQL) usando Knex, manteniendo API tipo sqlite (`get`, `all`, `run`)
 * para minimizar cambios en controladores y evitar SQL específico del motor.
 *
 * Config:
 * - DATABASE_URL (mysql://... o postgres://...) o, si no aplica, Postgres por URL.
 * - MySQL: si MYSQL_HOST, MYSQL_USER y MYSQL_DATABASE están definidos, se usan siempre
 *   (así una DATABASE_URL vieja en el panel no pisa la contraseña con @/# en MYSQL_PASSWORD).
 */

const dns = require('dns');
const knex = require('knex');
const { ensureMigrations } = require('./migrate');

function isMysqlSslDisabled() {
    return process.env.DATABASE_SSL_DISABLE === 'true';
}

/** Evita que el cliente salga por IPv6 si el servidor solo tiene permisos para IPv4 (error 1045 confuso). */
function preferMysqlIpv4() {
    if (isMysqlSslDisabled()) return;
    try {
        dns.setDefaultResultOrder('ipv4first');
    } catch {
        // Node < 17
    }
}

/**
 * mysql://user:pass@host:3306/dbname — user/pass deben ir URL-encoded si tienen @, #, etc.
 */
function parseMysqlUrl(connectionUrl) {
    const u = new URL(connectionUrl);
    if (u.protocol !== 'mysql:') {
        throw new Error('DATABASE_URL MySQL debe usar el esquema mysql://');
    }
    const pathDb = u.pathname && u.pathname.length > 1 ? u.pathname.slice(1).split('/')[0] : '';
    const database = pathDb ? decodeURIComponent(pathDb.split('?')[0]) : undefined;
    return {
        host: u.hostname,
        port: u.port ? Number(u.port) : 3306,
        user: decodeURIComponent(u.username || ''),
        password: u.password !== '' ? decodeURIComponent(u.password) : '',
        ...(database ? { database } : {}),
    };
}

function hasExplicitMysqlEnv() {
    const h = process.env.MYSQL_HOST && String(process.env.MYSQL_HOST).trim();
    const u = process.env.MYSQL_USER && String(process.env.MYSQL_USER).trim();
    const d = process.env.MYSQL_DATABASE && String(process.env.MYSQL_DATABASE).trim();
    return Boolean(h && u && d);
}

function createKnex() {
    const url = process.env.DATABASE_URL && String(process.env.DATABASE_URL).trim();

    if (url && (url.startsWith('postgres://') || url.startsWith('postgresql://'))) {
        const sslDisabled = process.env.DATABASE_SSL_DISABLE === 'true';
        return knex({
            client: 'pg',
            connection: {
                connectionString: url,
                ssl: sslDisabled ? false : { rejectUnauthorized: false },
            },
            pool: { min: 0, max: process.env.DB_POOL_MAX ? Number(process.env.DB_POOL_MAX) : 10 },
        });
    }

    if (hasExplicitMysqlEnv()) {
        const mysqlConn = {
            host: String(process.env.MYSQL_HOST).trim(),
            port: process.env.MYSQL_PORT ? Number(process.env.MYSQL_PORT) : 3306,
            user: String(process.env.MYSQL_USER).trim(),
            password:
                process.env.MYSQL_PASSWORD !== undefined ? String(process.env.MYSQL_PASSWORD) : '',
            database: String(process.env.MYSQL_DATABASE).trim(),
        };
        if (!isMysqlSslDisabled()) {
            preferMysqlIpv4();
            mysqlConn.ssl = { rejectUnauthorized: false };
        }
        return knex({
            client: 'mysql2',
            connection: mysqlConn,
            pool: { min: 0, max: process.env.DB_POOL_MAX ? Number(process.env.DB_POOL_MAX) : 10 },
        });
    }

    if (url) {
        // mysql://... (Postgres ya resuelto arriba)
        // MySQL remoto: TLS + host/puerto explícitos (más fiable que uri+ssl en mysql2/Knex)
        if (isMysqlSslDisabled()) {
            return knex({
                client: 'mysql2',
                connection: url,
                pool: { min: 0, max: process.env.DB_POOL_MAX ? Number(process.env.DB_POOL_MAX) : 10 },
            });
        }
        preferMysqlIpv4();
        let parsed;
        try {
            parsed = parseMysqlUrl(url);
        } catch (e) {
            throw new Error(`[database] ${e.message}`);
        }
        return knex({
            client: 'mysql2',
            connection: {
                ...parsed,
                ssl: { rejectUnauthorized: false },
            },
            pool: { min: 0, max: process.env.DB_POOL_MAX ? Number(process.env.DB_POOL_MAX) : 10 },
        });
    }

    // Fallback MySQL explícito
    const mysqlConn = {
        host: process.env.MYSQL_HOST,
        port: process.env.MYSQL_PORT ? Number(process.env.MYSQL_PORT) : 3306,
        user: process.env.MYSQL_USER,
        password: process.env.MYSQL_PASSWORD,
        database: process.env.MYSQL_DATABASE,
    };
    if (!isMysqlSslDisabled()) {
        preferMysqlIpv4();
        mysqlConn.ssl = { rejectUnauthorized: false };
    }
    return knex({
        client: 'mysql2',
        connection: mysqlConn,
        pool: { min: 0, max: process.env.DB_POOL_MAX ? Number(process.env.DB_POOL_MAX) : 10 },
    });
}

const kx = createKnex();

function normalizeArgs(params, cb) {
    if (typeof params === 'function') {
        return [[], params];
    }
    return [params || [], cb];
}

const db = {
    get(sql, params, cb) {
        const [p, fn] = normalizeArgs(params, cb);
        if (!fn) return;
        kx.raw(sql, p)
            .then((result) => {
                const rows = Array.isArray(result) ? result[0] : result.rows;
                fn(null, rows && rows[0] ? rows[0] : undefined);
            })
            .catch((err) => fn(err));
    },
    all(sql, params, cb) {
        const [p, fn] = normalizeArgs(params, cb);
        if (!fn) return;
        kx.raw(sql, p)
            .then((result) => {
                const rows = Array.isArray(result) ? result[0] : result.rows;
                fn(null, rows || []);
            })
            .catch((err) => fn(err));
    },
    run(sql, params, cb) {
        const [p, fn] = normalizeArgs(params, cb);
        kx.raw(sql, p)
            .then((result) => {
                if (!fn) return;
                const ctx = {
                    lastID: undefined,
                    changes: 0,
                };
                if (Array.isArray(result)) {
                    // mysql2
                    const r = result[0];
                    ctx.lastID = typeof r.insertId === 'number' ? r.insertId : undefined;
                    ctx.changes = typeof r.affectedRows === 'number' ? r.affectedRows : 0;
                } else {
                    // pg: rowCount
                    ctx.changes = typeof result.rowCount === 'number' ? result.rowCount : 0;
                }
                fn.call(ctx, null);
            })
            .catch((err) => fn && fn.call({ lastID: undefined, changes: 0 }, err));
    },
    _knex: kx,
    async close() {
        await kx.destroy();
    },
};

async function ensureSchema() {
    // users
    const hasUsers = await kx.schema.hasTable('users');
    if (!hasUsers) {
        await kx.schema.createTable('users', (t) => {
            t.increments('id').primary();
            t.string('name', 255).notNullable();
            t.string('username', 255).notNullable().unique();
            t.string('password', 255).notNullable();
            t.string('role', 20).notNullable(); // admin|cajero|contador
            t.string('status', 20).notNullable().defaultTo('active'); // active|inactive
        });
        await kx.schema.alterTable('users', (t) => {
            t.index(['role']);
            t.index(['status']);
        });
    }

    const hasCompanies = await kx.schema.hasTable('companies');
    if (!hasCompanies) {
        await kx.schema.createTable('companies', (t) => {
            t.increments('id').primary();
            t.string('ruc', 20).notNullable().unique();
            t.string('name', 255).notNullable();
            t.string('manager', 255);
            t.string('address', 255);
            t.string('phone', 50);
        });
    }

    const hasDrivers = await kx.schema.hasTable('drivers');
    if (!hasDrivers) {
        await kx.schema.createTable('drivers', (t) => {
            t.increments('id').primary();
            t.string('name', 255).notNullable();
            t.string('last_name', 255).notNullable();
            t.string('nickname', 255);
            t.string('phone', 50);
        });
    }

    const hasVehicles = await kx.schema.hasTable('vehicles');
    if (!hasVehicles) {
        await kx.schema.createTable('vehicles', (t) => {
            t.increments('id').primary();
            t.string('plate', 20).notNullable().unique();
            t.string('type', 20).notNullable(); // auto|camioneta
            t.integer('company_id').unsigned().nullable().references('id').inTable('companies').onDelete('SET NULL');
            t.integer('driver_id').unsigned().nullable().references('id').inTable('drivers').onDelete('SET NULL');
        });
    }

    const hasTerminals = await kx.schema.hasTable('terminals');
    if (!hasTerminals) {
        await kx.schema.createTable('terminals', (t) => {
            t.increments('id').primary();
            t.string('name', 255).notNullable().unique();
            t.string('city', 255).notNullable();
            t.string('address', 255);
        });
    }

    // Seed terminales (idempotente, sin SQL específico)
    const terminalCountRow = await kx('terminals').count({ c: '*' }).first().catch(() => ({ c: 0 }));
    const terminalCount = Number(terminalCountRow && (terminalCountRow.c || terminalCountRow.count || 0));
    if (terminalCount === 0) {
        await kx('terminals').insert([
            { name: 'Terminal Lima', city: 'Lima' },
            { name: 'Terminal Huancayo', city: 'Huancayo' },
        ]);
    }

    const hasTickets = await kx.schema.hasTable('tickets');
    if (!hasTickets) {
        await kx.schema.createTable('tickets', (t) => {
            t.increments('id').primary();
            t.string('code', 50).notNullable().unique();
            t.string('plate', 20).notNullable();
            t.string('company', 255);
            t.string('driver_name', 255);
            t.string('driver_nickname', 255);
            t.string('vehicle_type', 50);
            t.integer('passengers');
            t.string('departure_terminal', 255).notNullable();
            t.string('departure_date', 20).notNullable();
            t.string('departure_time', 20).notNullable();
            t.decimal('amount_charged', 10, 2).notNullable();
            t.integer('departure_cashier_id').unsigned().notNullable().references('id').inTable('users');
            t.string('status', 20).notNullable().defaultTo('active'); // active|used|voided
            t.integer('arrival_cashier_id').unsigned().nullable().references('id').inTable('users');
            t.string('arrival_date', 40);
            t.string('arrival_terminal', 255);
            t.text('void_reason');
        });
        await kx.schema.alterTable('tickets', (t) => {
            t.index(['departure_date']);
            t.index(['status']);
            t.index(['code']);
        });
    }

    const hasNotifications = await kx.schema.hasTable('notifications');
    if (!hasNotifications) {
        await kx.schema.createTable('notifications', (t) => {
            t.increments('id').primary();
            t.integer('user_id').unsigned().nullable().references('id').inTable('users').onDelete('SET NULL');
            t.string('role', 20);
            t.string('title', 255).notNullable();
            t.text('message').notNullable();
            t.boolean('is_read').notNullable().defaultTo(false);
            t.timestamp('created_at').notNullable().defaultTo(kx.fn.now());
        });
        await kx.schema.alterTable('notifications', (t) => {
            t.index(['role']);
            t.index(['is_read']);
        });
    }

    const hasAudit = await kx.schema.hasTable('audit_logs');
    if (!hasAudit) {
        await kx.schema.createTable('audit_logs', (t) => {
            t.increments('id').primary();
            t.integer('user_id').unsigned().nullable();
            t.string('username', 255);
            t.string('role', 20);
            t.string('action', 50).notNullable();
            t.string('entity', 50).notNullable();
            t.string('entity_id', 100);
            t.string('ip', 100);
            t.text('user_agent');
            t.text('metadata');
            t.timestamp('created_at').notNullable().defaultTo(kx.fn.now());
        });
        await kx.schema.alterTable('audit_logs', (t) => {
            t.index(['created_at']);
            t.index(['user_id']);
            t.index(['entity', 'entity_id']);
        });
    }
}

// Esquema base (AUTO_SCHEMA) y siempre migraciones incrementales (arrival_points, tickets.*, etc.)
const databaseBootstrap =
    process.env.AUTO_SCHEMA === 'true'
        ? ensureSchema().then(() => ensureMigrations(kx))
        : ensureMigrations(kx);

db.ready = databaseBootstrap;

module.exports = db;
