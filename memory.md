# 🏛️ Callimar: Sistema de Gestión de Operaciones (PMS)
**Propiedad:** La Quinta Gran Bahía Cuastecomates
**Identidad Visual:** Material Design 3 (MD3) | Color Semilla: `#3C2E59`

---

## 📋 Descripción del Proyecto
Callimar es una plataforma avanzada de gestión hotelera diseñada para optimizar los flujos operativos de "La Quinta Gran Bahía". El sistema centraliza la administración de ingresos, ocupación y servicios mediante una interfaz reactiva basada en Material Design 3, integrando sincronización en tiempo real con Firebase Firestore y procesamiento inteligente de documentos operativos (PDF).

### 📖 Glosario Oficial
*   **Reservación:** Registro formal de una estancia vinculada a un cliente, con fechas y condiciones específicas. Es la entidad principal del sistema.
*   **Folio:** Identificador alfanumérico único e invariable asignado a cada Reservación por el sistema o por el proceso de OCR.
*   **Habitación:** Unidad física de alojamiento; identificada por número y tipo (ej. Deluxe, Villa, Master Suite), gestionada en el Rack visual.
*   **Huésped:** Persona física o jurídica titular de la estancia, de quien se recopilan datos de contacto, fiscales y vehiculares.
*   **PAX:** Desglose del total de ocupantes segmentado por categorías: Adultos (AD), Juniors (JR), Menores (MN) e Infantes (IN).
*   **Estatus:** Estado operativo actual de una Reservación (PENDIENTE, HOSPEDADO, FINALIZADA o CANCELADA).
*   **Check-in / Check-out:** Procesos de registro formal de entrada y salida de los Huéspedes, que gatillan actualizaciones de inventario y generación de documentos.

### 🗄️ Esquema de Base de Datos (Firestore)

#### Colección: `reservaciones`
*   **ID del Documento:** Folio de la Reservación.
*   **Campos:**
    *   `huesped`: Nombre completo en mayúsculas.
    *   `ad`, `jr`, `mn`, `in`: Conteos numéricos de PAX.
    *   `entrada` / `salida`: Fechas en formato `DD/MM/YYYY`. Strict logic in JS protects out > in.
    *   `habitacion`: Número de Habitación asignado (puramente numérico) (o "-" si pendiente).
    *   `tipo`: Clase de habitación (ej. "DELUXE").
    *   `tarifa`: Precio por noche acordado.
    *   `tarifaTotal`: Monto total calculado por la estancia.
    *   `noches`: Duración total de la estancia en días.
    *   `estado`: Estatus actual (ej. "PENDIENTE", "HOSPEDADO", "FINALIZADA").
    *   `desayuno`: Booleano detectado por OCR o asignado manualmente.
    *   `agencia`: Canal de venta (ej. "DIRECTO", "BOOKING").
    *   `notas`: Observaciones adicionales.
    *   **Información de Contacto:** `email`, `tel`, `calle`, `cp`, `municipio`, `estadoLoc`, `pais`.
    *   **Información Vehicular:** `autoMarca`, `autoColor`, `autoPlacas`.
    *   **Cortesías:** `cortesias` (registros de tours o amenidades).
    *   **Historial:** Array de objetos `{ evento, timestamp, detalles }` para auditoría y trazabilidad de cambios.

#### Colección: `habitaciones`
*   **ID del Documento:** Número de Habitación.
*   **Campos:**
    *   `numero`: Identificador físico.
    *   `situacion`: Estado físico (Limpia, Sucia, Bloqueada, Ocupada).
    *   `notasBloqueo`: Motivo de mantenimiento o fuera de servicio.
    *   `ultimaActualizacion`: Timestamp de la última modificación vía Ama de Llaves.
    *   `historial`: Array de eventos operativos asociados a la unidad.

#### Colección: `bloqueos_historial`
*   **Campos:** `habitacion`, `motivo`, `fecha`, `timestamp`.

---

## 🛠️ Tecnologías
- **Frontend:** HTML5, CSS3, JavaScript (ES6+), Carga tradicional de scripts (Compatibilidad).
- **Backend:** Firebase (Firestore, Authentication).
- **UI/UX:** Material Design 3 (Personalizado), Google Fonts (Roboto), Material Symbols Rounded.
- **Librerías:** PDF.js v3.11.174 (Parsing de reportes), Chart.js (Estadísticas).

---

## 🏆 Reglas de Oro y Máximas

### 1. Mantenibilidad Primero
- Estructura modular: separar HTML, CSS y JS en archivos independientes.
- Código limpio, semántico y bien comentado para facilitar la colaboración.
- Nombres descriptivos para variables y funciones; evitar el código monolítico.

