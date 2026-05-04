const db = require('../database/db');
const { writeAudit } = require('../services/auditService');
const {
    expectedCashierTerminalForValidation,
    terminalsMatch,
} = require('../constants/routeHubs');
const { canonicalizePlate, stripPlateAlnum, plateEqualsNormalizedSql } = require('../utils/platePeru');
const { resolveFare, isFormalDriverFromVehicle } = require('../services/fareService');
const { maxPassengersForVehicle } = require('../constants/vehiclePassengers');

const kx = db._knex;

exports.getAll = (req, res) => {
    db.all('SELECT * FROM tickets ORDER BY id DESC', [], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
};

exports.getById = (req, res) => {
    db.get('SELECT * FROM tickets WHERE id = ?', [req.params.id], (err, row) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!row) return res.status(404).json({ message: 'Ticket not found' });
        res.json(row);
    });
};

exports.getByCode = (req, res) => {
    db.get('SELECT * FROM tickets WHERE code = ?', [req.params.code], (err, row) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!row) return res.status(404).json({ message: 'Ticket not found' });
        res.json(row);
    });
};

// Generar ticket (origen → llegada)
exports.create = async (req, res) => {
    if (!['admin', 'cajero'].includes(req.user.role)) {
        return res.status(403).json({ message: 'No autorizado para emitir tickets.' });
    }

    const {
        plate,
        company,
        driver_name,
        driver_nickname,
        vehicle_type,
        passengers,
        departure_terminal: bodyDeparture,
        departure_date,
        departure_time,
        arrival_point_id,
        driver_id: bodyDriverId,
        amount_charged: bodyAmount,
        pago_llamador: bodyPagoLlamador,
    } = req.body;

    let pago_llamador =
        bodyPagoLlamador != null && String(bodyPagoLlamador).trim() !== '' ? String(bodyPagoLlamador).trim().slice(0, 255) : null;
    if (pago_llamador) {
        const normalized = pago_llamador.replace(',', '.');
        if (!/^\d+(\.\d{1,2})?$/.test(normalized)) {
            return res.status(400).json({ message: 'Pago llamador: solo números (opcional, hasta 2 decimales).' });
        }
    }

    const plateNorm = canonicalizePlate(plate);
    if (!plateNorm) {
        return res.status(400).json({
            message: 'Placa inválida. Use 6 caracteres alfanuméricos en formato XXX-XXX (ej. A3W-XU5).',
        });
    }
    const plateStrip = stripPlateAlnum(plateNorm);

    let departure_terminal = (bodyDeparture || '').trim();
    if (req.user.role === 'cajero') {
        if (!req.user.terminal_id || !req.user.terminal_name) {
            return res.status(403).json({ message: 'Su usuario cajero no tiene terminal asignada. Contacte al administrador.' });
        }
        departure_terminal = req.user.terminal_name;
    } else if (req.user.role === 'admin') {
        if (!departure_terminal) {
            return res.status(400).json({ message: 'Seleccione la terminal de origen.' });
        }
    }

    const apId = Number(arrival_point_id);
    if (!apId || Number.isNaN(apId)) {
        return res.status(400).json({ message: 'Debe seleccionar un punto de llegada.' });
    }

    try {
        const arrivalPoint = await kx('arrival_points').where('id', apId).first();
        if (!arrivalPoint) {
            return res.status(400).json({ message: 'Punto de llegada no válido.' });
        }
        const arrival_point_summary = `${arrivalPoint.place_name}, ${arrivalPoint.department}`;

        const vehicle = await kx('vehicles')
            .whereRaw(`${plateEqualsNormalizedSql('plate')} = ?`, [plateStrip])
            .first();
        if (!vehicle) {
            return res.status(400).json({
                message: 'La placa no está registrada. Registre el vehículo en Administración → Vehículos.',
            });
        }

        const driverId = vehicle.driver_id != null ? Number(vehicle.driver_id) : bodyDriverId != null ? Number(bodyDriverId) : null;

        const termRow = await kx('terminals').where({ name: departure_terminal }).first();
        if (!termRow) {
            return res.status(400).json({ message: 'Terminal de origen no reconocida en el catálogo.' });
        }

        const amount_charged =
            bodyAmount != null && bodyAmount !== '' ? Number(bodyAmount) : NaN;
        if (!Number.isFinite(amount_charged) || amount_charged <= 0) {
            return res.status(400).json({ message: 'Indique un monto válido mayor que cero (soles).' });
        }

        const paxNum = parseInt(passengers, 10);
        if (!Number.isFinite(paxNum) || paxNum < 1) {
            return res.status(400).json({ message: 'Indique la cantidad de pasajeros (entero mayor o igual a 1).' });
        }
        const { max: maxPax, ok: hasSeatCap } = maxPassengersForVehicle(vehicle);
        if (!hasSeatCap) {
            return res.status(400).json({
                message:
                    'El vehículo no tiene cantidad de asientos registrada. Complétela en Administración → Vehículos antes de emitir tickets.',
            });
        }
        if (paxNum > maxPax) {
            return res.status(400).json({
                message: `La cantidad de pasajeros no puede superar ${maxPax} (asientos registrados del vehículo).`,
            });
        }

        const activeConflict = await kx('tickets')
            .where({ status: 'active' })
            .where((qb) => {
                qb.whereRaw(`${plateEqualsNormalizedSql('plate')} = ?`, [plateStrip]);
                if (driverId) qb.orWhere('driver_id', driverId);
            })
            .first();
        if (activeConflict) {
            return res.status(400).json({
                message:
                    'Ya existe un ticket activo (en viaje) para esta placa o el conductor asignado. Cierre la llegada o anule el ticket anterior.',
            });
        }

        const inserted = await kx.transaction(async (trx) => {
            const seqRow = await trx('app_sequences').where('name', 'ticket_correlative').forUpdate().first();
            if (!seqRow) {
                throw new Error('Secuencia de tickets no inicializada. Ejecute migraciones (AUTO_SCHEMA).');
            }
            const next = Number(seqRow.value) + 1;
            await trx('app_sequences').where('name', 'ticket_correlative').update({ value: next });

            const code = `TKT-${String(next).padStart(6, '0')}`;

            const row = {
                code,
                correlative_number: next,
                plate: plateNorm,
                company: company || null,
                driver_name,
                driver_nickname: driver_nickname || null,
                vehicle_type: vehicle_type || null,
                passengers: paxNum,
                departure_terminal,
                departure_date,
                departure_time,
                amount_charged,
                departure_cashier_id: req.user.id,
                status: 'active',
                arrival_point_id: apId,
                arrival_point_summary,
                driver_id: driverId,
                pago_llamador,
            };

            let ticketId;
            if (kx.client.config.client === 'pg') {
                const r = await trx('tickets').insert(row).returning('id');
                ticketId = r[0].id;
            } else {
                const ins = await trx('tickets').insert(row);
                ticketId = Array.isArray(ins) ? ins[0] : ins;
            }

            return { id: ticketId, code, correlative_number: next };
        });

        writeAudit({
            req,
            action: 'create',
            entity: 'ticket',
            entityId: inserted.code,
            metadata: { plate: plateNorm, departure_terminal, amount_charged, arrival_point_id: apId },
        }).catch(() => {});

        res.status(201).json({
            id: inserted.id,
            code: inserted.code,
            correlative_number: inserted.correlative_number,
            plate: plateNorm,
            departure_terminal,
            arrival_point_summary,
            amount_charged,
            status: 'active',
            pago_llamador,
        });
    } catch (e) {
        if (e.code === '23505' || e.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({ message: 'Código duplicado. Reintente.' });
        }
        return res.status(500).json({ error: e.message || 'Error al crear ticket' });
    }
};

