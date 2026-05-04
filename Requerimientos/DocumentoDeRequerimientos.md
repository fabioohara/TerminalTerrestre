# Documento de requerimientos del sistema

**Sistema de control de salidas — Terminal terrestre “Terminal Pérez”**

Documento orientado a **usuarios de negocio y técnicos** que necesitan entender qué debe hacer el sistema y bajo qué condiciones. La implementación concreta está en el código y en el [README del repositorio](../README.md).

---

## 1. Introducción

### 1.1 Propósito del documento

Definir los **requerimientos funcionales y no funcionales** del sistema web para el **control de salidas de vehículos** del terminal terrestre de referencia, con operación entre los ejes **Lima** y **Huancayo** (u otros terminales configurados en catálogo).

El sistema debe permitir registrar y validar salidas, reducir riesgo de cobros no registrados y mantener **trazabilidad** de cada viaje.

### 1.2 Alcance del sistema

- Aplicación **web** accesible desde los terminales con usuarios autorizados.
- Registro de salidas con montos definidos por política de tarifas / operación.
- Emisión de tickets con **código único**.
- Validación de tickets en el terminal de destino (llegada) y actualización de estado.
- Anulación de tickets con sustento y flujo acorde a roles.
- Reportes administrativos y operativos.

**Perfiles previstos:** administrador, contador (visión de reportes), cajero (emisión, validación y operación de caja según permisos).

---

## 2. Descripción general

### 2.1 Objetivos

- Evitar salidas **no registradas** o no respaldadas por ticket.
- Reducir pérdidas por **evasión o errores** de registro.
- Permitir **validación entre terminales** en tiempo casi real (con conexión a Internet).
- Apoyar la **supervisión de recaudación** y la generación de **información para decisiones**.

### 2.2 Usuarios y permisos (resumen)

| Rol | Responsabilidad principal |
|-----|-------------------------|
| **Administrador** | Usuarios, catálogos (empresas, conductores, vehículos, terminales, puntos de llegada, tarifas), reportes amplios, notificaciones y parámetros del sistema. |
| **Contador** | Consulta de reportes de recaudación e historial; sin gestión operativa de emisión en caja salvo lo que defina la política interna. |
| **Cajero** | Emisión de tickets, validación de llegadas (código), anulaciones según reglas, consulta de historial del día u operación asignada. |

Los accesos se controlan por **rol** y, donde aplique, por **terminal asignada** al usuario.

---

## 3. Flujo operativo general

1. En el **terminal de origen**, un cajero registra la salida del vehículo y el cobro según tarifas vigentes.
2. El sistema genera un **ticket** (impresión / PDF) con datos del viaje y un código único.
3. El conductor se presenta en el **terminal de destino** con el ticket.
4. El personal valida el ticket **ingresando el código**.
5. Si el ticket es válido y no está usado ni anulado, se registra la **llegada** y el ticket queda **consumido** (no reutilizable).
6. Si el ticket no existe, ya fue usado o está anulado, el sistema muestra un **mensaje claro de error**.

---

## 4. Requerimientos funcionales

### 4.1 Autenticación

- Acceso con **usuario y contraseña**.
- Cierre de sesión y caducidad de sesión según configuración de seguridad (JWT).
- Menús y acciones visibles según **rol**.

### 4.2 Gestión de usuarios (administrador)

- Alta, edición y baja lógica de usuarios.
- Asignación de **rol** y **terminal** cuando corresponda.

### 4.3 Gestión de empresas de transporte

- CRUD de empresas: datos tales como RUC, nombre, contacto, dirección, teléfono (según modelo de datos implementado).

### 4.4 Vehículos y conductores

- Registro de **conductores** y **vehículos** (placa, tipo, empresa opcional, datos de contacto del conductor).
- Consulta y mantenimiento por personal autorizado.

### 4.5 Emisión de tickets de salida

- Selección de vehículo / conductor y datos del viaje (pasajeros, terminal de salida, punto de llegada, etc., según pantalla de emisión).
- Cálculo o registro del **monto** según **tarifas** configuradas.
- Generación de **código único**; posibilidad de **imprimir** o abrir **PDF** para el pasajero.