### 2. Integridad Funcional
- Nunca romper características existentes durante la refactorización.
- Realizar copias de seguridad antes de cualquier cambio estructural mayor.
- Pruebas manuales exhaustivas después de cada modificación.
- Validación de datos rigurosa y manejo proactivo de errores. (ej. Habitaciones numéricas, Teléfonos purgados a números y guiones).
- Lógica preventiva: Fecha Salida > Llegada siempre estricto antes de impacto a BD.

### 3. Estándares Web Modernos
- Aplicar diseño responsivo (mobile-first) y accesibilidad (ARIA).
- Optimización de rendimiento mediante minimización de llamados redundantes al DOM.

### 4. Colaboración y Versionado
- Commits descriptivos y detallados que reflejen la naturaleza del cambio.
- **Commit y Git Push constantes**: Sincronizar con el repositorio central después de cada avance significativo.
- **Mantener Memoria Actualizada**: Este documento debe reflejar el estado real y las decisiones de diseño en tiempo real.

### 5. UX/UI de Material Design 3
- Seguir estrictamente el sistema de diseño MD3 (colores, tipografía, elevación).
- Implementar "Sticky Footers" en modales para mantener acciones visibles.
- Garantizar feedback visual claro mediante Ripple effects e indicadores de estado.

### 6. Seguridad y Auditoría
- Validación de Habitaciones existentes contra la arquitectura oficial del hotel.
- Registro obligatorio de toda modificación en el historial de Firestore (propiedad `historial`).

---

## 📝 Log de Cambios

### v1.0.14 - Estandarización Modales y OCR [24 de marzo de 2026]
- ✅ **Ajustes del Modelo de Reservas:**
  - Migración al estándar de fechas `DD/MM/YYYY`.
  - Migración de nomenclatura de estatus a `PENDIENTE`, `HOSPEDADO`, y `FINALIZADA`.
  - Eliminación de la clave obsoleta `qres`.
  - Captura inteligente de "Desayuno" desde las Notas (OBSERV) vía expresiones regulares para PDF e integración en UI (Modales).
- ✅ **Restricciones de Interfaz:**
  - Bloqueos de teclado para que Teléfono acepte únicamente números y `-`.
  - Habitaciones obligadas a formato estrictamente numérico (solo dígitos).
  - Bloqueo en tiempo real (lógica DOM `min`) previniendo selecciones de fecha y bloque duro en JS para Salida <= Llegada.

### v1.0.0 - Estructura Modular [21 de marzo de 2026]
- ✅ **Refactorización Arquitectural**
  - Separación del archivo HTML monolítico en componentes modulares.
  - Extracción de CSS inline a `css/style.css` (~1600 líneas).
  - Extracción de JavaScript inline a `js/dashboard.js` (~1300 líneas).
  - Actualización de enlaces en HTML para recursos externos.
  - Creación de backup `Dashboard.html.bak`.
- ✅ **Mejoras de Mantenibilidad**
  - Estructura de carpetas estándar: `css/`, `js/`.
  - Código modular y reutilizable con comentarios detallados en funciones críticas.
  - Variables CSS organizadas por tema cromático.
- ✅ **Control de Versiones**
  - Commit: `d9d280f` - "Refactor project structure to standard web development layout".
  - Push exitoso a GitHub: https://github.com/joelarana/Callimar.
- ✅ **Funcionalidad Preservada**
  - Todas las características operativas validadas: Gantt (Tape Chart), Rack, Stats, Reservaciones.
  - Tema dinámico y procesamiento de PDFs intactos tras la migración.

### v1.0.1 - Documento de Memoria [21 de marzo de 2026]
- ✅ **Documento de Memoria a Largo Plazo**
  - Creación de `memory.md` para garantizar la continuidad del contexto.
  - Definición de reglas de oro y máximas de desarrollo.
  - Configuración inicial del log histórico.
- ✅ **Control de Versiones**
  - Commit: `e585a94` - "Add memory.md: Long-term memory document for project continuity".

### v1.0.2 - Corrección de Funcionalidad JavaScript [21 de marzo de 2026]
- ✅ **Problema de Carga JS Resuelto**
  - Identificado: ES6 modules no se cargaban correctamente en el navegador bajo configuraciones locales.
  - Solución: Conversión a carga tradicional de scripts; Firebase y PDF.js se inyectan vía script tag en HTML.
  - Corregido error de referencia en la exposición de funciones a la ventana global (`window`).