/** Vista previa del cobro (mismo criterio que al emitir). */
exports.computeFare = async (req, res) => {
    if (!['admin', 'cajero'].includes(req.user.role)) {
        return res.status(403).json({ message: 'No autorizado.' });
    }

    const { departure_terminal: bodyDeparture, arrival_point_id, passengers, plate } = req.body;

    let departure_terminal = (bodyDeparture || '').trim();
    if (req.user.role === 'cajero') {
        if (!req.user.terminal_name) {
            return res.status(403).json({ message: 'Su usuario cajero no tiene terminal asignada.' });
        }
        departure_terminal = req.user.terminal_name;
    } else if (!departure_terminal) {
        return res.json({ ok: false, amount: null, is_formal: null, message: 'Seleccione la terminal de origen.' });
    }

    const apId = Number(arrival_point_id);
    if (!apId || Number.isNaN(apId)) {
        return res.json({ ok: false, amount: null, is_formal: null, message: 'Seleccione un punto de llegada.' });
    }

    const plateNorm = canonicalizePlate(plate);
    if (!plateNorm) {
        return res.json({ ok: false, amount: null, is_formal: null, message: 'Placa inválida o incompleta.' });
    }
    const plateStrip = stripPlateAlnum(plateNorm);

    const p = Number(passengers);
    if (!Number.isFinite(p) || p < 1) {
        return res.json({ ok: false, amount: null, is_formal: null, message: 'Indique al menos 1 pasajero.' });
    }

    try {
        const vehicle = await kx('vehicles')
            .whereRaw(`${plateEqualsNormalizedSql('plate')} = ?`, [plateStrip])
            .first();
        if (!vehicle) {
            return res.json({
                ok: false,
                amount: null,
                is_formal: null,
                message: 'La placa no está registrada; no se puede calcular el tipo de conductor ni el cobro.',
            });
        }

        const termRow = await kx('terminals').where({ name: departure_terminal }).first();
        if (!termRow) {
            return res.json({ ok: false, amount: null, is_formal: null, message: 'Terminal de origen no reconocida.' });
        }

        const isFormal = isFormalDriverFromVehicle(vehicle);
        const fareResult = await resolveFare(kx, {
            departureTerminalId: termRow.id,
            arrivalPointId: apId,
            isFormal,
            passengers: p,
        });
        if (fareResult.error) {
            return res.json({ ok: false, amount: null, is_formal: isFormal, message: fareResult.error });
        }

        res.json({
            ok: true,
            amount: fareResult.amount,
            is_formal: isFormal,
            message: isFormal ? 'Conductor formal (empresa ligada al vehículo).' : 'Conductor informal (sin empresa ligada).',
        });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
};

// Validar Ticket (Llegada)
exports.validate = async (req, res) => {
    const { code, arrival_terminal } = req.body;
    const rawCode = String(code || '').trim();
    if (!rawCode) return res.status(400).json({ message: 'Código de ticket requerido.' });

    const arrival_cashier_id = req.user.id;
    const arrival_date = new Date().toISOString().split('T')[0];
    const arrival_time = new Date().toTimeString().split(' ')[0];
    const arrivalStamp = `${arrival_date} ${arrival_time}`;

    try {
        const ticket = await kx('tickets').where({ code: rawCode }).first();
        if (!ticket) return res.status(404).json({ message: 'Ticket no existe.' });
        if (ticket.status === 'used') {
            return res.status(400).json({ message: 'Este ticket ya fue usado (Vehículo ya llegó).' });
        }
        if (ticket.status === 'voided') {
            return res.status(400).json({ message: 'Este ticket fue anulado.' });
        }

        let arrivalTerminalFinal;
        const expectedForCajero = expectedCashierTerminalForValidation(ticket);

        if (req.user.role === 'cajero') {
            if (!req.user.terminal_name) {
                return res.status(403).json({ message: 'Cajero sin terminal asignada.' });
            }
            if (expectedForCajero && !terminalsMatch(req.user.terminal_name, expectedForCajero)) {
                return res.status(403).json({
                    message: `Este ticket debe registrarse en la terminal: ${expectedForCajero}. Acérquese a esa ventanilla o solicite ayuda.`,
                });
            }
            arrivalTerminalFinal = req.user.terminal_name;
        } else {
            arrivalTerminalFinal = (arrival_terminal || '').trim();
            if (!arrivalTerminalFinal) {
                return res.status(400).json({ message: 'Terminal de llegada requerida.' });
            }
        }

        const n = await kx('tickets')
            .where({ code: rawCode, status: 'active' })
            .update({
                status: 'used',
                arrival_cashier_id,
                arrival_date: arrivalStamp,
                arrival_terminal: arrivalTerminalFinal,
            });

        if (!n) return res.status(400).json({ message: 'No se pudo registrar la llegada.' });

        const updated = await kx('tickets').where({ code: rawCode }).first();
        writeAudit({
            req,
            action: 'validate',
            entity: 'ticket',
            entityId: rawCode,
            metadata: {
                arrival_terminal: arrivalTerminalFinal,
                departure_terminal: ticket.departure_terminal,
                arrival_point_summary: ticket.arrival_point_summary,
                validation_rule_terminal: expectedForCajero || ticket.departure_terminal,
            },
        }).catch(() => {});

        res.json({ message: 'Llegada registrada exitosamente.', ticket: updated });
    } catch (e) {
        return res.status(500).json({ error: e.message });
    }
};

exports.voidTicket = (req, res) => {
    const { code, void_reason } = req.body;
    const void_user_name = req.user.name;
    const void_user_role = req.user.role;

    const reason = (void_reason || '').trim();
    if (void_user_role === 'cajero' && !reason) {
        return res.status(400).json({ message: 'El cajero debe indicar el motivo de la anulación.' });
    }
    const finalReason = reason || 'Anulado por administrador';

    db.run(
        `UPDATE tickets SET status = 'voided', void_reason = ?
         WHERE code = ? AND status = 'active'`,
        [finalReason, code],
        function (err) {
            if (err) return res.status(500).json({ error: err.message });

            if (this.changes === 0) {
                return db.get('SELECT * FROM tickets WHERE code = ?', [code], (getErr, ticket) => {
                    if (getErr) return res.status(500).json({ error: getErr.message });
                    if (!ticket) return res.status(404).json({ message: 'Ticket no existe.' });
                    return res.status(400).json({ message: 'Solo se pueden anular tickets activos.' });
                });
            }

            const title = 'Ticket Anulado';
            const message = `El usuario ${void_user_name} ha anulado el ticket ${code}. Motivo: ${finalReason}`;

            db.run(
                `INSERT INTO notifications (role, title, message) VALUES (?, ?, ?)`,
                ['admin', title, message],
                (notifyErr) => {
                    if (notifyErr) {
                        // eslint-disable-next-line no-console
                        console.error('Error creating notification:', notifyErr);
                    }
                    writeAudit({
                        req,
                        action: 'void',
                        entity: 'ticket',
                        entityId: code,
                        metadata: { void_reason: finalReason },
                    }).catch(() => {});
                    res.json({ message: 'Ticket anulado correctamente y administrador notificado.', code });
                }
            );
        }
    );
};