### 4.6 Validación de tickets (llegada)

- Entrada por **código**.
- Verificación de existencia, estado y uso previo.
- Registro de fecha/hora y terminal de validación.

### 4.7 Recaudación y anulaciones

- Cada ticket emitido queda asociado a **monto** y **cajero** (y terminal).
- **Anulación** con **motivo / sustento**; según reglas del sistema puede requerirse notificación o acción del administrador.

### 4.8 Reportes

- Recaudación y volumen de operación por **día, mes, año** y filtros por cajero u otros criterios según lo implementado.
- Historial de tickets y exportación donde esté disponible (por ejemplo CSV / descarga desde la interfaz).

### 4.9 Catálogos adicionales (implementación típica)

Para soportar rutas “terminal a terminal” y tarifas:

- **Terminales** del sistema.
- **Puntos de llegada** (ciudades o destinos), con reglas de integridad para terminales **predeterminadas** (por ejemplo Lima / Huancayo): no eliminables; edición restringida de ciertos campos.
- **Tarifas** por combinación origen–destino o reglas equivalentes.

### 4.10 Notificaciones

- Bandeja o listado de notificaciones para administradores (por ejemplo anulaciones pendientes de revisión), según lo implementado.

---

## 5. Requerimientos no funcionales

### 5.1 Plataforma

- Aplicación **web** compatible con navegadores modernos en escritorio y, donde se use, en tablet/móvil para escaneo.

### 5.2 Disponibilidad

- Objetivo de servicio **24/7** acorde al proveedor de hosting y mantenimientos programados.

### 5.3 Seguridad

- Autenticación robusta, **hash de contraseñas**, autorización por rol.
- Comunicación **HTTPS** en producción (responsabilidad conjunta: hosting + configuración del dominio).

### 5.4 Plan de contingencia (sin conexión)

Se recomienda un **procedimiento documentado** (manual operativo) para el caso en que el terminal de destino no tenga Internet al momento de la llegada: registro en soporte físico y **carga posterior** en el sistema, o política interna equivalente. El software puede evolucionar hacia sincronización offline en una fase futura.

### 5.5 Base de datos

- Base de datos **relacional** (MySQL o PostgreSQL) para usuarios, catálogos, tickets, auditoría mínima y configuración.

### 5.6 Rendimiento

- Las operaciones frecuentes (emisión, validación, listados del día) deben completarse en tiempos **cortos** (orden de segundos) en condiciones normales de red y servidor.

### 5.7 Auditoría

- Registro de acciones críticas: emisión, validación, anulaciones y cambios relevantes en maestros, en la medida en que el sistema lo implemente.

---

## 6. Stack tecnológico implementado

La solución en este repositorio utiliza (no es una lista de opciones, sino lo **desplegado**):

| Capa | Tecnología |
|------|------------|
| Frontend | **React** (interfaz), **Vite** (empaquetado), rutas en españaje amigable en URL. |
| Backend | **Node.js**, **Express**, autenticación JWT. |
| Datos | **Knex**; motor **MySQL** o **PostgreSQL**. |
| Despliegue | Un solo servicio Node puede servir API bajo `/api` y la SPA compilada; ver [README](../README.md). |

---

## 7. Mejoras y extensiones futuras

Ideas que pueden priorizarse según presupuesto y operación:

- Modo **offline** con sincronización posterior (más allá del procedimiento manual).
- Integración con **lectores QR** dedicados o apps móvil nativas.
- Reportes adicionales en **PDF** plantilla corporativa o envío automático por correo.
- **Dashboard** más avanzado con alertas predictivas o integración contable externa.

---

## Conclusión

El sistema de control de salidas para el **Terminal Pérez** (referencia) centraliza la **emisión y validación de tickets**, mejora el **control de ingresos** y aporta **trazabilidad** entre terminales. La implementación web con roles diferenciados permite operar en varios puntos geográficos bajo una misma base de datos y reglas de negocio compartidas.

Para **instalación, variables de entorno y puesta en marcha en hosting**, usar siempre el **[README.md](../README.md)** del repositorio como guía técnica principal.