- ✅ **Funcionalidad Restaurada**
  - Navegación entre vistas y cambio entre sub-vistas (Gantt/Rack) operativas al 100%.

### v1.0.3 - Refinamiento de Textos UI [23 de marzo de 2026]
- ✅ **Ajustes de Copy y Consistencia Visual**
  - Migración de etiquetas a "sentence case" para mayor elegancia (ej. "Resumen operativo", "Estado y movimientos de habitaciones").
  - Unificación de nombres de servicios de alimentación ("Desayuno, Comida, Cena").
  - Simplificación del botón "Imprimir Reporte" a "Imprimir".

### v1.0.4 - Mejora Extracción PDF Llegadas [23 de marzo de 2026]
- ✅ **Nuevos campos capturados (`TEL` y `OBSERV`)**
  - Modificación de la expresión regular en `procesarPDFLlegadas` para detectar etiquetas `TEL:`.
  - Implementación de captura multilínea segura para observaciones (`OBSERV:`), con saneamiento de saltos de línea indeseados.

### v1.0.5 - Refinamiento de Límites OCR Llegadas [23 de marzo de 2026]
- ✅ **Límites de extracción exactos:**
  - `NOMB:` hasta `ENT:`.
  - `COMPA:` hasta `TEL:`.
  - `TEL:` hasta `TAR:`.
  - `TAR:` hasta `TIPO:` (extracción numérica pura para evitar caracteres corruptos).
  - `OBSERV:` hasta `R.F.C.:` (limpieza profunda de saltos de línea).
- ✅ **Mapeo de Nomenclatura (Tipos de Habitación):**
  - Traducción completa de códigos técnicos a nombres comerciales: DL -> Deluxe, JS -> Junior Suite, MS -> Master Suite, GS -> Gran Suite, V -> Villa, M -> Master, MV -> Master View, DLM -> Deluxe Montaña, J -> Junior.

### v1.0.6 - Fix Validación Inicial PDFs Llegadas [23 de marzo de 2026]
- ✅ **Comportamiento "0 creadas, 0 rechazadas" corregido:**
  - Flexibilización del lector para tolerar variaciones de caso en la cadena "LLEGADAS" y validación redundante con `N.RES:`.
  - Reemplazo del separador estricto por la expresión regular `/N\.RES:/i` para mayor resiliencia tipográfica.
- ✅ **Control de Auditoría**
  - Inclusión de `console.log` detallados para monitorizar el flujo de texto extraído.

### v1.0.7 - Fix de Consola: Importación PDF.js y Redundancias [23 de marzo de 2026]
- ✅ **Problema `pdfjsLib is not defined` resuelto:**
  - Downgrade seguro de PDF.js a la versión estable `3.11.174` para mantener la exposición de la variable global.
- ✅ **Eliminación de Redundancias:**
  - Supresión de etiquetas de script duplicadas en `dashboard.html` que provocaban doble ejecución de la lógica.

### v1.0.8 - Tolerancia Avanzada a Espacios OCR en Llegadas [23 de marzo de 2026]
- ✅ **Bug de Validación "0 Creadas" resuelto:**
  - El OCR insertaba espacios basura en campos de fecha (ej. `26/03/2 6`). Se actualizó el Regex a `([\d\s]{2,4}\/[\d\s]{2,4}\/[\d\s]{2,4})` para tolerar y posteriormente limpiar estos espacios.
  - Aplicación de esta misma lógica protectora al Folio (`N.RES:`).
  - Implementación de `console.warn` detallados para identificar rechazos específicos por campo.

### v1.0.9 - Fix Crítico de Escritura a Firestore [23 de marzo de 2026]
- ✅ **Problema de segmentos de referencia de documento resuelto:**
  - Corrección de la sintaxis de inyección de datos para compatibilidad con Firebase v8: migración de `db.doc("coleccion", id)` a `db.collection("coleccion").doc(id)`.
  - Restauración transversal de la capacidad de guardado para todos los lectores PDF (Llegadas, In-House, Ama de Llaves).

### v1.0.10 - Blindaje Contra Campos Vacíos "Cascada" [23 de marzo de 2026]
- ✅ **Protección de variables vs Lookaheads fallidos:**
  - Modificación de límites predictivos en campos de una sola línea (`NOMB`, `COMPA`, `TEL`, `TAR`) para forzar el límite al salto de línea físico: `(?=\s*SiguienteVariable:|\r?\n|$)`.
  - Garantía matemática contra la absorción accidental de información de filas inferiores por variables mal delimitadas.

