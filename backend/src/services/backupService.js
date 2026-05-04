const { google } = require('googleapis');
const ExcelJS = require('exceljs');
const db = require('../database/db');
const logger = require('../logger');

const STATUS_LABEL = { active: 'EN VIAJE', used: 'COMPLETADO', voided: 'ANULADO' };

function mustGetEnv(name) {
    const v = process.env[name];
    if (!v) throw new Error(`${name} requerido para backups`);
    return v;
}

function getYesterdayISO() {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() - 1);
    return d.toISOString().slice(0, 10); // YYYY-MM-DD
}

async function acquireBackupLock() {
    const kx = db._knex;
    if (!kx) return true;
    const client = kx.client && kx.client.config && kx.client.config.client;
    if (client !== 'mysql2') return true; // lock solo MySQL; en PG se asume 1 instancia o scheduler único
    const result = await kx.raw(`SELECT GET_LOCK('terminal_backup_daily', 0) as locked`);
    const rows = Array.isArray(result) ? result[0] : result.rows;
    return rows && rows[0] && rows[0].locked === 1;
}

async function releaseBackupLock() {
    const kx = db._knex;
    if (!kx) return;
    const client = kx.client && kx.client.config && kx.client.config.client;
    if (client !== 'mysql2') return;
    await kx.raw(`SELECT RELEASE_LOCK('terminal_backup_daily')`);
}

async function fetchTicketsForDate(dateISO) {
    const kx = db._knex;
    const result = await kx.raw(
        `SELECT * FROM tickets WHERE departure_date = ? ORDER BY id ASC`,
        [dateISO]
    );
    const rows = Array.isArray(result) ? result[0] : result.rows;
    return rows || [];
}

async function buildWorkbookBuffer(tickets, dateISO) {
    const wb = new ExcelJS.Workbook();
    wb.creator = 'TerminalTerrestre';
    wb.created = new Date();
    const ws = wb.addWorksheet(`reporte_${dateISO}`);

    ws.columns = [
        { header: 'Código', key: 'code', width: 16 },
        { header: 'Fecha', key: 'departure_date', width: 12 },
        { header: 'Hora', key: 'departure_time', width: 12 },
        { header: 'Placa', key: 'plate', width: 12 },
        { header: 'Terminal Origen', key: 'departure_terminal', width: 18 },
        { header: 'Empresa', key: 'company', width: 22 },
        { header: 'Conductor', key: 'driver_name', width: 22 },
        { header: 'Apelativo', key: 'driver_nickname', width: 18 },
        { header: 'Tipo', key: 'vehicle_type', width: 12 },
        { header: 'Pasajeros', key: 'passengers', width: 10 },
        { header: 'Monto', key: 'amount_charged', width: 12 },
        { header: 'Estado', key: 'status', width: 14 },
        { header: 'Terminal Llegada', key: 'arrival_terminal', width: 18 },
        { header: 'Fecha Llegada', key: 'arrival_date', width: 22 },
        { header: 'Motivo Anulación', key: 'void_reason', width: 28 },
    ];

    ws.getRow(1).font = { bold: true };

    for (const t of tickets) {
        ws.addRow({
            ...t,
            company: t.company || 'Independiente',
            passengers: t.passengers || 0,
            status: STATUS_LABEL[t.status] || t.status,
        });
    }

    ws.autoFilter = 'A1:O1';
    ws.views = [{ state: 'frozen', ySplit: 1 }];

    return wb.xlsx.writeBuffer();
}

async function createDriveClient() {
    const jsonB64 = mustGetEnv('GDRIVE_SERVICE_ACCOUNT_JSON_BASE64');
    const creds = JSON.parse(Buffer.from(jsonB64, 'base64').toString('utf8'));

    const auth = new google.auth.JWT({
        email: creds.client_email,
        key: creds.private_key,
        scopes: ['https://www.googleapis.com/auth/drive.file'],
    });

    return google.drive({ version: 'v3', auth });
}

async function uploadToDrive(buffer, filename) {
    const folderId = mustGetEnv('GDRIVE_FOLDER_ID');
    const drive = await createDriveClient();

    const res = await drive.files.create({
        requestBody: {
            name: filename,
            parents: [folderId],
            mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        },
        media: {
            mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            body: Buffer.from(buffer),
        },
        fields: 'id, name',
    });

    return res.data;
}

async function runDailyBackup(dateISO = getYesterdayISO()) {
    const locked = await acquireBackupLock();
    if (!locked) {
        logger.info('Backup diario omitido: otro proceso ya lo está ejecutando.');
        return { skipped: true };
    }

    try {
        const tickets = await fetchTicketsForDate(dateISO);
        const buffer = await buildWorkbookBuffer(tickets, dateISO);
        const filename = `reporte_${dateISO}.xlsx`;
        const uploaded = await uploadToDrive(buffer, filename);
        logger.info({ dateISO, fileId: uploaded.id, name: uploaded.name }, 'Backup diario subido a Drive');
        return { skipped: false, uploaded };
    } finally {
        await releaseBackupLock();
    }
}

module.exports = { runDailyBackup };

