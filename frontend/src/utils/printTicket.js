import { formatPlateDisplay } from './platePeru';
import logoTicketUrl from '../assets/logoAmerica.webp';

function escapeHtml(s) {
    return String(s)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

/** Texto de terminal de origen para ticket / vistas. */
export function getTicketSalidaText(ticket) {
    const s = ticket?.departure_terminal;
    return s != null && String(s).trim() !== '' ? String(s).trim() : '—';
}

/** Texto de destino (punto de llegada). */
export function getTicketLlegadaText(ticket) {
    const s = ticket?.arrival_point_summary || ticket?.arrival_point;
    return s != null && String(s).trim() !== '' ? String(s).trim() : '—';
}

/** Misma línea de ruta que en listados compactos (salida — llegada). */
export function getTicketRutaLine(ticket) {
    const salida = getTicketSalidaText(ticket);
    const llegada = getTicketLlegadaText(ticket);
    if (salida !== '—' && llegada !== '—') return `${salida} — ${llegada}`;
    if (salida !== '—') return `${salida} — (punto llegada)`;
    return '—';
}

function getPagoLlamadorDisplay(ticket) {
    const a = ticket?.pago_llamador != null ? String(ticket.pago_llamador).trim() : '';
    if (a) return a;
    const b = ticket?._pagoLlamador != null ? String(ticket._pagoLlamador).trim() : '';
    return b || null;
}

/** Monto pago llamador con prefijo S/. (vista previa e impresión). */
export function formatPagoLlamadorSoles(raw) {
    if (raw == null) return null;
    const s = String(raw).trim().replace(',', '.');
    if (!s) return null;
    const n = parseFloat(s);
    if (!Number.isFinite(n)) return `S/. ${s}`;
    return `S/. ${n.toFixed(2)}`;
}

/**
 * Genera y abre una ventana de impresión con el ticket formateado.
 * @param {object} ticket datos persistidos + opcional _pagoLlamador (compat. solo cliente)
 */
export const printTicket = (ticket) => {
    const plateShown = ticket.plate ? formatPlateDisplay(ticket.plate) : '--';
    const salida = escapeHtml(getTicketSalidaText(ticket));
    const llegada = escapeHtml(getTicketLlegadaText(ticket));

    const correl = ticket.correlative_number != null ? String(ticket.correlative_number) : '—';
    const pagoLlamador = getPagoLlamadorDisplay(ticket);

    const html = `
<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <title>Ticket ${ticket.code}</title>
    <style>
        @page { size: 80mm auto; margin: 5mm; }
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { font-family: 'Courier New', monospace; font-size: 12px; color: #000; background: #fff; }
        .ticket { width: 70mm; padding: 4mm; }
        .header { text-align: center; border-bottom: 2px dashed #000; padding-bottom: 6px; margin-bottom: 8px; }
        .header .logo { max-width: 100%; height: auto; max-height: 58px; object-fit: contain; display: inline-block; mix-blend-mode: normal; }
        .code { text-align: center; margin: 8px 0; font-size: 18px; font-weight: bold; letter-spacing: 2px; border: 2px solid #000; padding: 6px; }
        .field { display: flex; justify-content: space-between; margin-bottom: 4px; gap: 6px; }
        .field.llamador { flex-wrap: nowrap; align-items: baseline; }
        .field.llamador .label { flex-shrink: 0; }
        .field.llamador span:last-child { white-space: nowrap; text-align: right; }
        .field.ruta { flex-direction: column; align-items: stretch; }
        .field.ruta .label { margin-bottom: 2px; }
        .label { font-weight: bold; }
        .divider { border-top: 1px dashed #000; margin: 6px 0; }
        .footer { text-align: center; font-size: 10px; margin-top: 8px; padding-top: 6px; border-top: 2px dashed #000; }
        .amount { text-align: center; font-size: 20px; font-weight: bold; margin: 8px 0; }
    </style>
</head>
<body>
<div class="ticket">
    <div class="header">
        <img class="logo" src="${logoTicketUrl}" alt="" />
    </div>
    <div class="field"><span class="label">N° correlativo:</span><span>${correl}</span></div>
    <div class="code">${ticket.code}</div>
    <div class="divider"></div>
    <div class="field ruta"><span class="label">Origen:</span><span>${salida}</span></div>
    <div class="field ruta"><span class="label">Llegada:</span><span>${llegada}</span></div>
    <div class="divider"></div>
    <div class="field"><span class="label">Placa:</span><span>${plateShown}</span></div>
    <div class="field"><span class="label">Empresa:</span><span>${ticket.company || 'Independiente'}</span></div>
    <div class="field"><span class="label">Conductor:</span><span>${ticket.driver_name || '--'}</span></div>
    <div class="field"><span class="label">Apelativo:</span><span>${ticket.driver_nickname || '--'}</span></div>
    <div class="divider"></div>
    <div class="field"><span class="label">Tipo:</span><span>${ticket.vehicle_type || '--'}</span></div>
    <div class="field"><span class="label">Pasajeros:</span><span>${ticket.passengers || '0'}</span></div>
    <div class="divider"></div>
    <div class="field"><span class="label">Fecha:</span><span>${ticket.departure_date || '--'}</span></div>
    <div class="field"><span class="label">Hora:</span><span>${ticket.departure_time || '--'}</span></div>
    <div class="divider"></div>
    ${pagoLlamador ? `<div class="field llamador"><span class="label">Pago llamador:</span><span>${escapeHtml(formatPagoLlamadorSoles(pagoLlamador))}</span></div><div class="divider"></div>` : ''}
    <div class="amount">S/ ${parseFloat(ticket.amount_charged || 0).toFixed(2)}</div>
    <div class="footer">
        <p>Ticket de uso interno para canjear con un comprobante de pago</p>
        <p style="margin-top:4px; font-size:9px;">${new Date().toLocaleString('es-PE')}</p>
    </div>
</div>
<script>
    window.onload = function() { window.print(); window.close(); }
</script>
</body>
</html>`;

    const printWindow = window.open('', '_blank', 'width=350,height=600');
    if (!printWindow) {
        alert('No se pudo abrir la ventana de impresión. Por favor permita las ventanas emergentes para este sitio.');
        return;
    }
    printWindow.document.write(html);
    printWindow.document.close();
};