### v1.0.11 - Optimización de Nombres de Variables [23 de marzo de 2026]
- ✅ **Refactorización de Schema de Firebase:**
  - Renombramiento de `tipoReserva` a `tipo` y de `compa` a `agencia`.
  - Actualización de retro-compatibilidad en el renderizado (`res.tipo || res.tipoReserva`).

### v1.0.12 - Mejora de Interfaz Tabla Reservaciones MD3 [23 de marzo de 2026]
- ✅ **Rediseño Estético y Botones Lógicos:**
  - Reemplazo de emojis por `Material Symbols Rounded`.
  - Implementación de Botones Contextuales en lugar de estatus estáticos:
    - *Asignar Hab.*: Para Reservaciones sin cuarto preasignado.
    - *Check-In*: Para estatus Pendiente con cuarto asignado.
    - *En el hotel*: Indicador visual para estatus En Casa.
  - Minimalismo en encabezados de tabla: "Folio" -> "Reserva", "Huesped/Notas" -> "Huésped".

### v1.0.13 - Refinamiento Material Design 3 de Botones [23 de marzo de 2026]
- ✅ **Estilización "Pill" y Limpieza de Grid:**
  - Eliminación de la etiqueta "C.M." en tarifas.
  - Rediseño de botones dinámicos con CSS puro:
    - *Asignar*: Outlined, curva total de 100px.
    - *Check-In*: Filled, con sombra MD3 auténtica.

### v1.0.14 - Edición Lógica y Ventana Modal MD3 [23 de marzo de 2026]
- ✅ **Modal de Edición MD3 End-To-End:**
  - Surface flotante con fondo scrim y grid de 2 columnas para campos MD3 `outlined`.
  - Parseo sofisticado de fechas entre BD (`DD/MM/YY`) e Input (`YYYY-MM-DD`).
  - Historial de cambios granular vía `.update()` con eventos tipo `MODIFICACIÓN`.
  - Prevención de burbujeo de eventos mediante `stopPropagation()`.

### v1.0.15 - Visualización de PAX en Tabla y Modal [23 de marzo de 2026]
- ✅ **Reemplazo de Notas por PAX:**
  - Implementación de indicador de ocupación agnóstico (ej. "2AD · 1MN").
- ✅ **Captura de PAX en Modal:**
  - Inyección de grid de 4 columnas para `AD`, `JR`, `MN`, `IN`.
  - Validación de tipos numéricos estrictos (`Integers`) en el guardado de Firestore.

### v1.0.16 - Hotfixes de Modal UX y Reactividad [23 de marzo de 2026]
- ✅ **Resolución de Overflow en Inputs:**
  - Aplicación de `box-sizing: border-box` para evitar desbordamientos horizontales.
- ✅ **Fix de Tarifas String vs Number:**
  - Cambio de `type="number"` a `type="text"` para `mdlTarifa`, permitiendo la persistencia de caracteres monetarios ($ ,) sin pérdida de datos en el navegador.
- ✅ **Sincronización de Interfaz:**
  - Inyección de `actualizarDatosManualmente()` tras el guardado para refrescar el tablero visual sin recarga total.
- ✅ **Estética Filled Tonal:**
  - Botón "Asignar" migrado a *Secondary Container* para armonía cromática.

### v1.0.17 - Historial Inteligente (Diff) y Flujos Modulares [23 de marzo de 2026]
- ✅ **Logger de Diferencias de Revisión:**
  - Cálculo de diferencias entre `oldRes` y `updates` para generar registros de historial precisos (Ej. `Huésped: 'A' -> 'B'`).
- ✅ **Modales Operacionales Dedicados:**
  - `modalAsignarWrapper`: Pantalla enfocada para asignación veloz.
  - `modalCheckinWrapper`: Confirmación pre-registro de identidad.
- ✅ **Automatización de Contratos:**
  - Enganche del método `generarContratoGenerico(res)` al Check-in, abriendo documento A4 formateado para impresión inmediata vía Spooler HTML5.

### v1.0.18 - Refinamientos Visuales y Modo Oscuro [23 de marzo de 2026]
- ✅ **Icons y Semántica:**
  - Icono "EN CASA" cambiado de estrellas a campana (`notifications`).
- ✅ **Fixes de Contraste en Modo Oscuro:**
  - Reemplazo de estilos hardcodeados en JS por clases CSS MD3.
  - Botones reestilizados para legibilidad premium en temas oscuros, usando fondo lavanda y texto contrastado.

### v1.0.19 - Diferenciación en Gantt y UX de Modal [23 de marzo de 2026]
- ✅ **Diferenciación en Tape Chart:**
  - Aplicación de **rayado diagonal** a Reservaciones pendientes (`.estado-pendiente`).
- ✅ **Botonera de Modal Iconográfica:**
  - Acciones secundarias (Check-In, Imprimir) simplificadas a iconos circulares a la izquierda; acciones principales a la derecha.
  - Tooltips implementados para compensar la ausencia de texto en botones iconográficos.

### v1.0.20 - Nueva Reservación, Buscador y Check-out [23 de marzo de 2026]
- ✅ **Creación Manual:**
  - Nuevo formulario con validación de obligatoriedad y bloqueo de caracteres no numéricos.
  - Opción de **Check-In Directo** que genera automáticamente la tarjeta de registro.
- ✅ **Buscador Global Inteligente:**
  - Ventana sincronizada para búsquedas rápidas en modos Check-In y Check-Out.
- ✅ **Check-Out Anticipado:**
  - Implementación de advertencias y captura de motivos con persistencia en el historial.

### v1.0.21 - Fixes en Flujo Manual y Salidas [23 de marzo de 2026]
- ✅ **Botón Check-In Directo:**
  - Corrección de visibilidad forzada mediante `display: inline-flex`.
- ✅ **Persistencia en Salida Anticipada:**
  - Actualización dinámica de la fecha de Salida a la fecha actual para prevenir la desaparición prematura del bloque en el tablero visual.
  - Vinculación del estatus "CHECK-OUT" al color de salida oficial.

### v1.0.22 - Módulo de Auditoría Consolidada [23 de marzo de 2026]
- ✅ **Búsqueda Cruzada:**
  - Nueva sección con navegación lateral e historial de eventos en línea de tiempo.
- ✅ **Auditoría de Habitación:**
  - Consolidación de registros de todos los Huéspedes históricos y eventos de Ama de Llaves/Bloqueos en un solo flujo temporal.

### v1.0.23 - Identidad Visual en Reportes PDF [23 de marzo de 2026]
- ✅ **Estandarización Corporativa:**
  - Aplicación del encabezado "La Quinta" y color `#3C2E59` en todos los reportes operativos generados.
  - Esquinas redondeadas y bordes MD3 en tablas PDF para coherencia total.

### v1.0.24 - Enriquecimiento de Datos y Automatización [23 de marzo de 2026]
- ✅ **Cálculos Dinámicos:**
  - Automatización de `tarifaTotal`, Toallas de Alberca y Toallas Blancas Extras basándose en PAX (excluyendo infantes).
- ✅ **Perfil Expandido del Huésped:**
  - Nuevos campos: Email, Dirección, Información Vehicular completa y campo de Cortesías.
- ✅ **Mágica Geográfica:**
  - Integración con API **Zippopotam.us** para autocompletar Municipio y Estado a partir del Código Postal.
- ✅ **Tarjeta de Registro Dinámica:**
  - Rediseño con inyección de metadatos variables en tiempo real.

### v1.0.25 - Saneamiento Crítico de `dashboard.js` [23 de marzo de 2026]
- ✅ **Limpieza de Código Corrupto:**
  - Eliminación de un bloque de ~135 líneas de código huérfano y restos de funciones duplicadas que inestabilizaban el proceso de Check-in.
  - Restauración de la conexión lógica fundamental para la generación de contratos.
- ✅ **Protocolos de Blindaje:**
  - Implementación de reglas estrictas contra bucles de edición.

### v1.0.26 - Optimización de Formularios MD3 [23 de marzo de 2026]
- ✅ **Superficies Extendidas (`Wide`):**
  - Nueva clase `md3-modal-surface-wide` para formularios de alta densidad, permitiendo despliegue de 3 columnas.
- ✅ **Saneamiento de Formulario Nueva Reservación:**
  - Implementación de reseteo integral de estados iniciales para evitar visualización de datos de Reservaciones editadas previamente.

### v1.0.27 - Refactorización de Accesibilidad y Sticky Footers [23 de marzo de 2026]
- ✅ **Optimización de UX en Modales:**
  - Implementación de `flex: 1` y `overflow-y: auto` en el cuerpo del modal para habilitar scroll interno y fijar el pie de botones (`sticky footer`).
  - Limitación de altura ergonómica a `85vh` para garantizar la accesibilidad total de las acciones en cualquier resolución.
- ✅ **Visibilidad de Métricas:**
  - Inclusión del campo informativo de "Noches" en los resúmenes de cálculo.

---
### v1.0.28 - Implementación de Protocolo de Mantenimiento [23 de marzo de 2026]
- ✅ **Automatización de Limpieza:**
  - Creación de `maintenance.md` como script pasivo de mantenimiento para estandarización de código y documentación operativa tras la activación del comando `/EJECUTAR_MANTENIMIENTO_CALLIMAR`.
- ✅ **Saneamiento de Código Estricto:**
  - Silenciado de `console.log` en `js/dashboard.js` con firma de auditoría de mantenimiento.
  - Unificación de indentación a 2 espacios y refinamiento ortográfico en comentarios de archivos fuente.
  - Corrección de términos en el lector de Reservaciones (Folío -> Folio) para alinearse al glosario oficial.
- ✅ **Gestión de Deuda Técnica:**
  - Auditoría preventiva de etiquetas `TODO` y `FIXME` (Resultado: No se detectó deuda técnica pendiente).
- ✅ **Trazabilidad de la Verdad:**
  - Consolidación de la Reservación, el Folio y el Huésped como entidades clave en el reporte histórico.

---
### v1.0.25 - Rediseño de Modales, Diagnóstico y Correcciones [23 de marzo de 2026]
- ✅ **Rediseño Completo de Modales (Editar Reservación & Nueva Reservación):**
  - Implementación de sistema de tabs (`md3-tab-bar`, `md3-tab`, `md3-tab-panel`) con 3 panels: Reservación, Huésped, Vehículo.
  - `max-width` de modales wide ampliado a `920px`.
  - Campo "Folio Cortesía" movido al Tab 1 (Reservación) para acceso inmediato.
  - Función `switchTab(tabBtn, panelId)` implementada en JS con reset automático al primer tab al abrir.
  - Grid de formularios a 3 columnas (`md3-form-grid-3`).
  - `pax-grid` compacto de 4 columnas con `grid-column: 1 / -1` para ocupar fila completa.
- ✅ **Correcciones de Bugs (Diagnosticados):**
  - BUG 1: `<script defer>` en `Dashboard.html` para cargar JS post-DOM.
  - BUG 2: Reset de `newResToallasAlberca`, `newResToallasBlancasExtras`, `newResTarifaTotal` y `newResNoches` al abrir modal Nueva Reserva.
  - BUG 5: `pax-grid` con `grid-column: 1 / -1` para expansión horizontal correcta.
  - BUG 3: Verificado como no-bug — `recalcularValoresAutomaticos` usa IDs `newRes*` correctamente.
- ✅ **Footer Callimar:**
  - Footer institucional al fondo de la app: `© 2026 Callimar — La Quinta Gran Bahía Cuastecomates`.
  - Estilos con soporte dark/light via variables CSS.
- ✅ **Limpieza de HTML:**
  - Eliminados bloques duplicados huérfanos (`modal-header`, `modal-body`, `modal-actions`) que causaban renderizado inesperado al fondo de la pantalla.
  - `Dashboard.html` reescrito limpiamente en 618 líneas (sin duplicados).
- ✅ **Protocolo Git establecido:**
  - Commit `v1.0.25` realizado con todos los cambios de la sesión.
  - `memory.md` actualizado tras cada sesión de trabajo.

### v1.0.26 - Normalización y Autocompletado Inteligente [23 de marzo de 2026]
- ✅ **Normalización de Campos PAX:**
  - Los campos Adultos, Juniors, Menores e Infantes ahora son campos estándar de formulario, eliminando estilos especiales de `pax-grid`.
  - Adultos es obligatorio con un mínimo de 1.
- ✅ **Reestructuración de Layout (Tab 1):**
  - Fila 1 consolidada: Folio + Huésped + Teléfono.
  - Integración del campo **Cuenta Maestra (C.M.)** al lado de Agencia.
  - Eliminación del campo informativo "Noches" del formulario para reducir saturación visual.
- ✅ **Google Places Autocomplete:**
  - Integración de Google Maps API para el campo de dirección (Calle y número).
  - Autocompletado automático de CP, Municipio (Ciudad), Estado y País al seleccionar dirección.
- ✅ **Estados Dinámicos por País:**
  - Implementación de listas `datalist` dinámicas para estados de México, Estados Unidos y Canadá basadas en la selección del país.
- ✅ **Saneamiento de CSS:**
  - Eliminación de reglas `.pax-grid` y `.pax-field` obsoletas.

### v1.0.27 - Estandarización de Rack y OCR Perfecto [24 de marzo de 2026]
- ✅ **Estandarización Absoluta de Habitaciones:**
  - Implementación de `garantizarEstandarHabitaciones()` para inyectar y blindar el catálogo maestro de 45 habitaciones (Tipos, Nomenclaturas y Sistemas).
  - Auto-sembrado de inventarios base estandarizados de amenidades (Toallas, Blancos, TV, etc.) sin sobrescribir estatus existente.
- ✅ **Centralización de Historial:**
  - Eliminación de la colección redundante `bloqueos_historial`.
  - Todo bloqueo, cambio de estatus y anotación de mantenimiento se anida nativamente en el `historial` de la propia Habitación vía `{ merge: true }`.
- ✅ **Reescritura de Motor OCR (PDF.js):**
  - `extraerTextoDePDF` rediseñado para construir saltos de línea físicos basándose en las coordenadas Y (`item.transform[5]`).
  - Eliminación del bug de "solapamiento de estatus" entre habitaciones vecinas mediante escaneo riguroso anclado al inicio de línea (`/^\s*(\d{3})\b/`).
- ✅ **Fix Visual del Tablero (Rack & Gantt):**
  - Ajuste cromático MD3 (`bgStatusColor` y `txtColor`) para que habitaciones nacientes "status-default" (neutras sin reporte PDF) sean explícitamente legibles en gris oscuro en lugar de transparentarse.
- ✅ **Refinamiento de Modales de Reserva:**
  - Implementación de Grid a 12 columnas.
  - Consistencia de placeholders ("Ej.") y reubicación natural de checkboxes e inputs compuestos (Base/Extra).

---
### v1.0.28 - Rediseño Visual MD3 Keycard & Dot [24 de marzo de 2026]
- ✅ **Rack — Estilo Keycard:**
  - Cabecera sólida (~34px) del color de estado con ícono Material Symbols centrado (`FILL:1`, 18px, blanco puro).
  - Cuerpo blanco/surface con número Display 24px Google Sans centrado y tipo en small-caps 8.5px.
  - `overflow:hidden` garantiza que la cabecera respete el `border-radius:16px`.
  - Dimensiones ajustadas a 104×110px.
- ✅ **Gantt — Diseño Dot Minimalista:**
  - Chips de texto eliminados completamente del Gantt.
  - Borde izquierdo de acento 3.5px sólido en el color joya del estado.
  - Dot circular de 9px al extremo derecho como único indicador visual de estado.
  - Tonal sutil al 6-9% permanece para diferenciar filas.
- ✅ **Arquitectura:**
  - `STATUS_PALETTE` extraída a scope global (compartida entre `renderizarRack()` y `renderizarTablero()`).
  - `garantizarEstandarHabitaciones()` inicializa `situacion:'Limpia'` para habitaciones sin ese campo en Firestore.
- ✅ **Control de Versiones:**
  - Commit: `4b6ce3f` — "feat(ui): Rediseño MD3 keycard/dot de habitaciones en Rack y Gantt".

---
### v1.0.29 - Modal Gestión de Situación de Habitación [24 de marzo de 2026]
- ✅ **Nuevo archivo `js/modalHabitacion.js`:**
  - `abrirModalHabitacion(numero)`: detecta si la habitación está Ocupada (por reserva activa) o no.
  - **Si Ocupada**: muestra nombre del huésped, folio, fechas + botón directo a Editar Reservación. No permite cambiar el estado.
  - **Si no Ocupada**: muestra selector de 3 opciones (Limpia / Sucia / Bloqueada) con radio-buttons MD3, campo de descripción/motivo y aviso de registro en historial.
  - `guardarSituacionHabitacion()`: actualiza Firestore con `{ merge: true }`, usando `FieldValue.arrayUnion` para agregar entrada de historial. La entrada lleva: `evento:"CAMBIO DE SITUACIÓN"`, `origen:"callimar_manual"`, `detalles` con la transición y el motivo.
  - Re-renderiza `renderizarTablero()` y `renderizarRack()` inmediatamente tras guardar.
- ✅ **Integración visual:**
  - Modal con header dinámico: ícono circular coloreado según el estado actual.
  - Clic en tarjeta del Rack → abre modal. Clic en fila del Gantt → abre modal.
  - `.hab-status-option` en CSS: tarjeta radio seleccionable con transición tonal.
- ✅ **Control de versiones:** Commit `59ac3e2`.

---
### v1.0.30 - Reescritura procesarPDFInHouse [26 de marzo de 2026]
- ✅ **Lectura posicional línea a línea** del "Reporte Estadístico de Huéspedes en el Hotel"
- ✅ **Columnas extraídas:** HAB · NOMBRE · TARIFA · C.M. (opcional) · PERS (ad/jr/mn) · ENTRADA · SALIDA · EMPRESA · RESER
- ✅ **PERS:** formato `X.YZ` → `ad=X, jr=Y (1er decimal), mn=Z (2do decimal)`. Ej: `2.13` = 2 adultos, 1 junior, 3 menores
- ✅ **Fechas** normalizadas a `dd/mm/yyyy` (expansión automática de año de 2 → 4 dígitos)
- ✅ **Sin sobrescritura de `tipo`** — el tipo de habitación (DELUXE, etc.) se preserva por `merge: true`
- ✅ **Actualiza 2 colecciones:** `reservaciones` (estado: "HOSPEDADO") y `habitaciones` (situacion: "Hospedado")
- ✅ **Historial firmado como** `origen: "pdf_inhouse"` con evento `"ASIGNACIÓN_CUARTO"` / `"OCUPACIÓN_IN_HOUSE"`
- ✅ **Commit:** `cfb8d78`

### v1.0.31 - Estandarización de Asignación de Habitaciones [26 de marzo de 2026]
- ✅ **Validación de Inventario Dinámico:**
  - Reemplazo de `input` de texto por `md3-select` en modales de **Edición**, **Asignación** y **Nueva Reservación**.
  - Implementación de `obtenerHabitacionesDisponibles` con filtrado estricto por tipo solicitado y exclusión de habitaciones ocupadas/bloqueadas por fechas.
  - La lógica de disponibilidad es ahora la "Single Source of Truth", previniendo asignaciones conflictivas desde la UI.

### v1.0.32 - Módulo de Asignación Masiva ("Asignación del Día") [26 de marzo de 2026]
- ✅ **Interfaz de Gran Formato:**
  - Nueva vista compacta (95vw / 1100px) diseñada para procesar múltiples entradas simultáneamente.
  - Tabla optimizada con filas delgadas y cabecera fija (`sticky`) para navegación panorámica.
- ✅ **Algoritmo de Auto-Sugerencia:**
  - Lógica *Greedy* que propone automáticamente habitaciones del tipo correcto para cada reservación del día basándose en el inventario real.
- ✅ **Atomicidad y Auditoría:**
  - Ejecución mediante `WriteBatch` de Firestore para asegurar que todas las asignaciones se guarden o ninguna en caso de error.
  - Generación automática de eventos `HABITACION_ASIGNADA` con origen `callimar_manual` en el historial de cada reservación.

### v1.0.33 - Custom Room Picker MD3 (`ma-picker`) [26 de marzo de 2026]
- ✅ **Componente Visual Premium:**
  - Reemplazo del select nativo por un selector estilo *Pill* con número de habitación y Chip de estatus integrado.
  - **Chips de Situación:** Código de colores dinámico (🟢 Limpia, 🟡 Sucia, 🔵 Ocupada) para facilitar la toma de decisiones operativa.
  - **Dropdown Portales:** Los menús desplegables se inyectan en el `<body>` vía coordenadas absolutas, evitando problemas de recorte (`overflow:hidden`) en contenedores modulares.
- ✅ **Dinámica MD3:** Animaciones de entrada (slide-down) y estados de selección (tonal primario).

### v1.0.34 - Exclusión Mutua en Asignación Masiva [26 de marzo de 2026]
- ✅ **Inteligencia de Selección:**
  - Implementación de `_maTomadas` para rastrear selecciones en tiempo real durante la sesión masiva.
  - Deshabilitación automática (`pointer-events:none` + opacidad reducida) de habitaciones ya seleccionadas en otros dropdowns del mismo modal para evitar conflictos de sobreventa local.

### v1.0.35 - Refinado Sobrio y UI Edge-to-Edge [26 de marzo de 2026]
- ✅ **Ampliación de Pantalla:**
  - Tablas de reservaciones y asignación extendidas hasta los márgenes laterales del espacio de trabajo (eliminación de bordes redundantes).
  - La vista de Reservaciones ahora ocupa el 100% de la altura disponible hasta el borde inferior de la aplicación.
- ✅ **Limpieza Tipográfica:**
  - Reducción de pesos visuales: uso de `font-weight:400` en nombres y remoción de badges coloridos en favor de texto plano muted para el Tipo de Habitación.
  - Unificación de cabeceras: Google Sans 22px/400 para todos los títulos de sección.
  - Eliminación de etiquetas redundantes (ej. título "Reservaciones") y reposicionamiento de acciones principales ("Asignación del día") a la izquierda.
  - Mapeo de términos: **"Folio"** cambiado definitivamente a **"Reservación"** en toda la interfaz de tablas.

---
*Documento actualizado al [26 de marzo de 2026]. La información contenida es la fuente única de verdad para el desarrollo continuo de Callimar.*
