// ==========================================
// CARGA DE LIBRERÍAS (SIN MÓDULOS)
// ==========================================
// Firebase se carga desde CDN en el HTML
// PDF.js se carga desde CDN en el HTML

// ==========================================
// CONFIGURACIÓN DE FIREBASE
// ==========================================
const firebaseConfig = {
  apiKey: "AIzaSyBCDkaV2Y-AfqLYcfWcEmiGJmHF9jo-n3s",
  authDomain: "callimar-b7fb8.firebaseapp.com",
  projectId: "callimar-b7fb8",
  storageBucket: "callimar-b7fb8.firebasestorage.app",
  messagingSenderId: "705893182891",
  appId: "1:705893182891:web:356db8e595f1013137b6ee",
  measurementId: "G-MH1T581MJ0",
};

const app = firebase.initializeApp(firebaseConfig);
const db = firebase.firestore();

window.db = db;
// console.log("🔥 Motor Firebase, PDF.js y Material 3 listos en Callimar."); // [Auto-silenciado por Callimar Maintenance]

// ==========================================
// VARIABLES GLOBALES
// ==========================================
const DIAS_A_MOSTRAR = 7;
let datosGlobales = null;
let chartInstance = null;
let fechaVistaActual = new Date();
fechaVistaActual.setHours(0, 0, 0, 0);
let fechaMiniCal = new Date(fechaVistaActual);
fechaMiniCal.setDate(1);

let vistaActiva = "calendario";
let subVistaActiva = "tape"; // Gantt (Tape) por defecto

// Matriz que representa la distribución física de habitaciones en el rack
const arquitecturaHotel = [
  [
    [326, 327],
    [328, 329],
    [321, 320],
    [319, 318],
    [317, 316],
    [315, 314],
    [313, 312],
    [311, 310],
    [309, 308],
  ],
  [
    [322, 323],
    [324, 325],
    [221, 220],
    [219, 218],
    [217, 216],
    [215, 214],
    [213, 212],
    [211, 210],
    [209, 208],
  ],
  [
    [null, null],
    [null, null],
    [122, 121],
    [120, 119],
    [118, 117],
    [116, 115],
    [114, 113],
    [112, 111],
    [110, null],
  ],
  [
    [null, null],
    [null, null],
    [599, 600],
    [601, 602],
    [603, 604],
    [605, 606],
    [607, null],
    [608, 609],
  ],
  [
    [null, null],
    [null, null],
    [null, null],
    [501, 502],
    [503, 504],
    [505, 506],
    [507, null],
    [508, 509],
  ],
  [
    [null, null],
    [null, null],
    [401, 402],
    [403, 404],
    [405, 406],
    [407, 408],
    [409, null],
    [410, 411],
  ],
];

/**
 * CONJUNTO DE HABITACIONES REALES (Extraídas de arquitecturaHotel)
 * Solo se procesan habitaciones que existen en el rack visual
 */
const habitacionesReales = new Set();

function inicializarHabitacionesReales() {
  arquitecturaHotel.forEach((fila) => {
    fila.forEach((par) => {
      if (par[0] !== null && par[0] !== undefined) {
        habitacionesReales.add(String(par[0]));
      }
      if (par[1] !== null && par[1] !== undefined) {
        habitacionesReales.add(String(par[1]));
      }
    });
  });
}

function esHabitacionValida(numHabitacion) {
  return habitacionesReales.has(String(numHabitacion).trim());
}

/**
 * Función para preparar el skeleton de carga
 * (actualmente el spinner está renderizado en CSS puro)
 */
function crearSkeletonCarga() {
  const overlay = document.getElementById("loadingOverlay");
  if (!overlay) return;
}

function clasificarHabitacion(num) {
  num = parseInt(num);
  if (num >= 110 && num <= 321) return { tipo: "Deluxe", nom: "DL", sys: "D" };
  if (num >= 322 && num <= 325)
    return { tipo: "Junior Suite", nom: "JS", sys: "J" };
  if (num >= 326 && num <= 328)
    return { tipo: "Master Suite", nom: "MS", sys: "S" };
  if (num === 329) return { tipo: "Gran Suite", nom: "GS", sys: "G" };
  if (num >= 401 && num <= 408) return { tipo: "Villa", nom: "V", sys: "V" };
  if ([409, 507, 607].includes(num))
    return { tipo: "Master", nom: "M", sys: "M" };
  if ([410, 508, 608].includes(num))
    return { tipo: "Master View", nom: "MV", sys: "W" };
  if ([411, 509, 609].includes(num))
    return { tipo: "Deluxe Montaña", nom: "DLM", sys: "X" };
  if ((num >= 501 && num <= 506) || (num >= 599 && num <= 606))
    return { tipo: "Junior", nom: "J", sys: "R" };
  return { tipo: "Desconocido", nom: "N/A", sys: "N/A" };
}

async function garantizarEstandarHabitaciones() {
  const roomsRef = db.collection("habitaciones");
  const inventarioBase = {
    toallasBlancas: { base: 2, extra: 0 },
    toallasMano: 1,
    tapete: 1,
    television: 1,
    telefono: 1,
    puertaCristal: 1,
    secadora: 1,
    aireAcondicionado: 1,
    espejos: 1,
    cobijas: { base: 2, extra: 0 },
    tocador: 1,
    buroes: 1,
    cestosBasura: 1,
    vasosCristal: 2,
    llaveHabitacion: { base: 1, extra: 0 },
    llaveCajaFuerte: 1,
    almohada: 0,
    sabanas: 0,
    colchonetas: 0,
    plancha: { base: 0, extra: 0 },
  };

  try {
    // ── PASO 1: Leer TODOS los docs existentes en una sola query (no 80 reads paralelos) ──
    const snapshot = await roomsRef.get();
    const existentes = {};
    snapshot.forEach((doc) => {
      existentes[doc.id] = doc.data();
    });

    // ── PASO 2: Batch único para todas las escrituras ──
    const batch = db.batch();

    habitacionesReales.forEach((hab) => {
      const cls    = clasificarHabitacion(parseInt(hab));
      const docRef = roomsRef.doc(String(hab));
      const datos  = existentes[String(hab)]; // undefined = habitación nueva en Firestore

      // Campos estructurales: siempre se sincronizan (tipo varía si se refactoriza la clasificación)
      const updates = {
        numero:       String(hab),
        tipo:         cls.tipo,
        nomenclatura: cls.nom,
        sistema:      cls.sys,
      };

      if (!datos) {
        // ── Habitación NUEVA: inicializar inventario, situacion queda vacía hasta primer PDF ──
        updates.inventario = inventarioBase;

      } else {
        // ── Habitación EXISTENTE ──
        // Inventario solo si no tiene
        if (!datos.inventario) {
          updates.inventario = inventarioBase;
        }
      }

      // situacion SIEMPRE se sincroniza con el último evento del historial
      // (tanto para docs nuevos sin historial como para existentes)
      updates.situacion = _recuperarSituacionDeHistorial(datos?.historial);

      batch.set(docRef, updates, { merge: true });
    });

    await batch.commit();
    console.log(`✅ Estándar de habitaciones verificado (${habitacionesReales.size} hab).`);
  } catch (e) {
    console.error("Error asegurando estándar de habitaciones:", e);
  }
}

/**
 * Si la situacion está vacía, intenta recuperarla del último evento SITUACION_ACTUALIZADA
 * en el historial. Devuelve "Limpia" como fallback.
 */
function _recuperarSituacionDeHistorial(historial) {
  if (!historial || historial.length === 0) return "";
  for (let i = historial.length - 1; i >= 0; i--) {
    const ev = historial[i];
    if (ev.evento === "SITUACION_ACTUALIZADA" && ev.descripcion) {
      const match = ev.descripcion.match(/a ["']([^"']+)["']/);
      if (match && match[1]) return match[1];
    }
  }
  return ""; // Si no hay evento de situación en el historial, queda vacía
}

window.onload = function () {
  inicializarHabitacionesReales();
  garantizarEstandarHabitaciones();
  iniciarTema();
  crearSkeletonCarga();
  actualizarDatosManualmente().then(() => verificarCheckoutsVencidos());
  renderizarMiniCalendario();
  vincularScrollTablero();
  initializeInteractiveElements();
  cambiarVista(vistaActiva); // Muestra botones correctos según pantalla inicial
  window.addEventListener("resize", () => {
    if (subVistaActiva === "tape" && vistaActiva === "calendario")
      renderizarTablero();
  });
};

function vincularScrollTablero() {
  const roomsCol = document.getElementById("roomsCol");
  const timeline = document.getElementById("timelineCont");
  if (!roomsCol || !timeline) return;
  let syncing = false;
  timeline.addEventListener("scroll", () => {
    if (syncing) return;
    syncing = true;
    roomsCol.scrollTop = timeline.scrollTop;
    syncing = false;
  });
  roomsCol.addEventListener("scroll", () => {
    if (syncing) return;
    syncing = true;
    timeline.scrollTop = roomsCol.scrollTop;
    syncing = false;
  });
}

function toggleSidebar() {
  document.getElementById("mainSidebar").classList.toggle("closed");
}

/**
 * Controla la navegación por tabs en los modales MD3.
 * @param {HTMLElement} tabBtn - Botón de tab presionado.
 * @param {string} panelId - ID del panel a mostrar.
 */
function switchTab(tabBtn, panelId) {
  const tabBar = tabBtn.closest(".md3-tab-bar");
  const modal = tabBtn.closest(".md3-modal-surface");
  if (!tabBar || !modal) return;

  // Desactivar todos los tabs y paneles del mismo modal
  tabBar
    .querySelectorAll(".md3-tab")
    .forEach((t) => t.classList.remove("active"));
  modal
    .querySelectorAll(".md3-tab-panel")
    .forEach((p) => p.classList.remove("active"));

  // Activar el tab y panel seleccionados
  tabBtn.classList.add("active");
  const panel = document.getElementById(panelId);
  if (panel) panel.classList.add("active");
}
window.switchTab = switchTab;

function toggleCreateMenu(event) {
  event.stopPropagation();
  const menu = document.getElementById("createMenu");
  if (menu) {
    menu.classList.toggle("show");
  }
}

function togglePrintMenu(event) {
  event.stopPropagation();
  const menu = document.getElementById("printMenu");
  if (menu) {
    menu.classList.toggle("show");
  }
}

document.addEventListener("click", function (event) {
  const createMenu = document.getElementById("createMenu");
  const btnCreate = document.querySelector(
    ".sidebar-create-container .btn-create",
  );
  if (createMenu && createMenu.classList.contains("show")) {
    if (
      !createMenu.contains(event.target) &&
      (!btnCreate || !btnCreate.contains(event.target))
    ) {
      createMenu.classList.remove("show");
    }
  }

  const printMenu = document.getElementById("printMenu");
  const btnPrint = document.querySelector(".stats-actions .btn-create");
  if (printMenu && printMenu.classList.contains("show")) {
    if (
      !printMenu.contains(event.target) &&
      (!btnPrint || !btnPrint.contains(event.target))
    ) {
      printMenu.classList.remove("show");
    }
  }
});

function imprimirReporte(tipo) {
  const printWindow = window.open("", "_blank");
  if (!printWindow) {
    alert(
      "Por favor habilita las ventanas emergentes (pop-ups) para imprimir.",
    );
    return;
  }

  let titulo = "";
  let contenidoTabla = "";

  const diaEl = document.getElementById("diaActualTitle");
  const mesEl = document.getElementById("mesActualTitle");
  const fechaStr =
    (diaEl ? diaEl.innerText : "") + " de " + (mesEl ? mesEl.innerText : "");

  if (tipo === "habitaciones") {
    titulo = "Reporte de estado y movimientos de habitaciones";
    const tabla = document.getElementById("tablaHabitaciones");
    if (tabla) contenidoTabla = tabla.outerHTML;
  } else if (tipo === "huespedes") {
    titulo = "Reporte de estatus de ocupación";
    const tabla = document.getElementById("tablaMovimientos");
    if (tabla) contenidoTabla = tabla.outerHTML;
  }

  const html = `
          <!DOCTYPE html>
          <html lang="es">
          <head>
            <meta charset="UTF-8">
            <title>${titulo}</title>
            <style>
              @import url('https://fonts.googleapis.com/css2?family=Roboto:wght@400;500;700&family=Google+Sans:wght@400;500;700&display=swap');
              
              :root {
                --primary: #3C2E59;
                --text-color: #1f1f1f;
                --border-color: #e0e2e0;
              }

              body {
                font-family: 'Roboto', sans-serif;
                color: var(--text-color);
                padding: 40px;
                background: #ffffff;
                margin: 0;
              }

              /* ENCABEZADO INSTITUCIONAL - REPLICADO DE TARJETA */
              .header {
                display: flex;
                justify-content: space-between;
                align-items: center;
                margin-bottom: 30px;
                border-bottom: 2px solid var(--primary);
                padding-bottom: 20px;
              }
              .header-center {
                flex: 2;
                text-align: center;
              }
              .logo-text {
                font-family: 'Times New Roman', serif;
                font-style: italic;
                font-size: 42px;
                font-weight: 700;
                color: var(--primary);
                line-height: 1;
                margin: 0;
              }
              .logo-sub {
                font-size: 11px;
                color: #a48c66; /* Dorado/Café de la tarjeta */
                font-weight: 700;
                letter-spacing: 1.5px;
                margin-top: 5px;
                border-bottom: 2px solid #57463f;
                display: inline-block;
                padding-bottom: 2px;
                text-transform: uppercase;
              }
              .logo-bottom {
                font-size: 15px;
                color: var(--primary);
                font-weight: 700;
                margin-top: 6px;
                text-transform: uppercase;
              }
              .report-name {
                flex: 1;
                text-align: right;
                font-family: 'Google Sans', sans-serif;
                color: var(--primary);
                font-size: 20px;
                font-weight: 700;
              }
              .fecha-op {
                font-size: 12px;
                color: #5f6368;
                margin-top: 10px;
                font-weight: 500;
              }

              /* TABLAS CON ESTILO TARJETA */
              table {
                width: 100%;
                border-collapse: separate;
                border-spacing: 0;
                margin-top: 10px;
                font-size: 13px;
                border: 1px solid var(--border-color);
                border-radius: 8px;
                overflow: hidden;
              }
              th {
                background-color: var(--primary);
                color: white;
                font-weight: 600;
                padding: 12px 16px;
                text-align: left;
                text-transform: uppercase;
                font-size: 11px;
                letter-spacing: 0.5px;
                -webkit-print-color-adjust: exact;
                color-adjust: exact;
              }
              td {
                padding: 10px 16px;
                border-bottom: 1px solid var(--border-color);
                border-right: 1px solid var(--border-color);
              }
              td:last-child, th:last-child {
                border-right: none;
              }
              tr:last-child td {
                border-bottom: none;
              }
              
              tr:nth-child(even) {
                background-color: #f9f9f9;
              }
              
              .total-row td {
                font-weight: 700;
                background-color: #f3efff !important;
                color: var(--primary);
                border-top: 2px solid var(--primary);
                -webkit-print-color-adjust: exact;
                color-adjust: exact;
              }

              @media print {
                body { padding: 0; margin: 0; }
                @page { margin: 1.5cm; }
              }
            </style>
          </head>
          <body>
            <div class="header">
              <div style="flex:1;"></div>
              <div class="header-center">
                <div class="logo-text">La Quinta</div>
                <div class="logo-sub">GRAN BAHÍA CUASTECOMATES</div>
                <div class="logo-bottom">COSTALEGRE, JAL.</div>
                <div class="fecha-op">Operativa: ${fechaStr}</div>
              </div>
              <div class="report-name">
                ${titulo}
              </div>
            </div>
            
            ${contenidoTabla}
            
            <div style="margin-top: 40px; text-align: center; color: #9aa0a6; font-size: 11px; font-style: italic;">
              Documento generado automáticamente por el Sistema Callimar
            </div>
          </body>
          </html>
        `;

  printWindow.document.write(html);
  printWindow.document.close();
  printWindow.focus();
  setTimeout(() => {
    printWindow.print();
  }, 500);
}

/* ========================================================= */
/* RIPPLE EFFECT - MATERIAL DESIGN 3 INTERACTIVITY           */
/* ========================================================= */
function initRippleEffects() {
  const rippleElements = document.querySelectorAll(".ripple");
  rippleElements.forEach((elem) => {
    elem.addEventListener("click", function (e) {
      if (e.target.closest(".ripple") !== elem) return;
      const ripple =
        elem.querySelector("::before") || document.createElement("span");
      const rect = elem.getBoundingClientRect();
      const size = Math.max(rect.width, rect.height);
      const x = e.clientX - rect.left - size / 2;
      const y = e.clientY - rect.top - size / 2;
    });
  });
}

/* Agregar ripple a botones automáticamente */
function initializeInteractiveElements() {
  const buttons = document.querySelectorAll(
    ".btn-icon, .btn-hoy, .btn-arrow, .menu-btn, .view-btn, .mc-nav-btn, .mc-day",
  );
  buttons.forEach((btn) => {
    if (!btn.classList.contains("ripple")) {
      btn.classList.add("ripple");
    }
  });
  initRippleEffects();
}

// Función mágica para limpiar el "De" del mes
function formatoMesLimpio(fecha) {
  let str = fecha.toLocaleDateString("es-MX", {
    month: "long",
    year: "numeric",
  });
  return str.replace(" de ", " ");
}

function actualizarEncabezadoFecha() {
  if (!fechaVistaActual) return;
  const diaTexto = fechaVistaActual.toLocaleDateString("es-MX", {
    weekday: "long",
  });
  const diaNumero = fechaVistaActual.getDate();

  document.getElementById("diaActualTitle").innerText =
    diaTexto.charAt(0).toUpperCase() + diaTexto.slice(1) + " " + diaNumero;
  document.getElementById("mesActualTitle").innerText =
    formatoMesLimpio(fechaVistaActual);
}

function iniciarTema() {
  const guardado = localStorage.getItem("pms_theme");
  if (
    guardado === "dark" ||
    (!guardado && window.matchMedia("(prefers-color-scheme: dark)").matches)
  ) {
    document.body.classList.add("dark-mode");
    actualizarIconoTema(true);
  } else {
    actualizarIconoTema(false);
  }
}

function toggleTheme() {
  const isDark = document.body.classList.toggle("dark-mode");
  localStorage.setItem("pms_theme", isDark ? "dark" : "light");
  actualizarIconoTema(isDark);
  if (vistaActiva === "stats") calcularEstadisticas();
}

function actualizarIconoTema(isDark) {
  const icon = document.getElementById("iconTheme");
  if (isDark) {
    // Foco Prendido (Para volver a Light Mode)
    icon.innerText = "light_mode";
    icon.style.fontVariationSettings = "'FILL' 1";
  } else {
    // Foco Apagado (Para volver a Dark Mode)
    icon.innerText = "dark_mode";
    icon.style.fontVariationSettings = "'FILL' 0";
  }
}

/**
 * Renderiza el mini calendario en el sidebar.
 * Se optimiza utilizando concatenación de strings antes de inyectar en el DOM.
 */
function renderizarMiniCalendario() {
  const grid = document.getElementById("mcGrid");
  document.getElementById("mcMesTitle").innerText =
    formatoMesLimpio(fechaMiniCal);

  let htmlGrid = `<div class="mc-day-name">D</div><div class="mc-day-name">L</div><div class="mc-day-name">M</div><div class="mc-day-name">X</div><div class="mc-day-name">J</div><div class="mc-day-name">V</div><div class="mc-day-name">S</div>`;

  const year = fechaMiniCal.getFullYear();
  const month = fechaMiniCal.getMonth();
  const primerDia = new Date(year, month, 1).getDay();
  const diasEnMes = new Date(year, month + 1, 0).getDate();
  const hoyReal = new Date();
  hoyReal.setHours(0, 0, 0, 0);

  // Espacios vacíos antes del primer día del mes
  for (let i = 0; i < primerDia; i++) {
    htmlGrid += `<div class="mc-day empty"></div>`;
  }
  // Días del mes
  for (let i = 1; i <= diasEnMes; i++) {
    const fechaIterada = new Date(year, month, i);
    let clases = "mc-day";
    if (fechaIterada.getTime() === hoyReal.getTime()) clases += " hoy";
    if (fechaIterada.getTime() === fechaVistaActual.getTime())
      clases += " active";
    htmlGrid += `<div class="${clases}" onclick="seleccionarDia(${year}, ${month}, ${i})">${i}</div>`;
  }

  grid.innerHTML = htmlGrid;
}
function cambiarMesMiniCalendario(offset) {
  fechaMiniCal.setMonth(fechaMiniCal.getMonth() + offset);
  renderizarMiniCalendario();
}
function seleccionarDia(y, m, d) {
  fechaVistaActual = new Date(y, m, d);
  fechaVistaActual.setHours(0, 0, 0, 0);
  renderizarMiniCalendario();
  actualizarEncabezadoFecha();
  if (vistaActiva === "calendario" && subVistaActiva === "tape")
    renderizarTablero();
  if (vistaActiva === "stats") calcularEstadisticas();
}

function mostrarOverlayCarga() {
  crearSkeletonCarga();
  document.getElementById("loadingOverlay").classList.remove("hidden");
  const loadingLabel = document.getElementById("loading");
  if (loadingLabel) loadingLabel.innerText = "";
}
function ocultarOverlayCarga() {
  document.getElementById("loadingOverlay").classList.add("hidden");
  const loadingLabel = document.getElementById("loading");
  if (loadingLabel) loadingLabel.innerText = "";
}

async function actualizarDatosManualmente() {
  mostrarOverlayCarga();
  try {
    const habSnapshot = await db.collection("habitaciones").get();
    const resSnapshot = await db.collection("reservaciones").get();
    const habitacionesFire = [];
    habSnapshot.docs.forEach((doc) => habitacionesFire.push(doc.data()));
    const reservasFire = [];
    resSnapshot.docs.forEach((doc) => reservasFire.push(doc.data()));
    recibirDatos({
      habitaciones: habitacionesFire,
      reservas: reservasFire,
    });
  } catch (error) {
    document.getElementById("loading").innerText = "Error BD";
    ocultarOverlayCarga();
  }
}

function recibirDatos(datos) {
  ocultarOverlayCarga();
  datosGlobales = datos;
  renderizarTablero();
  renderizarRack();
  if (vistaActiva === "stats") calcularEstadisticas();
  if (vistaActiva === "reservas") renderizarTablaReservas();
}

function cambiarVistaSecundaria(subVista) {
  subVistaActiva = subVista;
  document.getElementById("btnTape").classList.remove("active");
  document.getElementById("btnRack").classList.remove("active");

  if (subVista === "tape") {
    document.getElementById("btnTape").classList.add("active");
  } else if (subVista === "rack") {
    document.getElementById("btnRack").classList.add("active");
  }

  if (vistaActiva === "calendario") {
    document.getElementById("ganttContainer").style.display = "none";
    document.getElementById("rackContainer").style.display = "none";

    if (subVista === "tape") {
      document.getElementById("ganttContainer").style.display = "flex";
      setTimeout(renderizarTablero, 10);
    } else if (subVista === "rack") {
      document.getElementById("rackContainer").style.display = "flex";
    }
  }
}

function cambiarVista(vista) {
  vistaActiva = vista;
  ["navCalendario", "navStats", "navReservas", "navAudit"].forEach((id) =>
    document.getElementById(id)?.classList.remove("active"),
  );
  [
    "ganttContainer",
    "rackContainer",
    "statsContainer",
    "reservasContainer",
    "auditContainer",
  ].forEach((id) => {
    if (document.getElementById(id))
      document.getElementById(id).style.display = "none";
  });
  document.getElementById("controlesFecha").style.visibility = "visible";
  document.getElementById("switcherTapeRack").style.visibility = "visible";

  const tituloSuperior = document.getElementById("mesActualTitle");

  if (vista === "calendario") {
    document.getElementById("navCalendario").classList.add("active");
    cambiarVistaSecundaria(subVistaActiva); // Restaura Gantt o Rack
    document.getElementById("btnUploadAma").style.display = "flex";
    document.getElementById("btnUploadDocs").style.display = "none";
  } else if (vista === "stats") {
    document.getElementById("navStats").classList.add("active");
    document.getElementById("statsContainer").style.display = "flex";
    calcularEstadisticas();
    document.getElementById("btnUploadAma").style.display = "none";
    document.getElementById("btnUploadDocs").style.display = "none";
    cambiarVistaSecundaria(subVistaActiva); // Mantener botón de vista secundaria activo
  } else if (vista === "reservas") {
    document.getElementById("navReservas").classList.add("active");
    document.getElementById("reservasContainer").style.display = "flex";
    renderizarTablaReservas();
    document.getElementById("btnUploadAma").style.display = "none";
    document.getElementById("btnUploadDocs").style.display = "flex";
    cambiarVistaSecundaria(subVistaActiva); // Mantener botón de vista secundaria activo
  } else if (vista === "auditoria") {
    document.getElementById("navAudit").classList.add("active");
    document.getElementById("auditContainer").style.display = "flex";
    document.getElementById("btnUploadAma").style.display = "none";
    document.getElementById("btnUploadDocs").style.display = "none";
    document.getElementById("controlesFecha").style.visibility = "hidden";
    document.getElementById("switcherTapeRack").style.visibility = "hidden";
  }
  actualizarEncabezadoFecha();
}

function moverFechas(dias) {
  if (!datosGlobales) return;
  fechaVistaActual.setDate(fechaVistaActual.getDate() + dias);
  fechaMiniCal = new Date(fechaVistaActual);
  fechaMiniCal.setDate(1);
  renderizarMiniCalendario();
  actualizarEncabezadoFecha();
  if (vistaActiva === "calendario" && subVistaActiva === "tape")
    renderizarTablero();
  if (vistaActiva === "stats") calcularEstadisticas();
}

function irAHoy() {
  if (!datosGlobales) return;
  fechaVistaActual = new Date();
  fechaVistaActual.setHours(0, 0, 0, 0);
  fechaMiniCal = new Date(fechaVistaActual);
  fechaMiniCal.setDate(1);
  renderizarMiniCalendario();
  actualizarEncabezadoFecha();
  if (vistaActiva === "calendario" && subVistaActiva === "tape")
    renderizarTablero();
  if (vistaActiva === "stats") calcularEstadisticas();
}

function calcularEstadisticas() {
  if (!datosGlobales) return;
  const hoyParaStats = new Date(fechaVistaActual);
  let resumenTipos = {};
  let totales = {
    cuartos: 0,
    limpias: 0,
    sucias: 0,
    bloqueadas: 0,
    ocupadas: 0,
  };

  datosGlobales.habitaciones.forEach((hab) => {
    const tipo = (hab.tipo || "").trim() || "Sin Asignar";
    const situacion = String(hab.situacion || "").toUpperCase();
    if (!resumenTipos[tipo])
      resumenTipos[tipo] = {
        cuartos: 0,
        limpias: 0,
        sucias: 0,
        bloqueadas: 0,
        ocupadas: 0,
      };
    resumenTipos[tipo].cuartos++;
    totales.cuartos++;

    // CIRUGÍA BUG "VACIA SUCIA"
    if (situacion.includes("SUCIA") || situacion === "VS") {
      resumenTipos[tipo].sucias++;
      totales.sucias++;
    } else if (
      situacion.includes("LIMPIA") ||
      (situacion.includes("VACIA") && !situacion.includes("SUCIA")) ||
      situacion === "VL"
    ) {
      resumenTipos[tipo].limpias++;
      totales.limpias++;
    } else if (
      situacion.includes("BLOQ") ||
      situacion.includes("MANT") ||
      situacion.includes("FUERA")
    ) {
      resumenTipos[tipo].bloqueadas++;
      totales.bloqueadas++;
    } else if (situacion.includes("OCUPA") || situacion.includes("CASA")) {
      resumenTipos[tipo].ocupadas++;
      totales.ocupadas++;
    }
  });

  let pax = {
    inicio: { ad: 0, jr: 0, mn: 0, in: 0 },
    llegDesayuno: { ad: 0, jr: 0, mn: 0, in: 0 },
    llegNormal: { ad: 0, jr: 0, mn: 0, in: 0 },
    salidas: { ad: 0, jr: 0, mn: 0, in: 0 },
  };
  let ocupacionActiva = 0;
  let cuartosLlegada = 0;
  let cuartosSalida = 0;

  datosGlobales.reservas.forEach((res) => {
    const fIN = parsearFechaSheets(res.entrada);
    const fOUT = parsearFechaSheets(res.salida);
    if (!fIN || !fOUT) return;
    fIN.setHours(0, 0, 0, 0);
    fOUT.setHours(0, 0, 0, 0);

    if (fIN.getTime() === hoyParaStats.getTime()) cuartosLlegada++;
    if (fOUT.getTime() === hoyParaStats.getTime()) cuartosSalida++;
    if (fIN <= hoyParaStats && fOUT > hoyParaStats) ocupacionActiva++;

    const ad = parseInt(res.ad) || 0;
    const jr = parseInt(res.jr) || 0;
    const mn = parseInt(res.mn) || 0;
    const inf = parseInt(res.in) || 0;
    const isInicio = fIN < hoyParaStats && fOUT > hoyParaStats;
    const isSalida = fOUT.getTime() === hoyParaStats.getTime();
    const isLlegada = fIN.getTime() === hoyParaStats.getTime();

    if (isInicio) {
      pax.inicio.ad += ad;
      pax.inicio.jr += jr;
      pax.inicio.mn += mn;
      pax.inicio.in += inf;
    }
    if (isSalida) {
      pax.salidas.ad += ad;
      pax.salidas.jr += jr;
      pax.salidas.mn += mn;
      pax.salidas.in += inf;
    }
    if (isLlegada) {
      if (res.desayuno) {
        pax.llegDesayuno.ad += ad;
        pax.llegDesayuno.jr += jr;
        pax.llegDesayuno.mn += mn;
        pax.llegDesayuno.in += inf;
      } else {
        pax.llegNormal.ad += ad;
        pax.llegNormal.jr += jr;
        pax.llegNormal.mn += mn;
        pax.llegNormal.in += inf;
      }
    }
  });

  let tbodyHab = document
    .getElementById("tablaHabitaciones")
    .querySelector("tbody");
  let htmlHabitaciones = "";

  // Iteramos sobre los tipos de habitaciones para llenar la tabla
  for (const [tipo, stats] of Object.entries(resumenTipos)) {
    if (tipo === "Sin Asignar" && stats.cuartos === 0) continue;
    htmlHabitaciones += `<tr><td style="font-weight:500;">${tipo}</td><td>${stats.cuartos}</td><td>${stats.limpias || "0"}</td><td>${stats.sucias || "0"}</td><td>${stats.ocupadas || "0"}</td><td>${stats.bloqueadas || "0"}</td></tr>`;
  }
  // Fila de totales
  htmlHabitaciones += `<tr class="total-row"><td>TOTAL</td><td>${totales.cuartos}</td><td>${totales.limpias}</td><td>${totales.sucias}</td><td>${totales.ocupadas}</td><td>${totales.bloqueadas}</td></tr>`;

  tbodyHab.innerHTML = htmlHabitaciones;

  const sum = (o) => o.ad + o.jr + o.mn + o.in;
  const tAd =
    pax.inicio.ad + pax.llegDesayuno.ad - pax.salidas.ad + pax.llegNormal.ad;
  const tJr =
    pax.inicio.jr + pax.llegDesayuno.jr - pax.salidas.jr + pax.llegNormal.jr;
  const tMn =
    pax.inicio.mn + pax.llegDesayuno.mn - pax.salidas.mn + pax.llegNormal.mn;
  const tIn =
    pax.inicio.in + pax.llegDesayuno.in - pax.salidas.in + pax.llegNormal.in;
  document.getElementById("tablaMovimientos").querySelector("tbody").innerHTML =
    `
        <tr><td style="font-weight:500;">Ocupados Previos</td><td>${pax.inicio.ad}</td><td>${pax.inicio.jr}</td><td>${pax.inicio.mn}</td><td>${pax.inicio.in}</td><td style="font-weight:700;">${sum(pax.inicio)}</td></tr>
        <tr><td style="font-weight:500;">Llegadas con desayuno</td><td>${pax.llegDesayuno.ad}</td><td>${pax.llegDesayuno.jr}</td><td>${pax.llegDesayuno.mn}</td><td>${pax.llegDesayuno.in}</td><td style="font-weight:700; color: var(--color-status-limpia);">+${sum(pax.llegDesayuno)}</td></tr>
        <tr><td style="font-weight:500;">Salidas de Hoy</td><td>${pax.salidas.ad}</td><td>${pax.salidas.jr}</td><td>${pax.salidas.mn}</td><td>${pax.salidas.in}</td><td style="font-weight:700; color: var(--color-status-bloq);">-${sum(pax.salidas)}</td></tr>
        <tr><td style="font-weight:500;">Llegadas Normales</td><td>${pax.llegNormal.ad}</td><td>${pax.llegNormal.jr}</td><td>${pax.llegNormal.mn}</td><td>${pax.llegNormal.in}</td><td style="font-weight:700; color: var(--color-status-limpia);">+${sum(pax.llegNormal)}</td></tr>
        <tr class="total-row"><td>Total a Dormir</td><td>${tAd}</td><td>${tJr}</td><td>${tMn}</td><td>${tIn}</td><td>${tAd + tJr + tMn + tIn}</td></tr>
      `;

  const paxDesayuno = sum(pax.inicio) + sum(pax.llegDesayuno);
  const paxComidaCena = paxDesayuno - sum(pax.salidas) + sum(pax.llegNormal);
  document.getElementById("fbGrid").innerHTML = `
        <div class="fb-item"><div class="fb-icon"><span class="material-symbols-outlined">coffee</span></div><div class="fb-number">${paxDesayuno}</div><div class="fb-label">Desayuno</div></div>
        <div class="fb-item"><div class="fb-icon"><span class="material-symbols-outlined">lunch_dining</span></div><div class="fb-number">${paxComidaCena}</div><div class="fb-label">Comida</div></div>
        <div class="fb-item"><div class="fb-icon"><span class="material-symbols-outlined">dinner_dining</span></div><div class="fb-number">${paxComidaCena}</div><div class="fb-label">Cena</div></div>
      `;

  const ocupacionPct =
    totales.cuartos > 0
      ? Math.round((ocupacionActiva / totales.cuartos) * 100)
      : 0;
  document.getElementById("kpiContainer").innerHTML =
    `<div class="kpi-box"><div class="kpi-value">${ocupacionPct}%</div><div class="kpi-label">Ocupación</div></div><div class="kpi-box"><div class="kpi-value">${cuartosLlegada}</div><div class="kpi-label">Llegadas</div></div><div class="kpi-box"><div class="kpi-value">${cuartosSalida}</div><div class="kpi-label">Salidas</div></div>`;

  const ctx = document.getElementById("limpiezaChart").getContext("2d");
  const isDark = document.body.classList.contains("dark-mode");
  const colorTxt = isDark ? "#E8EAED" : "#3C4043";
  if (chartInstance) chartInstance.destroy();

  chartInstance = new Chart(ctx, {
    type: "bar",
    data: {
      labels: ["Estado Físico"],
      datasets: [
        {
          label: "Limpias",
          data: [totales.limpias],
          backgroundColor: isDark ? "#6DD58C" : "#1EA446",
          borderRadius: 4,
        },
        {
          label: "Sucias",
          data: [totales.sucias],
          backgroundColor: isDark ? "#FDE293" : "#F9AB00",
          borderRadius: 4,
        },
        {
          label: "Ocupadas",
          data: [totales.ocupadas],
          backgroundColor: isDark ? "#A8C7FA" : "#1A73E8",
          borderRadius: 4,
        },
        {
          label: "Bloqueadas",
          data: [totales.bloqueadas],
          backgroundColor: isDark ? "#F2B8B5" : "#D93025",
          borderRadius: 4,
        },
      ],
    },
    options: {
      indexAxis: "y",
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        x: { stacked: true, display: false },
        y: { stacked: true, display: false },
      },
      plugins: {
        legend: {
          position: "bottom",
          labels: {
            color: colorTxt,
            font: { family: "Google Sans" },
            boxWidth: 12,
            padding: 15,
          },
        },
        tooltip: {
          callbacks: {
            label: function (context) {
              return context.dataset.label + ": " + context.raw;
            },
          },
        },
      },
    },
  });
}

/**
 * Muestra la tabla con la lista de reservaciones
 */
function renderizarTablaReservas() {
  const tbody = document.querySelector("#tablaListaReservas tbody");
  if (!datosGlobales || !datosGlobales.reservas) return;

  const reservasOrdenadas = [...datosGlobales.reservas].sort(
    (a, b) => new Date(b.entrada) - new Date(a.entrada),
  );

  let htmlReservas = "";
  const hoyReal = new Date();
  hoyReal.setHours(0, 0, 0, 0);

  window.reservasMap = {};

  reservasOrdenadas.forEach((res) => {
    window.reservasMap[res.reserva] = res;
    let txtStatus = res.estado ? res.estado.toUpperCase() : "PENDIENTE";
    const fOUT = parsearFechaSheets(res.salida);

    if (fOUT && fOUT < hoyReal && txtStatus === "HOSPEDADO") {
      txtStatus = "FINALIZADA";
    }

    txtStatus = txtStatus.trim();
    let actionContent = "";

    if (txtStatus === "HOSPEDADO" || txtStatus === "IN-HOUSE") {
      actionContent = `<span style="color: var(--primary); font-weight: 600; font-size: 13px; display: inline-flex; align-items: center; justify-content: center; gap: 4px;" onclick="event.stopPropagation();"><span class="material-symbols-outlined" style="font-size: 18px; font-variation-settings: 'FILL' 1;">notifications</span> Hospedado</span>`;
    } else if (
      !res.habitacion ||
      res.habitacion.trim() === "" ||
      res.habitacion.trim() === "-"
    ) {
      actionContent = `<button class="md3-btn-action-assign" onclick="event.stopPropagation(); abrirModalAsignar('${res.reserva}');"><span class="material-symbols-outlined" style="font-size: 18px;">bed</span> Asignar</button>`;
    } else {
      actionContent = `<button class="md3-btn-action-checkin" onclick="event.stopPropagation(); abrirModalCheckin('${res.reserva}');"><span class="material-symbols-outlined" style="font-size: 18px;">how_to_reg</span> Check-In</button>`;
    }

    if (txtStatus === "CANCELADA") {
      actionContent = `<span style="color: var(--error); font-weight: 600; font-size: 13px; display: inline-flex; align-items: center; justify-content: center; gap: 4px;"><span class="material-symbols-outlined" style="font-size: 18px;">cancel</span> Cancelada</span>`;
    } else if (txtStatus === "FINALIZADA") {
      actionContent = `<span style="color: var(--text-muted); font-weight: 600; font-size: 13px; display: inline-flex; align-items: center; justify-content: center; gap: 4px;"><span class="material-symbols-outlined" style="font-size: 18px;">logout</span> Finalizada</span>`;
    }

    // Formateo de PAX
    const paxArr = [];
    if (res.ad > 0) paxArr.push(`${res.ad}AD`);
    if (res.jr > 0) paxArr.push(`${res.jr}JR`);
    if (res.mn > 0) paxArr.push(`${res.mn}MN`);
    if (res.in > 0) paxArr.push(`${res.in}IN`);
    const paxStr = paxArr.length > 0 ? paxArr.join(" · ") : "0 PAX";

    const paxHTML = `<div style="font-size: 11px; color: var(--text-muted); margin-top: 4px; display: flex; align-items: center; gap: 4px; font-weight: 500;"><span class="material-symbols-outlined" style="font-size: 14px;">group</span> ${paxStr}</div>`;
    const telHTML = res.tel
      ? `<div style="font-size: 11px; color: var(--text-muted); margin-top: 2px; display: flex; align-items: center; gap: 4px;"><span class="material-symbols-outlined" style="font-size: 12px;">call</span> ${res.tel}</div>`
      : "";

    htmlReservas += `
          <tr style="vertical-align: middle; cursor: pointer; transition: background 0.2s;" class="tr-hover-edit" onclick="abrirModalEditar('${res.reserva}')">
            <td style="font-weight: 600; color: var(--on-surface); font-size: 14px;">${res.reserva}</td>
            <td style="text-align: left;">
              <div style="font-weight: 500; font-size: 13px; color: var(--on-surface); text-transform: uppercase;">${res.huesped}</div>
              ${paxHTML}
              ${telHTML}
            </td>
            <td style="font-size: 13px; color: var(--on-surface-variant);">${res.entrada}</td>
            <td style="font-size: 13px; color: var(--on-surface-variant);">${res.salida}</td>
            <td>
              <div style="font-weight: 700; color: var(--primary); font-size: 14px;">${res.habitacion || "-"}</div>
              <div style="font-size: 11px; color: var(--text-muted); text-transform: uppercase; margin-top: 2px;">${res.tipo || res.tipoReserva || "-"}</div>
            </td>
            <td>
              <div style="font-weight: 700; color: var(--color-status-limpia); font-size: 14px;">${res.tarifa ? "$" + res.tarifa : "-"}</div>
            </td>
            <td>
              <div style="font-weight: 500; font-size: 12px; color: var(--on-surface);">${res.agencia || "-"}</div>
            </td>
            <td style="text-align: center;">${actionContent}</td>
          </tr>
        `;
  });

  tbody.innerHTML = htmlReservas;
}

/**
 * Filtra las reservas en la tabla según el texto ingresado
 */
function filtrarReservas() {
  const input = document.getElementById("searchReserva").value.toLowerCase();
  const filas = document.querySelectorAll("#tablaListaReservas tbody tr");
  filas.forEach((fila) => {
    const textoFila = fila.innerText.toLowerCase();
    fila.style.display = textoFila.includes(input) ? "" : "none";
  });
}

function obtenerClaseStatusVibrante(situacion) {
  const s = String(situacion || "").toUpperCase();
  if (s.includes("SUCIA") || s === "VS") return "status-sucia";
  if (
    s.includes("LIMPIA") ||
    (s.includes("VACIA") && !s.includes("SUCIA")) ||
    s === "VL"
  )
    return "status-limpia";
  if (s.includes("OCUPA") || s.includes("CASA")) return "status-ocupa";
  if (
    s.includes("BLOQ") ||
    s.includes("FUERA") ||
    s.includes("MANT") ||
    s.includes("OUT")
  )
    return "status-bloq";
  return "status-default";
}

// Paleta MD3 tonal compartida entre Rack y Gantt
const STATUS_PALETTE = {
  "status-limpia": {
    tonal: "rgba(44, 122, 81, 0.07)",
    border: "#2c7a51",
    chipBg: "#2c7a51",
    chipTxt: "#ffffff",
    icon: "check_circle",
    label: "Limpia",
  },
  "status-sucia": {
    tonal: "rgba(176, 125, 30, 0.09)",
    border: "#b07d1e",
    chipBg: "#b07d1e",
    chipTxt: "#ffffff",
    icon: "cleaning_services",
    label: "Sucia",
  },
  "status-ocupa": {
    tonal: "rgba(52, 92, 133, 0.09)",
    border: "#345c85",
    chipBg: "#345c85",
    chipTxt: "#ffffff",
    icon: "key",
    label: "Ocupada",
  },
  "status-bloq": {
    tonal: "rgba(156, 67, 78, 0.09)",
    border: "#9c434e",
    chipBg: "#9c434e",
    chipTxt: "#ffffff",
    icon: "build",
    label: "Bloqueada",
  },
  "status-default": {
    tonal: "transparent",
    border: "var(--border-color)",
    chipBg: "var(--surface-variant)",
    chipTxt: "var(--text-muted)",
    icon: "help_outline",
    label: "Sin est.",
  },
};

/* --- GANTT (TAPE CHART) --- */
function renderizarTablero() {
  if (!datosGlobales || !datosGlobales.habitaciones) return;
  const roomsCol = document.getElementById("roomsCol");
  const datesRow = document.getElementById("datesRow");
  const gridContainer = document.getElementById("gridContainer");

  let htmlRooms = '<div class="room-header"></div>'; // Adiós palabra HABITACION
  let htmlGrid = "";

  const hoyReal = new Date();
  hoyReal.setHours(0, 0, 0, 0);
  let htmlDates = "";
  for (let i = 0; i < DIAS_A_MOSTRAR; i++) {
    let fechaCelda = new Date(fechaVistaActual);
    fechaCelda.setDate(fechaCelda.getDate() + i);
    let esHoy = fechaCelda.getTime() === hoyReal.getTime();
    let claseCirculo = esHoy ? "date-day hoy" : "date-day";
    htmlDates += `<div class="date-cell"><span class="date-name">${fechaCelda.toLocaleDateString("es-MX", { weekday: "short" })}</span><div class="${claseCirculo}">${fechaCelda.getDate()}</div></div>`;
  }
  datesRow.innerHTML = htmlDates;

  datosGlobales.habitaciones.forEach((hab) => {
    const claseStatus = obtenerClaseStatusVibrante(hab.situacion);
    const p = STATUS_PALETTE[claseStatus] || STATUS_PALETTE["status-default"];

    // Borde izquierdo fuerte = el único indicador de status en el Gantt
    const borderAccent = claseStatus === "status-default"
      ? "3.5px solid var(--border-color)"
      : `3.5px solid ${p.border}`;

    // Dot de estado: pequeño círculo sólido al extremo derecho
    const dotColor = claseStatus === "status-default" ? "var(--border-color)" : p.border;
    const dotHTML = `<div style="
      width: 9px;
      height: 9px;
      border-radius: 50%;
      background-color: ${dotColor};
      flex-shrink: 0;
      opacity: 0.85;
    "></div>`;

    let tooltipHab = hab.notasBloqueo
      ? ` title="Motivo: ${hab.notasBloqueo}"`
      : "";

    htmlRooms += `
      <div class="room-cell" style="
        background-color: ${p.tonal};
        border-left: ${borderAccent};
        padding-left: 12px;
        cursor: pointer;
      " onclick="window.abrirModalHabitacion(${hab.numero})"${tooltipHab}>
        <div style="display:flex;flex-direction:column;align-items:flex-start;gap:1px;flex:1;min-width:0;">
          <div style="font-family:'Google Sans',sans-serif;font-size:15px;font-weight:600;line-height:1.1;color:var(--text-main);letter-spacing:-0.2px;">${hab.numero}</div>
          <div style="font-family:'Roboto',sans-serif;font-size:9px;font-weight:500;text-transform:uppercase;letter-spacing:0.9px;color:var(--text-muted);">${hab.tipo || "S/A"}</div>
        </div>
        ${dotHTML}
      </div>`;

    let rowCols = "";
    for (let i = 0; i < DIAS_A_MOSTRAR; i++) {
      let fechaCelda = new Date(fechaVistaActual);
      fechaCelda.setDate(fechaCelda.getDate() + i);
      let extraClass = fechaCelda.getTime() === hoyReal.getTime() ? " hoy" : "";
      rowCols += `<div class="grid-cell${extraClass}"></div>`;
    }
    htmlGrid += `<div class="grid-row" id="row-${hab.numero}">${rowCols}</div>`;
  });

  roomsCol.innerHTML = htmlRooms;
  gridContainer.innerHTML = htmlGrid;

  const anchoCelda = Math.max(
    110,
    Math.floor(datesRow.clientWidth / DIAS_A_MOSTRAR),
  );
  document.querySelectorAll(".date-cell").forEach((cell) => {
    cell.style.width = `${anchoCelda}px`;
    cell.style.minWidth = `${anchoCelda}px`;
    cell.style.maxWidth = `${anchoCelda}px`;
  });
  document.querySelectorAll(".grid-row").forEach((row) => {
    row.style.width = `${anchoCelda * DIAS_A_MOSTRAR}px`;
    row.querySelectorAll(".grid-cell").forEach((cell) => {
      cell.style.width = `${anchoCelda}px`;
      cell.style.minWidth = `${anchoCelda}px`;
      cell.style.maxWidth = `${anchoCelda}px`;
    });
  });

  setTimeout(() => {
    const celdaEjemplo = document.querySelector(".date-cell");
    const anchoCelda = celdaEjemplo ? celdaEjemplo.offsetWidth : 120;
    datosGlobales.reservas.forEach((res) => {
      try {
        if (!res.habitacion || res.habitacion === "") return;
        const filaDestino = document.getElementById(`row-${res.habitacion}`);
        if (!filaDestino) return;
        const fIN = parsearFechaSheets(res.entrada);
        const fOUT = parsearFechaSheets(res.salida);
        if (!fIN || !fOUT) return;
        fIN.setHours(0, 0, 0, 0);
        fOUT.setHours(0, 0, 0, 0);

        const diffInicioDias = Math.round(
          (fIN - fechaVistaActual) / (1000 * 60 * 60 * 24),
        );
        const nochesReales = Math.round((fOUT - fIN) / (1000 * 60 * 60 * 24));
        if (
          diffInicioDias + nochesReales <= 0 ||
          diffInicioDias >= DIAS_A_MOSTRAR
        )
          return;

        let posicionX = diffInicioDias * anchoCelda + anchoCelda / 2;
        let anchoBloque = nochesReales * anchoCelda;
        if (posicionX < 0) {
          anchoBloque += posicionX;
          posicionX = 0;
        }
        if (posicionX + anchoBloque > DIAS_A_MOSTRAR * anchoCelda) {
          anchoBloque = DIAS_A_MOSTRAR * anchoCelda - posicionX;
        }

        const bloque = document.createElement("div");
        const estadoStr = String(res.estado || "PENDIENTE").toUpperCase();

        let claseEstado;
        if (estadoStr.includes("HOSPEDADO") || estadoStr.includes("EN CASA") || estadoStr.includes("IN-HOUSE")) {
          claseEstado = "reserva-block estado-hospedado";   // Azul sólido
        } else if (estadoStr.includes("FINALIZADA") || estadoStr.includes("CANCELADA")) {
          claseEstado = "reserva-block estado-finalizada";  // Azul opaco sin diagonales
        } else {
          claseEstado = "reserva-block estado-pendiente";   // Azul opaco + diagonales (PENDIENTE / sin estado)
        }

        bloque.className = claseEstado;
        bloque.style.left = `${posicionX + 2}px`;
        bloque.style.width = `${anchoBloque - 4}px`;

        const notaTooltip = res.notas ? `\nNotas: ${res.notas}` : "";
        bloque.title = `Reserva: ${res.reserva}\nHuésped: ${res.huesped}\nEntrada: ${formateaMX(fIN)}\nSalida: ${formateaMX(fOUT)}${notaTooltip}`;
        bloque.innerHTML = `<span class="reserva-texto">${res.huesped}</span>`;
        bloque.style.cursor = "pointer";
        bloque.onclick = () => {
          window.abrirModalEditar(res.reserva);
        };
        filaDestino.appendChild(bloque);
      } catch (e) {}
    });
  }, 50);
}

function renderizarRack() {
  const container = document.getElementById("rackContainer");
  container.innerHTML = "";
  if (!datosGlobales || !datosGlobales.habitaciones) return;

  try {
    arquitecturaHotel.forEach((fila) => {
      const rowDiv = document.createElement("div");
      rowDiv.className = "rack-row";
      fila.forEach((par) => {
        const pairDiv = document.createElement("div");
        pairDiv.className = "room-pair";
        par.forEach((num) => {
          const card = document.createElement("div");
          if (num === null || num === undefined) {
            card.className = "rack-room empty";
          } else {
            card.className = "rack-room rack-room-keycard";
            const info = datosGlobales.habitaciones.find((h) => h.numero == num);
            if (info) {
              try {
                const claseStatus = obtenerClaseStatusVibrante(info.situacion);
                const p = STATUS_PALETTE[claseStatus] || STATUS_PALETTE["status-default"];

                // Keycard: no tonal bg, no border accent — la cabecera sólida lo dice todo
                card.style.cssText = `
                  background-color: var(--bg-surface);
                  border: 1px solid ${claseStatus === "status-default" ? "var(--border-color)" : p.border + "30"};
                  overflow: hidden;
                  padding: 0;
                  flex-direction: column;
                  align-items: stretch;
                  justify-content: flex-start;
                `;
                card.onclick = () => window.abrirModalHabitacion(info.numero);
                if (info.notasBloqueo) card.title = `Motivo: ${info.notasBloqueo}`;

                card.innerHTML = `
                  <div style="
                    background-color: ${p.chipBg};
                    height: 34px;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    flex-shrink: 0;
                  ">
                    <span class="material-symbols-outlined" style="
                      font-size: 18px;
                      color: #ffffff;
                      font-variation-settings: 'FILL' 1;
                    ">${p.icon}</span>
                  </div>
                  <div style="
                    display: flex;
                    flex-direction: column;
                    align-items: center;
                    justify-content: center;
                    flex: 1;
                    padding: 6px 4px 4px;
                    gap: 1px;
                  ">
                    <div style="
                      font-family: 'Google Sans', sans-serif;
                      font-size: 24px;
                      font-weight: 500;
                      line-height: 1;
                      color: var(--text-main);
                      letter-spacing: -0.5px;
                    ">${info.numero}</div>
                    <div style="
                      font-family: 'Roboto', sans-serif;
                      font-size: 8.5px;
                      font-weight: 600;
                      text-transform: uppercase;
                      letter-spacing: 0.8px;
                      color: var(--text-muted);
                      margin-top: 2px;
                    ">${info.tipo || "S/A"}</div>
                  </div>
                `;
              } catch (errHab) {
                card.innerHTML = `<div style="font-size:14px;font-weight:700;color:var(--text-main);">${num}</div>`;
              }
            } else {
              card.style.cssText = "border: 1px dashed var(--border-color); opacity: 0.4; overflow:hidden; padding:0;";
              card.innerHTML = `<div style="height:34px;background:var(--surface-variant);"></div><div style="padding:6px;text-align:center;font-family:'Google Sans',sans-serif;font-size:20px;font-weight:500;color:var(--text-muted);">${num}</div>`;
            }
          }
          pairDiv.appendChild(card);
        });
        rowDiv.appendChild(pairDiv);
      });
      container.appendChild(rowDiv);
    });
  } catch (errFila) {
    console.error("Error Rack:", errFila);
  }
}

function parsearFechaSheets(fechaStr) {
  if (!fechaStr) return null;
  let p = String(fechaStr).split(/[T\/\-]/);
  if (p.length >= 3) {
    if (p[0].length === 4)
      return new Date(parseInt(p[0]), parseInt(p[1]) - 1, parseInt(p[2]));
    else if (p[2].length >= 2) {
      let anio = p[2].length === 2 ? "20" + p[2] : p[2];
      return new Date(parseInt(anio), parseInt(p[1]) - 1, parseInt(p[0]));
    }
  }
  return new Date(fechaStr);
}
const formateaMX = (f) =>
  `${String(f.getDate()).padStart(2, "0")}/${String(f.getMonth() + 1).padStart(2, "0")}/${f.getFullYear()}`;

// ==========================================
// MOTOR DE EXTRACCIÓN DE TEXTO (COMÚN)
// ==========================================
async function extraerTextoDePDF(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = async function () {
      try {
        const loadingTask = pdfjsLib.getDocument({
          data: new Uint8Array(this.result),
        });
        const pdf = await loadingTask.promise;
        let textoCompleto = "";
        for (let i = 1; i <= pdf.numPages; i++) {
          const page = await pdf.getPage(i);
          const textContent = await page.getTextContent();

          let textoPagina = "";
          let ultimaY = null;

          textContent.items.forEach((item) => {
            let y = Math.abs(Math.round(item.transform[5]));
            if (ultimaY === null) {
              textoPagina += item.str;
              ultimaY = y;
            } else if (Math.abs(y - ultimaY) < 5) {
              // Si está en el mismo renglón visual (margen de 5pts)
              textoPagina += " " + item.str;
            } else {
              // Nuevo renglón
              textoPagina += "\n" + item.str;
              ultimaY = y;
            }
          });
          textoCompleto += textoPagina + "\n";
        }
        resolve(textoCompleto);
      } catch (e) {
        reject(e);
      }
    };
    reader.readAsArrayBuffer(file);
  });
}

// ==========================================
// FUNCIÓN 1: LECTURA DE LLEGADAS PROBABLES
// ==========================================
window.procesarPDFLlegadas = async function (input) {
  const files = input.files;
  if (!files || files.length === 0) return;
  mostrarOverlayCarga();
  document.getElementById("loading").innerText = "Procesando Llegadas...";

  let totalCreadas = 0;
  let totalErrores = 0;

  for (const file of files) {
    try {
      const textoCrudo = await extraerTextoDePDF(file);
      // console.log("📝 TEXTO CRUDO LLEGADAS (primeros 500 chars):", textoCrudo.substring(0, 500)); // [Auto-silenciado por Callimar Maintenance]
      // Tolerancia a minúsculas y omitir LLEGADAS si N.RES sí existe
      if (
        !textoCrudo.toUpperCase().includes("LLEGADAS") &&
        !textoCrudo.toUpperCase().includes("N.RES:")
      ) {
        console.warn(
          "⚠️ PDF no contiene LLEGADAS ni N.RES:, ignorando archivo.",
        );
        continue;
      }

      const bloques = textoCrudo.split(/N\.RES:/i).slice(1);
      // console.log("🔍 Se encontraron", bloques.length, "bloques de reservas para procesar."); // [Auto-silenciado por Callimar Maintenance]
      for (const bloque of bloques) {
        try {
          // Folio (obligatorio)
          const folioMatch = bloque.match(/^\s*([\d\s]+)/);
          if (!folioMatch || !folioMatch[1].trim()) {
            console.warn(
              "⏳ Fallo lectura de Folio en bloque:",
              bloque.substring(0, 100),
            );
            totalErrores++;
            continue;
          }
          const folio = folioMatch[1].replace(/\s+/g, "");

          // Nombre (obligatorio)
          const huespedMatch = bloque.match(
            /NOMB:\s*([\s\S]*?)(?=\s*ENT:|\s*SAL:|\r?\n|$)/i,
          );
          if (!huespedMatch || !huespedMatch[1].trim()) {
            console.warn(
              "⏳ Fallo lectura de NOMB en folio:",
              folio,
              bloque.substring(0, 100),
            );
            totalErrores++;
            continue;
          }
          const huesped = huespedMatch[1].trim().replace(/[\r\n]+/g, " ");

          // Compañía (opcional)
          const compaMatch = bloque.match(
            /COMPA:\s*([\s\S]*?)(?=\s*TEL:|\s*TAR:|\r?\n|$)/i,
          );
          const compa = compaMatch
            ? compaMatch[1].trim().replace(/[\r\n]+/g, " ")
            : "";

          // Teléfono (opcional)
          const telMatch = bloque.match(
            /TEL:\s*([\s\S]*?)(?=\s*TAR:|\r?\n|$)/i,
          );
          const tel = telMatch
            ? telMatch[1].trim().replace(/[\r\n]+/g, " ")
            : "";

          // Observaciones (opcional - multilínea)
          const obsMatch = bloque.match(
            /OBSERV:\s*([\s\S]*?)(?=\s*R\.F\.C\.:|$)/i,
          );
          const notas = obsMatch
            ? obsMatch[1].trim().replace(/[\r\n]+/g, " ")
            : "";

          // OCR Nuevo: Desayuno detectado en las notas
          const tieneDesayuno = /desayuno/i.test(notas);

          // Tipo cuarto (obligatorio)
          const tipoMatch = bloque.match(/TIPO:\s*([A-Z]{1,3})/i);
          let tipoReserva = "STANDARD";
          if (tipoMatch) {
            const tC = tipoMatch[1].trim().toUpperCase();
            if (tC === "DL") tipoReserva = "DELUXE";
            else if (tC === "JS") tipoReserva = "JUNIOR SUITE";
            else if (tC === "MS") tipoReserva = "MASTER SUITE";
            else if (tC === "GS") tipoReserva = "GRAN SUITE";
            else if (tC === "V") tipoReserva = "VILLA";
            else if (tC === "M") tipoReserva = "MASTER";
            else if (tC === "MV") tipoReserva = "MASTER VIEW";
            else if (tC === "DLM") tipoReserva = "DELUXE MONTAÑA";
            else if (tC === "J") tipoReserva = "JUNIOR";
            else tipoReserva = tC; // fallback si hay algo nuevo
          }

          // Fechas (obligatorio)
          const entMatch = bloque.match(
            /ENT:\s*([\d\s]{2,4}\/[\d\s]{2,4}\/[\d\s]{2,4})/i,
          );
          const salMatch = bloque.match(
            /SAL:\s*([\d\s]{2,4}\/[\d\s]{2,4}\/[\d\s]{2,4})/i,
          );
          if (!entMatch || !salMatch) {
            console.warn(
              `⏳ Fallo de Fechas en folio ${folioMatch ? folioMatch[1] : "?"}. Fecha detectada no válida en:`,
              bloque.substring(0, 100),
            );
            totalErrores++;
            continue;
          }
          const entradaCruda = entMatch[1].replace(/\s+/g, "");
          const salidaCruda = salMatch[1].replace(/\s+/g, "");

          const normalizarYear = (f) => {
            let p = f.split("/");
            if (p.length === 3 && p[2].length === 2) p[2] = "20" + p[2];
            return p.join("/");
          };
          const entrada = normalizarYear(entradaCruda);
          const salida = normalizarYear(salidaCruda);

          // Tarifa (opcional)
          const tarMatch = bloque.match(
            /TAR:[\s\$]*([\s\S]*?)(?=\s*TIPO:|\r?\n|$)/i,
          );
          const tarifa = tarMatch
            ? tarMatch[1].trim().replace(/[^\d,\.]/g, "")
            : "";

          // Personas (opcional)
          const perMatch = bloque.match(/PER:\s*(\d+)/i);
          const ad = perMatch ? parseInt(perMatch[1]) : 1;

          // Crear registro con historial
          const ahora = new Date().toISOString();
          const datosReserva = {
            reserva: folio,
            huesped: huesped,
            tel: tel,
            notas: notas,
            agencia: compa,
            tipo: tipoReserva,
            tarifa: tarifa,
            entrada: entrada,
            salida: salida,
            habitacion: "",
            estado: "PENDIENTE",
            ad: ad,
            jr: 0,
            mn: 0,
            in: 0,
            desayuno: tieneDesayuno,
            historial: [
              {
                timestamp:   ahora,
                evento:      "RESERVA_CREADA",
                descripcion: "Reservación registrada al importar el reporte 'Llegadas Probables' (PDF).",
                origen:      "pdf_llegadas_probables",
              },
            ],
          };

          await db
            .collection("reservaciones")
            .doc(folio)
            .set(datosReserva, { merge: true });
          totalCreadas++;
        } catch (blockError) {
          console.error("Error procesando bloque individual:", blockError);
          totalErrores++;
        }
      }
    } catch (error) {
      console.error("Error OCR en archivo:", error);
    }
  }

  alert(
    `✅ Llegadas: ${totalCreadas} creadas. ⚠️ ${totalErrores} rechazadas (datos incompletos).`,
  );
  input.value = "";
  actualizarDatosManualmente();
};

// ==========================================
// FUNCIÓN 2: REPORTE ESTADÍSTICO IN-HOUSE
// Columnas del doc: HAB|NOMBRE|TARIFA|PAGO|SEG.|SALDO|PROCED.|C.M.|PERS|ENTRADA|SALIDA|EMPRESA|RESER
// Estrategia: lectura línea a línea, anchoring posicional desde los extremos.
// ==========================================
window.procesarPDFInHouse = async function (input) {
  const files = input.files;
  if (!files || files.length === 0) return;
  mostrarOverlayCarga();
  document.getElementById("loading").innerText = "Procesando Huéspedes en Hotel...";

  let totalActualizadas = 0;
  let totalErrores      = 0;

  // Helper: dd/mm/yy → dd/mm/yyyy
  const expandirAnio = (f) => {
    const p = f.split("/");
    if (p.length === 3 && p[2].length === 2) p[2] = "20" + p[2];
    return p.join("/");
  };

  // Helper: "2.13" → { ad:2, jr:1, mn:3 }
  const parsearPers = (str) => {
    const [ent = "0", dec = "00"] = str.split(".");
    return {
      ad: parseInt(ent)    || 0,
      jr: parseInt(dec[0]) || 0,
      mn: parseInt(dec[1]) || 0,
    };
  };

  for (const file of files) {
    try {
      const textoCrudo = await extraerTextoDePDF(file);

      // Validación mínima del documento
      const textoUp = textoCrudo.toUpperCase();
      if (
        !textoUp.includes("REPORTE") &&
        !textoUp.includes("ESTADISTICO") &&
        !textoUp.includes("HUESPED")
      ) {
        console.warn("⚠️ PDF no reconocido como reporte estadístico in-house. Saltando.");
        continue;
      }

      const lineas = textoCrudo.split("\n");

      for (const lineaRaw of lineas) {
        const linea = lineaRaw.replace(/\s+/g, " ").trim();
        if (!linea || linea.length < 20) continue;

        try {
          // ── PASO 1: Línea debe iniciar con 3 dígitos (número de habitación) ──
          const habMatch = linea.match(/^(\d{3})\s/);
          if (!habMatch) continue;
          const habitacion = habMatch[1];
          if (!esHabitacionValida(habitacion)) continue;

          // ── PASO 2: Folio al FINAL de línea (5-8 dígitos) ──
          const folioMatch = linea.match(/\b(\d{5,8})\s*$/);
          if (!folioMatch) continue;
          const folio = folioMatch[1];

          // ── PASO 3: Dos fechas dd/mm/yy (ENTRADA y SALIDA) ──
          const fechasArr = [...linea.matchAll(/\b(\d{2}\/\d{2}\/\d{2})\b/g)];
          if (fechasArr.length < 2) continue;
          const entrada = expandirAnio(fechasArr[0][1]);
          const salida  = expandirAnio(fechasArr[fechasArr.length - 1][1]);

          // ── PASO 4: EMPRESA — entre última fecha y folio ──
          const idxUltimaFecha = linea.lastIndexOf(fechasArr[fechasArr.length - 1][1]);
          const trasFechas     = linea.substring(idxUltimaFecha + 8).trim(); // 8 = len("dd/mm/yy")
          const empresa        = trasFechas.replace(/\b\d{5,8}\s*$/, "").trim();

          // ── PASO 5: PERS justo antes de ENTRADA — formato X.YZ ──
          const idxPrimeraFecha = linea.indexOf(fechasArr[0][1]);
          const antesEntrada    = linea.substring(0, idxPrimeraFecha).trim();
          const persMatch       = antesEntrada.match(/\b(\d{1,2}\.\d{2})\s*$/);
          const { ad, jr, mn } = persMatch
            ? parsearPers(persMatch[1])
            : { ad: 0, jr: 0, mn: 0 };

          // ── PASO 6: C.M. — habitación maestra, siempre 3 dígitos si existe ──
          const antePers      = antesEntrada
            .substring(0, antesEntrada.length - (persMatch ? persMatch[0].length : 0))
            .trim();
          // C.M. es un número de habitación (3 dígitos exactos), se valida contra el inventario
          const cmMatch       = antePers.match(/\b(\d{3})\s*$/);
          const cuentaMaestra = (cmMatch && esHabitacionValida(cmMatch[1])) ? cmMatch[1] : "";

          // ── PASO 7: NOMBRE y TARIFA — inicio de línea tras HAB ──
          // Nombre: letras+espacios en español, se detiene ante el primer número de tarifa
          const afterHab = linea.substring(habMatch[0].length);
          const ntMatch  = afterHab.match(/^([A-ZÁÉÍÓÚÑÜÀÂÊÎÔÙ\s]+?)\s+([\d,]+\.\d{2})\s+/i);
          const nombre   = ntMatch ? ntMatch[1].trim() : "";
          const tarifa   = ntMatch ? ntMatch[2].replace(/,/g, "") : "";

          // Validación: folio y nombre son obligatorios
          if (!folio || !nombre) {
            console.warn(`⚠️ Línea sin folio o nombre — Hab:${habitacion}`, linea.substring(0, 80));
            totalErrores++;
            continue;
          }

          // ── GUARDAR ──
          const ahora = new Date().toISOString();

          const eventoReserva = {
            timestamp:   ahora,
            evento:      "HABITACION_ASIGNADA",
            descripcion: `Habitación ${habitacion} asignada al importar el 'Reporte Estadístico de Huéspedes en el Hotel' (PDF).${cuentaMaestra ? ` C.M.: ${cuentaMaestra}.` : ""}`,
            origen:      "pdf_reporte_inhouse",
          };

          // Actualizar RESERVACIÓN — merge:true preserva `tipo` (DELUXE, etc.) y demás datos previos
          await db.collection("reservaciones").doc(folio).set(
            {
              reserva:       folio,
              huesped:       nombre,
              habitacion:    habitacion,
              entrada:       entrada,
              salida:        salida,
              estado:        "HOSPEDADO",
              tarifa:        tarifa,
              agencia:       empresa,
              ad:            ad,
              jr:            jr,
              mn:            mn,
              cuentaMaestra: cuentaMaestra,
              historial:     firebase.firestore.FieldValue.arrayUnion(eventoReserva),
            },
            { merge: true }
          );

          // NOTA: situacion de la habitación es gestionada por el PDF de ama de llaves.
          // El PDF in-house NO modifica habitaciones.situacion.

          totalActualizadas++;
        } catch (lineaError) {
          console.error("Error en línea in-house:", lineaError.message, "|", lineaRaw.substring(0, 80));
          totalErrores++;
        }
      }
    } catch (archivoError) {
      console.error("Error OCR en archivo in-house:", archivoError);
      totalErrores++;
    }
  }

  alert(
    `🏠 In-House: ${totalActualizadas} habitaciones asignadas.${totalErrores ? ` ⚠️ ${totalErrores} líneas rechazadas.` : ""}`
  );
  input.value = "";
  actualizarDatosManualmente();
};

// ==========================================
// PROCESADOR DE CALENDARIO (AMA DE LLAVES E HISTÓRICO DE BLOQUEOS)
// ==========================================
// ==========================================
// FUNCIÓN 3: LECTURA DE AMA DE LLAVES (ACTUALIZAR ESTADO DE HABITACIONES)
// ==========================================
window.procesarPDFAma = async function (input) {
  const files = input.files;
  if (!files || files.length === 0) return;
  mostrarOverlayCarga();
  document.getElementById("loading").innerText =
    "Procesando Estado de Habitaciones...";

  let totalActualizadas = 0;
  let totalErrores = 0;
  const ahora = new Date().toISOString();
  const fechaStr = new Date(fechaVistaActual).toISOString().split("T")[0];

  for (const file of files) {
    try {
      const textoCrudo = await extraerTextoDePDF(file);
      const lineas = textoCrudo.split("\n");
      const estatusMap = {};

      lineas.forEach((line) => {
        line = line.replace(/\s+/g, " ").trim().toUpperCase();
        if (!line) return;

        // Analizar solo filas que inicien verdaderamente con 3 dígitos (Ej. "116 DANIEL...")
        const objMatch = line.match(/^\s*(\d{3})\b/);
        if (!objMatch) return;

        const habitacion = objMatch[1].trim();

        if (!esHabitacionValida(habitacion)) {
          return;
        }

        let situacionReal = "OCUPA";
        let notasBloqueo = "";

        if (line.includes("LIMPIA")) {
          situacionReal = "VACIA LIMPIA";
        } else if (line.includes("SUCIA")) {
          situacionReal = "VACIA SUCIA";
        } else if (line.includes("BLOQUEA") || line.includes("BLOQUEADA")) {
          situacionReal = "BLOQUEADA";
          const porMatch = line.match(/POR\s+(.*?)(?:$)/);
          if (porMatch) {
            notasBloqueo = porMatch[1].trim().substring(0, 50);
          }
        }

        if (!estatusMap[habitacion] || situacionReal !== "OCUPA") {
          estatusMap[habitacion] = {
            situacion: situacionReal,
            notasBloqueo: notasBloqueo,
          };
        }
      });

      // Guardar en Firestore con historial
      for (const numHab in estatusMap) {
        try {
          const dataHab = estatusMap[numHab];
          const eventoActualizacion = {
            timestamp:   ahora,
            evento:      "SITUACION_ACTUALIZADA",
            descripcion: `Situación actualizada a '${dataHab.situacion}' según el reporte 'Control Diario de Habitaciones' (PDF).${dataHab.notasBloqueo ? ` Motivo de bloqueo: ${dataHab.notasBloqueo}.` : ""}`,
            origen:      "pdf_control_diario",
          };

          // Colección: habitaciones
          await db
            .collection("habitaciones")
            .doc(numHab)
            .set(
              {
                numero: numHab,
                situacion: dataHab.situacion,
                notasBloqueo: dataHab.notasBloqueo || "",
                ultimaActualizacion: ahora,
                historial:
                  firebase.firestore.FieldValue.arrayUnion(eventoActualizacion),
              },
              { merge: true },
            );

          totalActualizadas++;
        } catch (habError) {
          console.error(`Error procesando habitación ${numHab}:`, habError);
          totalErrores++;
        }
      }
    } catch (error) {
      console.error("Error OCR en archivo de Ama de Llaves:", error);
    }
  }

  alert(
    `🧹 ${totalActualizadas} habitaciones actualizadas. ⚠️ ${totalErrores} errores.`,
  );
  input.value = "";
  actualizarDatosManualmente();
};

// MANEJADOR COMBINADO — Clasifica cada PDF por contenido y lo envía al procesador correcto.
// Soporta subir ambos tipos a la vez (llegadas + in-house estadístico).
// NOTA: NO llama a procesarPDFLlegadas/InHouse directamente con el input original porque
//       esas funciones hacen input.value="" al terminar, vaciando la lista antes del segundo turno.
async function procesarPDFsCombinados(input) {
  if (!input || !input.files || input.files.length === 0) return;

  mostrarOverlayCarga();
  document.getElementById("loading").innerText = "Clasificando documentos...";

  const archivos = Array.from(input.files); // capturar antes de que se vacíe el input
  const llegadasArr = [];
  const inHouseArr  = [];
  let sinReconocer  = 0;

  // ── CLASIFICACIÓN: leer texto y detectar marcas identificadoras ──
  for (const file of archivos) {
    try {
      const texto = await extraerTextoDePDF(file);
      const up    = texto.toUpperCase();

      if (up.includes("N.RES:") || (up.includes("LLEGADAS") && up.includes("NOMB:"))) {
        // PDF de Llegadas: bloques marcados con N.RES: y NOMB:
        llegadasArr.push(file);
      } else if (
        up.includes("ESTADISTICO") ||
        (up.includes("REPORTE") && up.includes("HAB") && up.includes("HUESPED"))
      ) {
        // PDF Reporte Estadístico In-House: detecta encabezado de tabla
        inHouseArr.push(file);
      } else {
        console.warn(`⚠️ PDF sin clasificar, se omite: ${file.name}`);
        sinReconocer++;
      }
    } catch (e) {
      console.error(`Error leyendo PDF "${file.name}":`, e);
      sinReconocer++;
    }
  }

  // ── PROCESAMIENTO: mock-input con array para no depender de input.files ──
  const mockInput = (arr) => ({ files: arr, value: "" }); // .value="" es no-op en objeto plano

  if (llegadasArr.length > 0) {
    console.log(`📋 Procesando ${llegadasArr.length} PDF(s) de Llegadas...`);
    await procesarPDFLlegadas(mockInput(llegadasArr));
  }
  if (inHouseArr.length > 0) {
    console.log(`🏠 Procesando ${inHouseArr.length} PDF(s) In-House Estadístico...`);
    await procesarPDFInHouse(mockInput(inHouseArr));
  }
  if (sinReconocer > 0) {
    console.warn(`⚠️ ${sinReconocer} archivo(s) no reconocidos en este lote.`);
  }

  // Limpiar input real al final
  input.value = "";
}

// ==========================================
// AUTO-CHECKOUT: Cierre automático al vencer fecha de salida
// Se llama desde actualizarDatosManualmente() después de cargar datos.
// ==========================================
async function verificarCheckoutsVencidos() {
  if (!datosGlobales || !datosGlobales.reservas) return;

  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);

  const parsearFecha = (str) => {
    if (!str || !str.includes("/")) return null;
    const [d, m, y] = str.split("/");
    const year = y && y.length === 2 ? "20" + y : y;
    return new Date(`${year}-${String(m).padStart(2,"0")}-${String(d).padStart(2,"0")}`);
  };

  const vencidas = datosGlobales.reservas.filter((r) => {
    const estado = (r.estado || "").toUpperCase();
    if (estado !== "HOSPEDADO") return false;
    const fechaSalida = parsearFecha(r.salida);
    return fechaSalida && fechaSalida < hoy;
  });

  if (vencidas.length === 0) return;

  const ahora = new Date().toISOString();
  const batch = db.batch();

  vencidas.forEach((r) => {
    const ref = db.collection("reservaciones").doc(r.reserva);
    batch.update(ref, {
      estado: "FINALIZADA",
      historial: firebase.firestore.FieldValue.arrayUnion({
        timestamp:   ahora,
        evento:      "CHECKOUT_AUTOMATICO",
        descripcion: `Reservación finalizada automáticamente al vencer la fecha de salida programada (${r.salida}).`,
        origen:      "sistema_automatico",
      }),
    });
    // Actualizar memoria local
    if (window.reservasMap && window.reservasMap[r.reserva]) {
      window.reservasMap[r.reserva].estado = "FINALIZADA";
    }
    const idx = datosGlobales.reservas.findIndex((x) => x.reserva === r.reserva);
    if (idx !== -1) datosGlobales.reservas[idx].estado = "FINALIZADA";
  });

  try {
    await batch.commit();
    if (vencidas.length > 0) {
      console.log(`✅ Auto-checkout: ${vencidas.length} reservación(es) finalizadas automáticamente.`);
    }
  } catch (e) {
    console.error("Error en auto-checkout:", e);
  }
}

// ==========================================
// HELPERS: DISPONIBILIDAD Y SELECTS DE HABITACIÓN
// ==========================================

/**
 * Devuelve habitaciones disponibles (sin conflicto de reserva y no bloqueadas)
 * ordenadas: primero las que coinciden con el tipo solicitado.
 */
function obtenerHabitacionesDisponibles(tipo, fechaEntrada, fechaSalida, folioExcluir) {
  if (!datosGlobales?.habitaciones) return [];

  const fEntrada = parsearFechaSheets(fechaEntrada);
  const fSalida  = parsearFechaSheets(fechaSalida);

  // Habitaciones ocupadas durante el período solicitado
  const ocupadas = new Set();
  if (datosGlobales.reservas && fEntrada && fSalida) {
    datosGlobales.reservas.forEach((r) => {
      if (r.reserva === folioExcluir) return;
      if (!r.habitacion || r.habitacion === "-" || r.habitacion === "") return;
      const estado = (r.estado || "").toUpperCase();
      if (estado === "CANCELADA" || estado === "FINALIZADA") return;
      const rEnt = parsearFechaSheets(r.entrada);
      const rSal = parsearFechaSheets(r.salida);
      if (!rEnt || !rSal) return;
      if (rEnt < fSalida && rSal > fEntrada) ocupadas.add(String(r.habitacion));
    });
  }

  const tipoUpper = (tipo || "").toUpperCase().trim();

  return datosGlobales.habitaciones
    .filter((h) => {
      const sit = (h.situacion || "").toUpperCase();
      if (sit.includes("BLOQ")) return false;                    // excluir bloqueadas
      if (ocupadas.has(String(h.numero))) return false;           // excluir ocupadas por fechas
      // Si se especificó tipo, mostrar SOLO habitaciones de ese tipo
      if (tipoUpper && !(h.tipo || "").toUpperCase().includes(tipoUpper)) return false;
      return true;
    })
    .sort((a, b) => parseInt(a.numero) - parseInt(b.numero));   // ordenar numérico
}

/**
 * Puebla un <select> con las habitaciones disponibles.
 * Las que coinciden con el tipo se muestran en negrita (option.tipo-match).
 * Si valorActual no está entre las disponibles se agrega igualmente como "actual".
 */
function poblarSelectHabitacion(selectId, tipo, fechaEntrada, fechaSalida, folioExcluir, valorActual) {
  const sel = document.getElementById(selectId);
  if (!sel) return;

  const disponibles = obtenerHabitacionesDisponibles(tipo, fechaEntrada, fechaSalida, folioExcluir);
  sel.innerHTML = "";

  // Si la habitación actual no está entre disponibles, mostrarla igual (puede ser del tipo correcto pero ya asignada)
  const actualStr = String(valorActual || "").trim();
  if (actualStr && actualStr !== "-") {
    const opt = document.createElement("option");
    opt.value = actualStr;
    opt.textContent = `${actualStr} (actual)`;
    opt.selected = true;
    sel.appendChild(opt);
  }

  if (disponibles.length === 0 && !actualStr) {
    const opt = document.createElement("option");
    opt.value = "";
    opt.textContent = tipo ? `— Sin ${tipo} disponibles —` : "— Sin habitaciones disponibles —";
    sel.appendChild(opt);
    return;
  }

  if (!actualStr) {
    const opt = document.createElement("option");
    opt.value = "";
    opt.textContent = "— Sin asignar —";
    sel.appendChild(opt);
  }

  disponibles.forEach((h) => {
    if (String(h.numero) === actualStr) return; // ya fue agregada arriba
    const opt = document.createElement("option");
    opt.value = String(h.numero);
    opt.textContent = `${h.numero}  (${h.situacion || "—"})`;
    sel.appendChild(opt);
  });
}


// ==========================================
// MÓDULO: ASIGNACIÓN MASIVA DEL DÍA
// ==========================================


// ── Custom picker helpers ──
function _maChipClass(sit) {
  const s = (sit || "").toUpperCase();
  if (s.includes("LIMPIA") || s === "VL") return "chip-limpia";
  if (s.includes("SUCIA")  || s === "VS") return "chip-sucia";
  if (s.includes("OCUPA"))               return "chip-ocupa";
  return "chip-default";
}
function _maChipLabel(sit) {
  const s = (sit || "").toUpperCase();
  if (s.includes("LIMPIA") || s === "VL") return "Limpia";
  if (s.includes("SUCIA")  || s === "VS") return "Sucia";
  if (s.includes("OCUPA"))               return "Ocupada";
  return sit || "Disp.";
}

window._maPToggle = function (folio, e) {
  e.stopPropagation();
  const pill = document.getElementById("picker_" + folio)?.querySelector(".ma-pill");
  const drop = document.getElementById("pdrop_" + folio);
  if (!pill || !drop) return;
  // Cerrar todos los demás
  document.querySelectorAll(".ma-pdropdown").forEach((d) => {
    if (d.id !== "pdrop_" + folio) d.style.display = "none";
  });
  if (drop.style.display === "block") { drop.style.display = "none"; return; }
  // Posicionar anclado al viewport
  const r = pill.getBoundingClientRect();
  drop.style.top    = (r.bottom + window.scrollY + 6) + "px";
  drop.style.left   = r.left + "px";
  drop.style.minWidth = r.width + "px";
  drop.style.display = "block";
};

// Registro de habitaciones tomadas en el modal masivo { folio: numero }
const _maTomadas = {};

window._maPSelect = function (folio, value, situacion) {
  const picker = document.getElementById("picker_" + folio);
  if (!picker) return;

  // Liberar anterior y registrar nueva
  const prevValue = picker.dataset.value;
  if (prevValue) delete _maTomadas[folio];
  if (value) _maTomadas[folio] = value;

  picker.dataset.value = value;
  const pill = picker.querySelector(".ma-pill");
  if (value) {
    const cls = _maChipClass(situacion);
    const lbl = _maChipLabel(situacion);
    pill.innerHTML = `<span class="ma-pill-num">${value}</span><span class="ma-chip ${cls}">${lbl}</span><span class="material-symbols-outlined ma-pill-arrow">expand_more</span>`;
  } else {
    pill.innerHTML = `<span class="ma-pill-empty">Sin asignar</span><span class="material-symbols-outlined ma-pill-arrow">expand_more</span>`;
  }
  document.getElementById("pdrop_" + folio).style.display = "none";
  // Marcar opcion seleccionada en el propio dropdown
  document.querySelectorAll(`#pdrop_${folio} .ma-poption`).forEach((o) => {
    o.classList.toggle("selected", o.dataset.value === value);
  });

  // Exclusion mutua: deshabilitar opciones tomadas en OTROS dropdowns masivos
  const tomadas = new Set(Object.entries(_maTomadas).filter(([f]) => f !== folio).map(([, n]) => n));
  document.querySelectorAll(".ma-pdropdown:not(#pdrop_asignar)").forEach((drop) => {
    if (drop.id === "pdrop_" + folio) return;
    drop.querySelectorAll(".ma-poption[data-value]").forEach((opt) => {
      const v = opt.dataset.value;
      if (!v) return;
      const taken = tomadas.has(v);
      opt.classList.toggle("ma-option-taken", taken);
      opt.style.pointerEvents = taken ? "none" : "";
    });
  });
};

// Cerrar pickers al hacer click fuera
document.addEventListener("click", () => {
  document.querySelectorAll(".ma-pdropdown").forEach((d) => (d.style.display = "none"));
});

window.abrirModalAsignacionMasiva = function () {
  if (!datosGlobales?.reservas) return;

  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  const hoyLabel = `${String(hoy.getDate()).padStart(2, "0")}/${String(hoy.getMonth() + 1).padStart(2, "0")}/${hoy.getFullYear()}`;

  const llegadas = datosGlobales.reservas.filter((r) => {
    const estado = (r.estado || "PENDIENTE").toUpperCase();
    if (estado === "CANCELADA" || estado === "FINALIZADA" || estado === "HOSPEDADO") return false;
    const fEnt = parsearFechaSheets(r.entrada);
    if (!fEnt) return false;
    fEnt.setHours(0, 0, 0, 0);
    return fEnt.getTime() === hoy.getTime();
  });

  if (llegadas.length === 0) {
    alert("No hay reservaciones PENDIENTES con llegada programada para hoy.");
    return;
  }

  const tomadas = new Set();
  llegadas.forEach((r) => {
    if (r.habitacion && r.habitacion !== "-" && r.habitacion !== "") tomadas.add(String(r.habitacion));
  });

  const asignaciones = llegadas.map((r) => {
    let sugerida = (r.habitacion && r.habitacion !== "-") ? r.habitacion : "";
    if (!sugerida) {
      const disp = obtenerHabitacionesDisponibles(r.tipo, r.entrada, r.salida, r.reserva);
      const libre = disp.find((h) => !tomadas.has(String(h.numero)));
      if (libre) { sugerida = String(libre.numero); tomadas.add(sugerida); }
    }
    return { ...r, sugeridaAuto: sugerida };
  });

  document.getElementById("maBienvenida").textContent =
    `${llegadas.length} reservación${llegadas.length !== 1 ? "es" : ""} con llegada hoy (${hoyLabel})`;

  // Limpiar portales anteriores
  document.querySelectorAll(".ma-pdropdown").forEach((d) => d.remove());

  let tbodyHtml = "";
  const portales = [];  // Se montarán en body después

  asignaciones.forEach((res) => {
    const disp    = obtenerHabitacionesDisponibles(res.tipo, res.entrada, res.salida, res.reserva);
    const autoStr = String(res.sugeridaAuto || "");

    // Pill inicial
    let pillContent;
    if (autoStr) {
      const habInfo = disp.find((h) => String(h.numero) === autoStr);
      const sit     = habInfo?.situacion || "";
      pillContent = `<span class="ma-pill-num">${autoStr}</span><span class="ma-chip ${_maChipClass(sit)}">${_maChipLabel(sit)}</span>`;
    } else {
      pillContent = `<span class="ma-pill-empty">Sin asignar</span>`;
    }

    // Notas truncadas con tooltip
    const notasHtml = res.notas
      ? `<span title="${res.notas.replace(/"/g, "'")}" class="ma-nota-wrap">
           <span class="material-symbols-outlined" style="font-size:14px;vertical-align:-3px;color:var(--primary);flex-shrink:0;">note</span>
           <span class="ma-nota-text">${res.notas}</span>
         </span>`
      : `<span style="color:var(--border-color);">—</span>`;

    tbodyHtml += `
      <tr class="ma-row">
        <td class="ma-cell-folio">${res.reserva}</td>
        <td class="ma-cell-nombre">${res.huesped || "—"}</td>
        <td class="ma-cell-tipo"><span class="ma-tipo-badge">${res.tipo || "S/A"}</span></td>
        <td class="ma-cell-fechas">${res.entrada || "—"}<br><span style="color:var(--text-muted);font-size:10px;">${res.salida || "—"}</span></td>
        <td class="ma-cell-notas">${notasHtml}</td>
        <td class="ma-cell-select">
          <div class="ma-picker" id="picker_${res.reserva}" data-folio="${res.reserva}" data-value="${autoStr}">
            <div class="ma-pill" onclick="window._maPToggle('${res.reserva}', event)">
              ${pillContent}
              <span class="material-symbols-outlined ma-pill-arrow">expand_more</span>
            </div>
          </div>
        </td>
      </tr>`;

    portales.push({ folio: res.reserva, disp, autoStr, tipo: res.tipo });
  });

  document.getElementById("maListaReservas").innerHTML = `
    <table class="ma-table">
      <thead><tr>
        <th>Reservación</th><th>Huésped</th><th>Tipo</th>
        <th>Entrada / Salida</th><th>Notas</th><th>Habitación</th>
      </tr></thead>
      <tbody>${tbodyHtml}</tbody>
    </table>`;

  // Montar portales de dropdown en body
  portales.forEach(({ folio, disp, autoStr, tipo }) => {
    const drop = document.createElement("div");
    drop.className = "ma-pdropdown";
    drop.id = "pdrop_" + folio;

    let html = `<div class="ma-poption ${!autoStr ? "selected" : ""}" data-value="" onclick="window._maPSelect('${folio}','','')">
      <span class="ma-pill-empty" style="font-size:13px;">Sin asignar</span>
    </div>`;

    if (disp.length === 0) {
      html += `<div class="ma-poption" style="color:var(--text-muted);font-style:italic;font-size:12px;pointer-events:none;padding:8px 14px;">Sin ${tipo || "habitaciones"} disponibles</div>`;
    } else {
      disp.forEach((h) => {
        const cls = _maChipClass(h.situacion);
        const lbl = _maChipLabel(h.situacion);
        const sel = String(h.numero) === autoStr;
        html += `<div class="ma-poption ${sel ? "selected" : ""}" data-value="${h.numero}" onclick="window._maPSelect('${folio}','${h.numero}','${h.situacion || ""}')">
          <span class="ma-pill-num">${h.numero}</span>
          <span class="ma-chip ${cls}">${lbl}</span>
        </div>`;
      });
    }
    drop.innerHTML = html;
    document.body.appendChild(drop);
  });

  document.getElementById("modalAsignacionMasivaWrapper").style.display = "flex";
};

window.cerrarModalAsignacionMasiva = function () {
  document.querySelectorAll(".ma-pdropdown").forEach((d) => d.remove());
  document.getElementById("modalAsignacionMasivaWrapper").style.display = "none";
};

window.abrirConfirmacionAsignacionMasiva = function () {
  let count = 0;
  document.querySelectorAll(".ma-picker[data-folio]").forEach((p) => { if (p.dataset.value) count++; });
  document.getElementById("maConfirmCount").textContent = count;
  document.getElementById("modalConfirmMasivaWrapper").style.display = "flex";
};

window.cerrarConfirmMasiva = function () {
  document.getElementById("modalConfirmMasivaWrapper").style.display = "none";
};

window.ejecutarAsignacionMasiva = async function () {
  const pickers = document.querySelectorAll(".ma-picker[data-folio]");
  const ahora   = new Date().toISOString();
  const batchFire = db.batch();
  let count = 0;

  pickers.forEach((p) => {
    const folio = p.dataset.folio;
    const hab   = p.dataset.value;
    if (!folio || !hab) return;
    batchFire.update(db.collection("reservaciones").doc(folio), {
      habitacion: hab,
      historial: firebase.firestore.FieldValue.arrayUnion({
        timestamp:   ahora,
        evento:      "HABITACION_ASIGNADA",
        descripcion: `Habitación ${hab} asignada mediante asignación masiva del día en el sistema Callimar.`,
        origen:      "callimar_manual",
      }),
    });
    if (window.reservasMap?.[folio]) window.reservasMap[folio].habitacion = hab;
    const idx = datosGlobales.reservas.findIndex((x) => x.reserva === folio);
    if (idx !== -1) datosGlobales.reservas[idx].habitacion = hab;
    count++;
  });

  try {
    await batchFire.commit();
    window.cerrarConfirmMasiva();
    window.cerrarModalAsignacionMasiva();
    actualizarDatosManualmente();
    alert(`✅ ${count} habitación(es) asignadas correctamente.`);
  } catch (e) {
    console.error("Error en asignación masiva:", e);
    alert("Error al asignar habitaciones: " + e.message);
  }
};

// Exposición global
window.toggleSidebar = toggleSidebar;
window.toggleTheme = toggleTheme;
window.actualizarDatosManualmente = actualizarDatosManualmente;
window.moverFechas = moverFechas;
window.irAHoy = irAHoy;
window.cambiarVista = cambiarVista;
window.cambiarVistaSecundaria = cambiarVistaSecundaria;
window.procesarPDFLlegadas = procesarPDFLlegadas;
window.procesarPDFInHouse = procesarPDFInHouse;
window.procesarPDFAma = procesarPDFAma;
window.procesarPDFsCombinados = procesarPDFsCombinados;
window.filtrarReservas = filtrarReservas;
window.cambiarMesMiniCalendario = cambiarMesMiniCalendario;
window.seleccionarDia = seleccionarDia;

// ==========================================
// ==========================================
// FUNCIONES DE INVENTARIO DE HABITACIÓN
// ==========================================
window.cargarInventarioHabitacion = async function (hab, prefijo) {
  const campos = [
    "ToallasBlancasBase",
    "ToallasBlancasExtra",
    "ToallasMano",
    "Tapete",
    "TV",
    "TelHab",
    "PuertaCristal",
    "Secadora",
    "Aire",
    "Espejos",
    "CobijasBase",
    "CobijasExtra",
    "Tocador",
    "Buroes",
    "Cestos",
    "Vasos",
    "LlaveBase",
    "LlaveExtra",
    "CajaFuerte",
    "Almohadas",
    "Sabanas",
    "Colchonetas",
    "PlanchaBase",
    "PlanchaExtra",
  ];

  if (!hab || hab.trim() === "" || hab.trim() === "-") {
    campos.forEach((c) => {
      const el = document.getElementById(prefijo + c);
      if (el) el.value = "";
    });
    return;
  }

  try {
    const doc = await db.collection("habitaciones").doc(hab.trim()).get();
    if (doc.exists && doc.data().inventario) {
      const inv = doc.data().inventario;
      document.getElementById(prefijo + "ToallasBlancasBase").value =
        inv.toallasBlancas?.base || 0;
      document.getElementById(prefijo + "ToallasBlancasExtra").value =
        inv.toallasBlancas?.extra || 0;
      document.getElementById(prefijo + "ToallasMano").value =
        inv.toallasMano || 0;
      document.getElementById(prefijo + "Tapete").value = inv.tapete || 0;
      document.getElementById(prefijo + "TV").value = inv.television || 0;
      document.getElementById(prefijo + "TelHab").value = inv.telefono || 0;
      document.getElementById(prefijo + "PuertaCristal").value =
        inv.puertaCristal || 0;
      document.getElementById(prefijo + "Secadora").value = inv.secadora || 0;
      document.getElementById(prefijo + "Aire").value =
        inv.aireAcondicionado || 0;
      document.getElementById(prefijo + "Espejos").value = inv.espejos || 0;
      document.getElementById(prefijo + "CobijasBase").value =
        inv.cobijas?.base || 0;
      document.getElementById(prefijo + "CobijasExtra").value =
        inv.cobijas?.extra || 0;
      document.getElementById(prefijo + "Tocador").value = inv.tocador || 0;
      document.getElementById(prefijo + "Buroes").value = inv.buroes || 0;
      document.getElementById(prefijo + "Cestos").value = inv.cestosBasura || 0;
      document.getElementById(prefijo + "Vasos").value = inv.vasosCristal || 0;
      document.getElementById(prefijo + "LlaveBase").value =
        inv.llaveHabitacion?.base || 0;
      document.getElementById(prefijo + "LlaveExtra").value =
        inv.llaveHabitacion?.extra || 0;
      document.getElementById(prefijo + "CajaFuerte").value =
        inv.llaveCajaFuerte || 0;
      document.getElementById(prefijo + "Almohadas").value = inv.almohada || 0;
      document.getElementById(prefijo + "Sabanas").value = inv.sabanas || 0;
      document.getElementById(prefijo + "Colchonetas").value =
        inv.colchonetas || 0;
      document.getElementById(prefijo + "PlanchaBase").value =
        inv.plancha?.base || 0;
      document.getElementById(prefijo + "PlanchaExtra").value =
        inv.plancha?.extra || 0;
    } else {
      campos.forEach((c) => {
        const el = document.getElementById(prefijo + c);
        if (el) el.value = 0;
      });
    }
  } catch (e) {
    console.error("Error cargando inventario", e);
  }
};

window.guardarInventarioHabitacion = async function (hab, prefijo) {
  if (!hab || hab.trim() === "" || hab.trim() === "-") return;
  const inv = {
    toallasBlancas: {
      base:
        parseInt(
          document.getElementById(prefijo + "ToallasBlancasBase").value,
        ) || 0,
      extra:
        parseInt(
          document.getElementById(prefijo + "ToallasBlancasExtra").value,
        ) || 0,
    },
    toallasMano:
      parseInt(document.getElementById(prefijo + "ToallasMano").value) || 0,
    tapete: parseInt(document.getElementById(prefijo + "Tapete").value) || 0,
    television: parseInt(document.getElementById(prefijo + "TV").value) || 0,
    telefono: parseInt(document.getElementById(prefijo + "TelHab").value) || 0,
    puertaCristal:
      parseInt(document.getElementById(prefijo + "PuertaCristal").value) || 0,
    secadora:
      parseInt(document.getElementById(prefijo + "Secadora").value) || 0,
    aireAcondicionado:
      parseInt(document.getElementById(prefijo + "Aire").value) || 0,
    espejos: parseInt(document.getElementById(prefijo + "Espejos").value) || 0,
    cobijas: {
      base:
        parseInt(document.getElementById(prefijo + "CobijasBase").value) || 0,
      extra:
        parseInt(document.getElementById(prefijo + "CobijasExtra").value) || 0,
    },
    tocador: parseInt(document.getElementById(prefijo + "Tocador").value) || 0,
    buroes: parseInt(document.getElementById(prefijo + "Buroes").value) || 0,
    cestosBasura:
      parseInt(document.getElementById(prefijo + "Cestos").value) || 0,
    vasosCristal:
      parseInt(document.getElementById(prefijo + "Vasos").value) || 0,
    llaveHabitacion: {
      base: parseInt(document.getElementById(prefijo + "LlaveBase").value) || 0,
      extra:
        parseInt(document.getElementById(prefijo + "LlaveExtra").value) || 0,
    },
    llaveCajaFuerte:
      parseInt(document.getElementById(prefijo + "CajaFuerte").value) || 0,
    almohada:
      parseInt(document.getElementById(prefijo + "Almohadas").value) || 0,
    sabanas: parseInt(document.getElementById(prefijo + "Sabanas").value) || 0,
    colchonetas:
      parseInt(document.getElementById(prefijo + "Colchonetas").value) || 0,
    plancha: {
      base:
        parseInt(document.getElementById(prefijo + "PlanchaBase").value) || 0,
      extra:
        parseInt(document.getElementById(prefijo + "PlanchaExtra").value) || 0,
    },
  };
  try {
    await db
      .collection("habitaciones")
      .doc(hab.trim())
      .set({ inventario: inv }, { merge: true });
  } catch (e) {
    console.error("Error guardando inventario", e);
  }
};

// MÓDULO DE EDICIÓN DE RESERVAS MD3
// ==========================================

// Conversión segura de DD/MM/YY a YYYY-MM-DD para <input type="date">
function formatoFechaParaInput(str) {
  if (!str || typeof str !== "string" || !str.includes("/")) return "";
  const p = str.split("/");
  if (p.length !== 3) return "";
  const d = p[0].padStart(2, "0");
  const m = p[1].padStart(2, "0");
  const y = p[2].length === 2 ? "20" + p[2] : p[2];
  return `${y}-${m}-${d}`;
}

// Conversión de vuelta de YYYY-MM-DD a DD/MM/YYYY
function formatoInputParaDDMMYYYY(str) {
  if (!str) return "";
  const p = str.split("-");
  if (p.length !== 3) return "";
  return `${p[2]}/${p[1]}/${p[0]}`;
}

window.abrirModalEditar = function (folio) {
  const res = window.reservasMap[folio];
  if (!res) return;

  if (document.getElementById("mdlReserva"))
    document.getElementById("mdlReserva").value = folio;
  document.getElementById("mdlHuesped").value = res.huesped || "";
  document.getElementById("mdlAd").value = res.ad || 1;
  document.getElementById("mdlJr").value = res.jr || 0;
  document.getElementById("mdlMn").value = res.mn || 0;
  document.getElementById("mdlIn").value = res.in || 0;
  document.getElementById("mdlTel").value = res.tel || "";
  document.getElementById("mdlLlegada").value = formatoFechaParaInput(
    res.entrada,
  );
  document.getElementById("mdlSalida").value = formatoFechaParaInput(
    res.salida,
  );
  poblarSelectHabitacion("mdlHab", res.tipo || res.tipoReserva, res.entrada, res.salida, folio, res.habitacion);
  document.getElementById("mdlTipo").value = res.tipo || res.tipoReserva || "";
  document.getElementById("mdlTarifa").value = res.tarifa || "";
  document.getElementById("mdlAgencia").value = res.agencia || res.empresa || res.compa || "";
  document.getElementById("mdlCuentaMaestra").value = res.cuentaMaestra || "";
  document.getElementById("mdlNotas").value = res.notas || "";

  // Nuevos campos: Info Personal
  document.getElementById("mdlEmail").value = res.email || "";
  document.getElementById("mdlCalle").value = res.calle || "";
  document.getElementById("mdlCP").value = res.cp || "";
  document.getElementById("mdlMunicipio").value = res.municipio || "";
  document.getElementById("mdlEstado").value = res.estadoLoc || "";
  document.getElementById("mdlPais").value = res.pais || "";

  // Nuevos campos: Info Vehicular
  document.getElementById("mdlAutoMarca").value = res.autoMarca || "";
  document.getElementById("mdlAutoColor").value = res.autoColor || "";
  document.getElementById("mdlAutoPlacas").value = res.autoPlacas || "";

  // Nuevos campos: Cortesías y Desayuno
  document.getElementById("mdlCortesias").value = res.cortesias || "";
  const cbxDesayuno = document.getElementById("mdlDesayuno");
  if (cbxDesayuno) cbxDesayuno.checked = !!res.desayuno;

  // Cargar inventario vinculado a la habitación
  window.cargarInventarioHabitacion(res.habitacion, "mdlInv");

  // Calcular valores automáticos al abrir
  recalcularValoresAutomaticos("mdl");

  const btnImprimir = document.getElementById("btnImprimirMdl");
  const btnCheckin = document.getElementById("btnCheckinMdl");
  const statusUC = res.estado ? String(res.estado).toUpperCase() : "PENDIENTE";
  const tieneHab =
    res.habitacion &&
    res.habitacion.trim() !== "" &&
    res.habitacion.trim() !== "-";

  if (btnImprimir) {
    if (statusUC.includes("HOSPEDADO") || statusUC.includes("IN-HOUSE")) {
      btnImprimir.style.display = "inline-flex";
      btnImprimir.onclick = () => generarContratoGenerico(res);
    } else {
      btnImprimir.style.display = "none";
    }
  }

  if (btnCheckin) {
    if (
      tieneHab &&
      !(statusUC.includes("HOSPEDADO") || statusUC.includes("IN-HOUSE"))
    ) {
      btnCheckin.style.display = "inline-flex";
      btnCheckin.onclick = () => {
        cerrarModalEditar();
        abrirModalCheckin(res.reserva);
      };
    } else {
      btnCheckin.style.display = "none";
    }
  }

  document.getElementById("modalEdicionWrapper").style.display = "flex";
  // Resetear tabs al primero
  const edModal = document.getElementById("modalEdicionWrapper");
  edModal
    .querySelectorAll(".md3-tab")
    .forEach((t, i) => t.classList.toggle("active", i === 0));
  edModal
    .querySelectorAll(".md3-tab-panel")
    .forEach((p, i) => p.classList.toggle("active", i === 0));
};

window.cerrarModalEditar = function () {
  document.getElementById("modalEdicionWrapper").style.display = "none";
};

window.guardarEdicionReserva = async function () {
  // En el HTML el folio se muestra en el input mdlReserva (readonly)
  const folio = document.getElementById("mdlReserva").value;
  if (!folio) return;

  const btnGuardar = document.getElementById("btnGuardarMdl");
  if (btnGuardar) {
    btnGuardar.innerText = "Guardando...";
    btnGuardar.disabled = true;
  }

  try {
    const updates = {
      huesped: document.getElementById("mdlHuesped").value.toUpperCase(),
      ad: parseInt(document.getElementById("mdlAd").value) || 1,
      jr: parseInt(document.getElementById("mdlJr").value) || 0,
      mn: parseInt(document.getElementById("mdlMn").value) || 0,
      in: parseInt(document.getElementById("mdlIn").value) || 0,
      tel: document.getElementById("mdlTel").value,
      entrada: formatoInputParaDDMMYYYY(
        document.getElementById("mdlLlegada").value,
      ),
      salida: formatoInputParaDDMMYYYY(
        document.getElementById("mdlSalida").value,
      ),
      desayuno: document.getElementById("mdlDesayuno")
        ? document.getElementById("mdlDesayuno").checked
        : false,
      habitacion: document.getElementById("mdlHab").value.toUpperCase(),
      tipo: document.getElementById("mdlTipo").value.toUpperCase(),
      tarifa: document.getElementById("mdlTarifa").value,
      agencia: document.getElementById("mdlAgencia").value.toUpperCase(),
      cuentaMaestra: document
        .getElementById("mdlCuentaMaestra")
        .value.toUpperCase(),
      notas: document.getElementById("mdlNotas").value,

      email: document.getElementById("mdlEmail").value.trim(),
      calle: document.getElementById("mdlCalle").value.trim(),
      cp: document.getElementById("mdlCP").value.trim(),
      municipio: document
        .getElementById("mdlMunicipio")
        .value.trim()
        .toUpperCase(),
      estadoLoc: document
        .getElementById("mdlEstado")
        .value.trim()
        .toUpperCase(),
      pais: document.getElementById("mdlPais").value.trim().toUpperCase(),
      autoMarca: document
        .getElementById("mdlAutoMarca")
        .value.trim()
        .toUpperCase(),
      autoColor: document
        .getElementById("mdlAutoColor")
        .value.trim()
        .toUpperCase(),
      autoPlacas: document
        .getElementById("mdlAutoPlacas")
        .value.trim()
        .toUpperCase(),
      cortesias: document.getElementById("mdlCortesias").value.trim(),

      // Campos automáticos
      tarifaTotal: document.getElementById("mdlTarifaTotal").value,
      toallasAlberca:
        parseInt(document.getElementById("mdlToallasAlberca").value) || 0,
    };

    // Guardar inventario si hay habitación
    if (updates.habitacion && updates.habitacion !== "-") {
      await window.guardarInventarioHabitacion(updates.habitacion, "mdlInv");
    }

    const oldRes = window.reservasMap[folio] || {};
    let cambios = [];

    if (updates.huesped !== (oldRes.huesped || ""))
      cambios.push(
        `Huésped: '${oldRes.huesped || ""}' -> '${updates.huesped}'`,
      );
    if (updates.ad !== (oldRes.ad || 0))
      cambios.push(`AD: ${oldRes.ad || 0} -> ${updates.ad}`);
    if (updates.jr !== (oldRes.jr || 0))
      cambios.push(`JR: ${oldRes.jr || 0} -> ${updates.jr}`);
    if (updates.mn !== (oldRes.mn || 0))
      cambios.push(`MN: ${oldRes.mn || 0} -> ${updates.mn}`);
    if (updates.in !== (oldRes.in || 0))
      cambios.push(`IN: ${oldRes.in || 0} -> ${updates.in}`);
    if (updates.tel !== (oldRes.tel || ""))
      cambios.push(`Tel: '${oldRes.tel || ""}' -> '${updates.tel}'`);
    if (updates.entrada !== (oldRes.entrada || ""))
      cambios.push(
        `Llegada: '${oldRes.entrada || ""}' -> '${updates.entrada}'`,
      );
    if (updates.salida !== (oldRes.salida || ""))
      cambios.push(`Salida: '${oldRes.salida || ""}' -> '${updates.salida}'`);
    if (updates.habitacion !== (oldRes.habitacion || ""))
      cambios.push(
        `Hab: '${oldRes.habitacion || ""}' -> '${updates.habitacion}'`,
      );
    if (updates.tipo !== (oldRes.tipo || ""))
      cambios.push(`Tipo: '${oldRes.tipo || ""}' -> '${updates.tipo}'`);
    if (updates.tarifa !== (oldRes.tarifa || ""))
      cambios.push(`Tarifa: '${oldRes.tarifa || ""}' -> '${updates.tarifa}'`);
    if (
      updates.agencia !==
      (oldRes.agencia || oldRes.empresa || oldRes.compa || "")
    )
      cambios.push(
        `Agencia: '${oldRes.agencia || oldRes.empresa || oldRes.compa || ""}' -> '${updates.agencia}'`,
      );
    if (updates.notas !== (oldRes.notas || ""))
      cambios.push(`Notas: '${oldRes.notas || ""}' -> '${updates.notas}'`);

    const msgHistorial =
      cambios.length > 0
        ? cambios.join(" | ")
        : "Se abrió y guardó formulario sin hacer cambios";

    updates.historial = firebase.firestore.FieldValue.arrayUnion({
      timestamp:   new Date().toISOString(),
      evento:      "RESERVA_MODIFICADA",
      descripcion: msgHistorial,
      origen:      "callimar_manual",
    });

    await db.collection("reservaciones").doc(folio).update(updates);

    // Actualización de memoria inmediata
    if (window.reservasMap && window.reservasMap[folio]) {
      Object.assign(window.reservasMap[folio], updates);
      if (datosGlobales && datosGlobales.reservas) {
        const idx = datosGlobales.reservas.findIndex(
          (r) => r.reserva === folio,
        );
        if (idx !== -1) Object.assign(datosGlobales.reservas[idx], updates);
      }
    }

    window.cerrarModalEditar();
  } catch (error) {
    console.error(error);
    alert("Error al actualizar la reservación: " + error.message);
  } finally {
    btnGuardar.innerText = "Guardar Todo";
    btnGuardar.disabled = false;
    // Trigger visual reload directly without needing a manual refresh button click
    if (vistaActiva === "reservas") {
      renderizarTablaReservas();
      filtrarReservas(); // Preserve active search
    } else {
      actualizarDatosManualmente();
    }
  }
};

// ==========================================
// MODALES ASIGNAR Y CHECK-IN
// ==========================================

window.abrirModalAsignar = function (folio) {
  const res = window.reservasMap[folio];
  if (!res) return;
  document.getElementById("mdlAsignarFolio").innerText = folio;
  document.getElementById("mdlAsignarHuesped").innerText = res.huesped || "N/A";
  document.getElementById("mdlAsignarTipo").innerText = res.tipo || res.tipoReserva || "N/A";

  // Limpiar portal anterior
  const oldDrop = document.getElementById("pdrop_asignar");
  if (oldDrop) oldDrop.remove();

  const picker = document.getElementById("picker_asignar");
  const tipo   = res.tipo || res.tipoReserva;
  const disp   = obtenerHabitacionesDisponibles(tipo, res.entrada, res.salida, folio);
  const actual = res.habitacion && res.habitacion !== "-" ? String(res.habitacion) : "";

  // Pill inicial
  const pill = picker.querySelector(".ma-pill");
  picker.dataset.value = actual;
  if (actual) {
    const habInfo = disp.find((h) => String(h.numero) === actual);
    const sit = habInfo?.situacion || "";
    pill.innerHTML = `<span class="ma-pill-num">${actual}</span><span class="ma-chip ${_maChipClass(sit)}">${_maChipLabel(sit)}</span><span class="material-symbols-outlined ma-pill-arrow">expand_more</span>`;
  } else {
    pill.innerHTML = `<span class="ma-pill-empty">Sin asignar</span><span class="material-symbols-outlined ma-pill-arrow">expand_more</span>`;
  }

  // Portal dropdown en body
  const drop = document.createElement("div");
  drop.className = "ma-pdropdown";
  drop.id = "pdrop_asignar";
  let html = `<div class="ma-poption ${!actual ? "selected" : ""}" data-value="" onclick="window._maPSelect('asignar','','')"><span class="ma-pill-empty" style="font-size:13px;">Sin asignar</span></div>`;
  if (disp.length === 0) {
    html += `<div class="ma-poption" style="color:var(--text-muted);font-style:italic;font-size:12px;pointer-events:none;padding:8px 14px;">Sin ${tipo || "habitaciones"} disponibles</div>`;
  } else {
    disp.forEach((h) => {
      const cls = _maChipClass(h.situacion);
      const lbl = _maChipLabel(h.situacion);
      html += `<div class="ma-poption ${String(h.numero) === actual ? "selected" : ""}" data-value="${h.numero}" onclick="window._maPSelect('asignar','${h.numero}','${h.situacion || ""}')"><span class="ma-pill-num">${h.numero}</span><span class="ma-chip ${cls}">${lbl}</span></div>`;
    });
  }
  drop.innerHTML = html;
  document.body.appendChild(drop);

  document.getElementById("modalAsignarWrapper").style.display = "flex";
};

window.cerrarModalAsignar = function () {
  const drop = document.getElementById("pdrop_asignar");
  if (drop) drop.remove();
  document.getElementById("modalAsignarWrapper").style.display = "none";
};

window.guardarAsignacion = async function () {
  const folio = document.getElementById("mdlAsignarFolio").innerText;
  const hab   = (document.getElementById("picker_asignar")?.dataset.value || "").trim();
  if (!folio || !hab) return;

  const btn = document.getElementById("btnGuardarAsignar");
  btn.disabled = true;
  btn.innerText = "Asignando...";

  try {
    await db
      .collection("reservaciones")
      .doc(folio)
      .update({
        habitacion: hab,
        historial: firebase.firestore.FieldValue.arrayUnion({
          timestamp:   new Date().toISOString(),
          evento:      "HABITACION_ASIGNADA",
          descripcion: `Habitación ${hab} asignada manualmente desde el sistema Callimar.`,
          origen:      "callimar_manual",
        }),
      });

    // Actualización de memoria inmediata
    if (window.reservasMap && window.reservasMap[folio]) {
      window.reservasMap[folio].habitacion = hab;
      if (datosGlobales && datosGlobales.reservas) {
        const idx = datosGlobales.reservas.findIndex(
          (r) => r.reserva === folio,
        );
        if (idx !== -1) datosGlobales.reservas[idx].habitacion = hab;
      }
    }

    window.cerrarModalAsignar();
    if (vistaActiva === "reservas") {
      renderizarTablaReservas();
      filtrarReservas(); // Preserve active search
    } else {
      actualizarDatosManualmente();
    }
  } catch (error) {
    console.error(error);
    alert("Error asignando habitación: " + error.message);
  } finally {
    btn.disabled = false;
    btn.innerText = "Guardar y Asignar";
  }
};

window.abrirModalCheckin = function (folio) {
  const res = window.reservasMap[folio];
  if (!res) return;
  document.getElementById("mdlCheckinFolio").innerText = folio;
  document.getElementById("mdlCheckinHuesped").innerText = res.huesped || "N/A";
  document.getElementById("mdlCheckinHab").innerText =
    res.habitacion || "SIN ASIGNAR";
  document.getElementById("mdlCheckinSalida").innerText = res.salida || "N/A";
  document.getElementById("modalCheckinWrapper").style.display = "flex";
};

window.cerrarModalCheckin = function () {
  document.getElementById("modalCheckinWrapper").style.display = "none";
};

function generarContratoGenerico(res) {
  const printWindow = window.open("", "_blank");
  if (!printWindow) {
    alert(
      "Por favor habilita las ventanas emergentes (pop-ups) para generar la tarjeta de registro.",
    );
    return;
  }

  const primaryColor = "#3C2E59";

  // CÁLCULOS LOCALES SI NO VIENEN EN EL OBJETO
  const totalNoInf =
    (parseInt(res.ad) || 0) + (parseInt(res.jr) || 0) + (parseInt(res.mn) || 0);
  const toalAlberca =
    res.toallasAlberca !== undefined ? res.toallasAlberca : totalNoInf;

  const cont = `
          <!DOCTYPE html>
          <html lang="es">
            <head>
              <meta charset="UTF-8">
              <title>Tarjeta de Registro - ${res.reserva || ""}</title>
              <style>
                @import url('https://fonts.googleapis.com/css2?family=Roboto:wght@400;500;700&display=swap');
                :root { --primary: ${primaryColor}; --border-color: #B0BEC5; --text-color: #333; }
                body { font-family: 'Roboto', sans-serif; color: var(--text-color); margin: 0; padding: 15px 35px; font-size: 11px; }
                .page { page-break-after: always; position: relative; }
                .page:last-child { page-break-after: auto; }
                .header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; }
                .header-left { flex: 1; color: #888; font-size: 10px; }
                .header-center { flex: 2; text-align: center; }
                .logo-text { font-size: 38px; font-weight: 700; color: var(--primary); margin: 0; font-family: 'Times New Roman', serif; font-style: italic; line-height: 1; }
                .logo-sub { font-size: 10px; color: #a48c66; font-weight: 700; letter-spacing: 1px; margin-top: 4px; border-bottom: 2px solid #57463f; display: inline-block; padding-bottom: 2px; }
                .logo-bottom { font-size: 14px; color: var(--primary); font-weight: 700; margin-top: 4px; }
                .header-right { flex: 1; text-align: right; font-size: 15px; font-weight: 700; color: var(--primary); text-transform: uppercase; }
                .section-container { margin-bottom: 12px; }
                .section-title { background-color: var(--primary); color: white; padding: 4px 10px; font-size: 11px; font-weight: 600; text-align: center; border-radius: 6px 6px 0 0; text-transform: uppercase; }
                .section-body { border: 1px solid var(--primary); border-top: none; padding: 8px 10px; border-radius: 0 0 6px 6px; }
                .grid { display: grid; gap: 8px 15px; grid-template-columns: 1fr 1fr 1fr; }
                .field { display: flex; align-items: center; }
                .field label { color: var(--text-color); font-style: italic; font-size: 9px; margin-right: 6px; white-space: nowrap; }
                .field .value { flex: 1; border-bottom: 1px solid var(--border-color); padding: 1px 4px; min-height: 12px; font-weight: 500; text-align: center; color: var(--text-color); font-size: 11px; }
                .grid-2-col { grid-template-columns: 1fr 1fr; }
                .clausula { margin-bottom: 8px; text-align: justify; line-height: 1.3; font-size: 9px; }
                .firma-box { text-align: center; margin-top: 30px; }
                .firma-line { border-bottom: 1px solid #000; width: 220px; display: inline-block; }
                @media print { body { padding: 0; margin: 0; } .header-left, .logo-sub, .logo-bottom { color: #000 !important; } .section-title { background-color: var(--primary) !important; color: white !important; -webkit-print-color-adjust: exact; color-adjust: exact; } }
              </style>
            </head>
            <body>
              <div class="page">
                <div class="header">
                  <div class="header-left">Folio: <strong>${res.reserva || ""}</strong></div>
                  <div class="header-center">
                    <div class="logo-text">La Quinta</div>
                    <div class="logo-sub">GRAN BAHÍA CUASTECOMATES</div>
                    <div class="logo-bottom">COSTALEGRE, JAL.</div>
                  </div>
                  <div class="header-right">Registro de Huésped</div>
                </div>

                <div class="section-container">
                  <div class="section-title">Datos principales</div>
                  <div class="section-body">
                    <div class="grid" style="margin-bottom: 6px;">
                      <div class="field"><label>Reserva</label><div class="value">${res.reserva || ""}</div></div>
                      <div class="field"><label>Noches</label><div class="value">${res.noches || ""}</div></div>
                      <div class="field"><label>Agencia</label><div class="value">${res.agencia || res.empresa || ""}</div></div>
                    </div>
                    <div class="grid" style="margin-bottom: 6px;">
                      <div class="field"><label>Llegada</label><div class="value">${res.entrada || ""}</div></div>
                      <div class="field"><label>Salida</label><div class="value">${res.salida || ""}</div></div>
                      <div class="field"><label>Habitación</label><div class="value">${res.habitacion || ""} (${res.tipo || ""})</div></div>
                    </div>
                    <div class="grid" style="margin-bottom: 6px;">
                      <div class="field"><label>Tarifa Noche</label><div class="value">${res.tarifa || ""}</div></div>
                      <div class="field"><label>Tarifa Total</label><div class="value">${res.tarifaTotal || ""}</div></div>
                      <div class="field"><label>Huésped</label><div class="value">${res.huesped || ""}</div></div>
                    </div>
                    <div class="grid" style="grid-template-columns: repeat(4, 1fr);">
                      <div class="field"><label>Adultos</label><div class="value">${res.ad || "0"}</div></div>
                      <div class="field"><label>Juniors</label><div class="value">${res.jr || "0"}</div></div>
                      <div class="field"><label>Menores</label><div class="value">${res.mn || "0"}</div></div>
                      <div class="field"><label>Infantes</label><div class="value">${res.in || "0"}</div></div>
                    </div>
                  </div>
                </div>

                <div class="section-container">
                  <div class="section-title">Información de contacto y dirección</div>
                  <div class="section-body">
                    <div class="grid grid-2-col" style="margin-bottom: 6px;">
                      <div class="field"><label>Teléfono</label><div class="value">${res.tel || ""}</div></div>
                      <div class="field"><label>Email</label><div class="value">${res.email || ""}</div></div>
                    </div>
                    <div class="grid grid-2-col" style="margin-bottom: 6px;">
                      <div class="field"><label>Calle</label><div class="value">${res.calle || ""}</div></div>
                      <div class="field"><label>CP</label><div class="value">${res.cp || ""}</div></div>
                    </div>
                    <div class="grid grid-2-col">
                      <div class="field"><label>Mpio/Estado</label><div class="value">${res.municipio || ""}, ${res.estadoLoc || ""}</div></div>
                      <div class="field"><label>País</label><div class="value">${res.pais || ""}</div></div>
                    </div>
                  </div>
                </div>

                <div class="section-container">
                  <div class="section-title">Información vehicular</div>
                  <div class="section-body">
                    <div class="grid">
                      <div class="field"><label>Marca</label><div class="value">${res.autoMarca || ""}</div></div>
                      <div class="field"><label>Color</label><div class="value">${res.autoColor || ""}</div></div>
                      <div class="field"><label>Placas</label><div class="value">${res.autoPlacas || ""}</div></div>
                    </div>
                  </div>
                </div>

                <div class="section-container">
                  <div class="section-title">Toallas y Cortesías</div>
                  <div class="section-body">
                    <div class="grid grid-2-col">
                      <div class="field"><label>Toallas Alberca</label><div class="value">${toalAlberca}</div></div>
                      <div class="field"><label>Cortesías</label><div class="value">${res.cortesias || ""}</div></div>
                    </div>
                  </div>
                </div>

                <div class="firma-box">
                  <div style="display: flex; justify-content: space-around; margin-top: 20px;">
                    <div><div class="firma-line"></div><br><span style="font-size: 9px;">Firma del Huésped</span></div>
                    <div><div class="firma-line"></div><br><span style="font-size: 9px;">Recepción</span></div>
                  </div>
                </div>
              </div>
              
              <div class="page" style="margin-top: 30px;">
                <div class="section-title">Reglamento y Condiciones</div>
                <div class="section-body" style="padding: 15px;">
                  <div class="clausula"><strong>1. CHECK-OUT:</strong> 11:00 AM. Cargo extra por retraso.</div>
                  <div class="clausula"><strong>2. REGLAMENTO:</strong> Hotel 100% libre de humo. No bocinas.</div>
                  <div class="clausula"><strong>3. DAÑOS:</strong> Se cobrará por daños en blancos (Toalla Blanca: $400, Alberca: $500).</div>
                  <div class="clausula"><strong>4. CAJA FUERTE:</strong> Favor de usarla. No nos responsables por objetos fuera de ella.</div>
                </div>
              </div>
              <script>setTimeout(() => { window.print(); }, 800);</script>
            </body>
          </html>
        `;
  printWindow.document.write(cont);
  printWindow.document.close();
}

window.ejecutarCheckin = async function () {
  const folio = document.getElementById("mdlCheckinFolio").innerText;
  const res = window.reservasMap[folio];
  if (!folio || !res) return;

  const btn = document.getElementById("btnProcesarCheckin");
  btn.disabled = true;
  btn.innerText = "Procesando...";

  try {
    await db
      .collection("reservaciones")
      .doc(folio)
      .update({
        estado: "HOSPEDADO",
        historial: firebase.firestore.FieldValue.arrayUnion({
          timestamp:   new Date().toISOString(),
          evento:      "CHECKIN_REALIZADO",
          descripcion: `Check-In confirmado desde el sistema Callimar. Habitación: ${res.habitacion || "Sin asignar"}.`,
          origen:      "callimar_manual",
        }),
      });

    // Actualización de memoria inmediata
    if (window.reservasMap && window.reservasMap[folio]) {
      window.reservasMap[folio].estado = "HOSPEDADO";
      if (datosGlobales && datosGlobales.reservas) {
        const idx = datosGlobales.reservas.findIndex(
          (r) => r.reserva === folio,
        );
        if (idx !== -1) datosGlobales.reservas[idx].estado = "HOSPEDADO";
      }
    }

    window.cerrarModalCheckin();

    if (vistaActiva === "reservas") {
      renderizarTablaReservas();
      filtrarReservas(); // Preserve active search
    } else {
      actualizarDatosManualmente();
    }

    // Generar tarjeta de registro estructurada
    generarContratoGenerico(res);
  } catch (error) {
    console.error(error);
    alert("Error ejecutando Check-In: " + error.message);
  } finally {
    btn.disabled = false;
    btn.innerText = "Confirmar Check-In";
  }
};

// ==========================================
// FLUJO 5: NUEVA RESERVA MANUAL
// ==========================================
window.abrirModalNuevaReserva = function () {
  // Limpiar campos básicos
  document.getElementById("newResFolio").value = "";
  document.getElementById("newResHuesped").value = "";
  document.getElementById("newResAd").value = "1";
  document.getElementById("newResJr").value = "0";
  document.getElementById("newResMn").value = "0";
  document.getElementById("newResIn").value = "0";
  document.getElementById("newResLlegada").value = "";
  document.getElementById("newResSalida").value = "";
  poblarSelectHabitacion("newResHab", "", null, null, null, ""); // sin tipo ni fechas aún
  document.getElementById("newResTipo").value = "";
  document.getElementById("newResTarifa").value = "";
  document.getElementById("newResTarifaTotal").value = "";
  document.getElementById("newResTel").value = "";
  document.getElementById("newResAgencia").value = "DIRECTO";
  document.getElementById("newResCuentaMaestra").value = "";
  document.getElementById("newResNotas").value = "";
  document.getElementById("newResToallasAlberca").value = "0";

  // Limpiar campos de inventario y habitación
  if (window.cargarInventarioHabitacion)
    window.cargarInventarioHabitacion("", "newInv");

  // Limpiar campos detallados
  document.getElementById("newResEmail").value = "";
  document.getElementById("newResCalle").value = "";
  document.getElementById("newResCP").value = "";
  document.getElementById("newResMunicipio").value = "";
  document.getElementById("newResEstado").value = "";
  document.getElementById("newResPais").value = "";
  document.getElementById("newResAutoMarca").value = "";
  document.getElementById("newResAutoColor").value = "";
  document.getElementById("newResAutoPlacas").value = "";
  document.getElementById("newResCortesias").value = "";

  const btnCk = document.getElementById("btnCheckinDirecto");
  if (btnCk) btnCk.style.display = "inline-flex";

  document.getElementById("btnCheckinDirecto").onclick = () =>
    guardarNuevaReserva(true);
  document.getElementById("modalNuevaReservaWrapper").style.display = "flex";
  // Resetear tabs al primero
  const newModal = document.getElementById("modalNuevaReservaWrapper");
  newModal
    .querySelectorAll(".md3-tab")
    .forEach((t, i) => t.classList.toggle("active", i === 0));
  newModal
    .querySelectorAll(".md3-tab-panel")
    .forEach((p, i) => p.classList.toggle("active", i === 0));

  // Inicializar cálculos
  recalcularValoresAutomaticos("new");
};

window.cerrarModalNuevaReserva = function () {
  document.getElementById("modalNuevaReservaWrapper").style.display = "none";
};

window.guardarNuevaReserva = async function (hacerCheckin) {
  const folio = document.getElementById("newResFolio").value.trim();
  const huesped = document
    .getElementById("newResHuesped")
    .value.trim()
    .toUpperCase();
  const llegada = document.getElementById("newResLlegada").value;
  const salida = document.getElementById("newResSalida").value;
  const ad = parseInt(document.getElementById("newResAd").value) || 1;
  const jr = parseInt(document.getElementById("newResJr").value) || 0;
  const mn = parseInt(document.getElementById("newResMn").value) || 0;
  const inf = parseInt(document.getElementById("newResIn").value) || 0;
  const hab = document.getElementById("newResHab").value.trim();
  const tipo = document.getElementById("newResTipo").value.trim().toUpperCase();
  const tarifa = document.getElementById("newResTarifa").value.trim();
  const tel = document.getElementById("newResTel").value.trim();
  const agencia = document.getElementById("newResAgencia").value.trim();
  const cuentaMaestra = document
    .getElementById("newResCuentaMaestra")
    .value.trim()
    .toUpperCase();
  const notas = document.getElementById("newResNotas").value.trim();

  const email = document.getElementById("newResEmail").value.trim();
  const calle = document.getElementById("newResCalle").value.trim();
  const cp = document.getElementById("newResCP").value.trim();
  const municipio = document.getElementById("newResMunicipio").value.trim();
  const estadoLoc = document.getElementById("newResEstado").value.trim();
  const pais = document.getElementById("newResPais").value.trim();
  const autoMarca = document.getElementById("newResAutoMarca").value.trim();
  const autoColor = document.getElementById("newResAutoColor").value.trim();
  const autoPlacas = document.getElementById("newResAutoPlacas").value.trim();
  const cortesias = document.getElementById("newResCortesias").value.trim();

  if (!folio || !huesped || !llegada || !salida) {
    alert(
      "Los campos marcados con * son obligatorios (Folio, Huésped, Llegada y Salida).",
    );
    return;
  }

  if (new Date(salida) <= new Date(llegada)) {
    alert(
      "La fecha de salida debe ser estrictamente posterior a la fecha de entrada.",
    );
    return;
  }

  const btn = hacerCheckin
    ? document.getElementById("btnCheckinDirecto")
    : document.getElementById("btnSoloGuardar");
  btn.disabled = true;

  try {
    const ahora = new Date().toISOString();
    const pLlegada = formatInputToReservaDate(llegada);
    const pSalida = formatInputToReservaDate(salida);

    const eventLog = {
      timestamp:   ahora,
      evento:      "RESERVA_CREADA",
      descripcion: "Reservación creada manualmente en el sistema Callimar.",
      origen:      "callimar_manual",
    };

    const newResData = {
      reserva: folio,
      huesped: huesped,
      ad: ad,
      jr: jr,
      mn: mn,
      in: inf,
      desayuno: document.getElementById("newResDesayuno")
        ? document.getElementById("newResDesayuno").checked
        : false,
      entrada: pLlegada,
      salida: pSalida,
      habitacion: hab || "-",
      tipo: tipo || "-",
      tarifa: tarifa || "-",
      tel: tel || "",
      agencia: agencia || "DIRECTO",
      cuentaMaestra: cuentaMaestra || "",
      notas: notas || "",

      email: email || "",
      calle: calle || "",
      cp: cp || "",
      municipio: municipio || "",
      estadoLoc: estadoLoc || "",
      pais: pais || "",
      autoMarca: autoMarca || "",
      autoColor: autoColor || "",
      autoPlacas: autoPlacas || "",
      cortesias: cortesias || "",

      // Campos automáticos
      tarifaTotal: document.getElementById("newResTarifaTotal").value,
      toallasAlberca:
        parseInt(document.getElementById("newResToallasAlberca").value) || 0,

      estado: hacerCheckin ? "HOSPEDADO" : "PENDIENTE",
      historial: [eventLog],
    };

    if (hacerCheckin) {
      newResData.historial.push({
        timestamp:   ahora,
        evento:      "CHECKIN_AL_CREAR",
        descripcion: `Reservación creada con Check-In inmediato en el sistema Callimar. Habitación: ${hab || "Sin asignar"}.`,
        origen:      "callimar_manual",
      });
      if (hab) {
        newResData.historial.push({
          timestamp:   ahora,
          evento:      "HABITACION_ASIGNADA",
          descripcion: `Habitación ${hab} asignada al crear la reservación en el sistema Callimar.`,
          origen:      "callimar_manual",
        });
      }
    }

    await db.collection("reservaciones").doc(folio).set(newResData);

    if (hab && hab !== "-") {
      await window.guardarInventarioHabitacion(hab, "newInv");
    }

    // Actualización local
    if (!window.reservasMap) window.reservasMap = {};
    window.reservasMap[folio] = newResData;

    if (datosGlobales && datosGlobales.reservas) {
      const idx = datosGlobales.reservas.findIndex((r) => r.reserva === folio);
      if (idx > -1) datosGlobales.reservas[idx] = newResData;
      else datosGlobales.reservas.push(newResData);
    }

    if (hacerCheckin) {
      generarContratoGenerico(newResData);
    }

    cerrarModalNuevaReserva();
    actualizarDatosManualmente();
    alert(
      hacerCheckin
        ? "Reserva guardada y Check-In realizado."
        : "Reserva guardada correctamente.",
    );
  } catch (error) {
    console.error(error);
    alert("Error al guardar la reserva: " + error.message);
  } finally {
    btn.disabled = false;
  }
};

function formatInputToReservaDate(str) {
  if (!str) return "";
  const p = str.split("-");
  return `${p[2]}/${p[1]}/${p[0]}`;
}

// ==========================================
// FLUJO 6: BUSCADOR GLOBAL Y CHECK-OUT
// ==========================================
let modoBusquedaGlobal = ""; // "checkin" o "checkout"

window.abrirModalBuscarCheckIn = function () {
  modoBusquedaGlobal = "checkin";
  document.getElementById("mdlBuscarTitle").innerText =
    "Check-In: Buscar Reserva";
  document.getElementById("inputBuscarReserva").value = "";
  document.getElementById("listaResultadosBusqueda").innerHTML = "";
  document.getElementById("modalBuscarReservaWrapper").style.display = "flex";
  setTimeout(() => document.getElementById("inputBuscarReserva").focus(), 100);
};

window.abrirModalBuscarCheckOut = function () {
  modoBusquedaGlobal = "checkout";
  document.getElementById("mdlBuscarTitle").innerText =
    "Check-Out: Buscar Huésped";
  document.getElementById("inputBuscarReserva").value = "";
  document.getElementById("listaResultadosBusqueda").innerHTML = "";
  document.getElementById("modalBuscarReservaWrapper").style.display = "flex";
  setTimeout(() => document.getElementById("inputBuscarReserva").focus(), 100);
};

window.cerrarModalBuscarReserva = function () {
  document.getElementById("modalBuscarReservaWrapper").style.display = "none";
};

window.filtrarBusquedaGlobalReservas = function () {
  const query = document
    .getElementById("inputBuscarReserva")
    .value.toUpperCase()
    .trim();
  const container = document.getElementById("listaResultadosBusqueda");
  container.innerHTML = "";

  if (query.length < 2) return;

  let filtradas = datosGlobales.reservas.filter((res) => {
    const matchText = (res.huesped + " " + res.reserva).toUpperCase();
    const matchQuery = matchText.includes(query);
    const status = (res.estado || "PENDIENTE").toUpperCase();

    if (modoBusquedaGlobal === "checkin") {
      return (
        matchQuery &&
        !status.includes("HOSPEDADO") &&
        !status.includes("FINALIZADA") &&
        !status.includes("CANCELADA")
      );
    } else {
      return (
        matchQuery &&
        (status.includes("HOSPEDADO") || status.includes("IN-HOUSE"))
      );
    }
  });

  // Ordenar por fecha de llegada o salida según modo
  filtradas.sort((a, b) => {
    if (modoBusquedaGlobal === "checkin")
      return new Date(a.entrada) - new Date(b.entrada);
    return new Date(a.salida) - new Date(b.salida);
  });

  if (filtradas.length === 0) {
    container.innerHTML = `<p style="text-align:center; color:var(--text-muted); font-size:14px; margin-top:16px;">No se encontraron resultados.</p>`;
    return;
  }

  filtradas.forEach((res) => {
    const item = document.createElement("div");
    item.style =
      "padding: 12px; border-radius: 12px; background: var(--surface-variant); cursor: pointer; transition: background 0.2s;";
    item.className = "ripple";
    item.onclick = () => seleccionarReservaBuscada(res.reserva);

    item.innerHTML = `
            <div style="font-weight: 600; font-size: 14px; color: var(--on-surface-variant);">${res.huesped}</div>
            <div style="font-size: 12px; color: var(--text-muted); margin-top: 4px;">
              Folio: <strong>${res.reserva}</strong> | ${modoBusquedaGlobal === "checkin" ? "Llegada" : "Salida"}: ${modoBusquedaGlobal === "checkin" ? res.entrada : res.salida}
            </div>
          `;

    item.onmouseover = () => (item.style.background = "var(--hover-bg)");
    item.onmouseout = () => (item.style.background = "var(--surface-variant)");

    container.appendChild(item);
  });
};

window.seleccionarReservaBuscada = function (folio) {
  cerrarModalBuscarReserva();
  if (modoBusquedaGlobal === "checkin") {
    abrirModalCheckin(folio);
  } else {
    abrirModalCheckOut(folio);
  }
};

window.abrirModalCheckOut = function (folio) {
  const res = window.reservasMap[folio];
  if (!res) return;

  document.getElementById("mdlCheckOutInfo").innerHTML =
    `Huésped: <strong>${res.huesped}</strong><br/>Habitación: <strong>${res.habitacion}</strong><br/>Salida programada: <strong>${res.salida}</strong>`;
  document.getElementById("mdlCheckOutNotas").value = "";

  document.getElementById("btnConfirmarCheckOut").onclick = () =>
    ejecutarCheckOut(folio);
  document.getElementById("modalCheckOutWrapper").style.display = "flex";
};

window.cerrarModalCheckOut = function () {
  document.getElementById("modalCheckOutWrapper").style.display = "none";
};

window.ejecutarCheckOut = async function (folio) {
  const btn = document.getElementById("btnConfirmarCheckOut");
  const notas = document.getElementById("mdlCheckOutNotas").value.trim();
  btn.disabled = true;

  try {
    const ahora = new Date().toISOString();
    const resActual    = window.reservasMap[folio] || {};
    const salidaOriginal = resActual.salida || "N/A";
    const eventLog = {
      timestamp:   ahora,
      evento:      "CHECKOUT_ANTICIPADO",
      descripcion: `Salida anticipada registrada en el sistema Callimar antes del término (fecha original: ${salidaOriginal}).${notas ? " Notas: " + notas : ""}`,
      origen:      "callimar_manual",
    };

    const pSalidaHoy = formatInputToReservaDate(ahora.split("T")[0]);

    await db
      .collection("reservaciones")
      .doc(folio)
      .update({
        estado: "FINALIZADA",
        salida: pSalidaHoy,
        historial: firebase.firestore.FieldValue.arrayUnion(eventLog),
      });

    if (window.reservasMap[folio]) {
      window.reservasMap[folio].estado = "FINALIZADA";
      window.reservasMap[folio].salida = pSalidaHoy;
    }

    cerrarModalCheckOut();
    actualizarDatosManualmente();
    alert("Salida registrada con éxito.");
  } catch (error) {
    console.error(error);
    alert("Error al procesar salida: " + error.message);
  } finally {
    btn.disabled = false;
  }
};

// ==========================================
// FLUJO 7: MÓDULO DE AUDITORÍA
// ==========================================
window.auditarReserva = function () {
  const folio = document.getElementById("inputAuditFolio").value.trim();
  const resultsArea = document.getElementById("auditResultsArea");

  if (!folio) {
    alert("Por favor ingresa un número de reserva.");
    return;
  }

  const res = window.reservasMap ? window.reservasMap[folio] : null;

  if (!res) {
    resultsArea.innerHTML = `
            <div class="card" style="text-align: center; color: var(--error); padding: 40px;">
               <span class="material-symbols-outlined" style="font-size: 48px;">error</span>
               <p style="margin-top: 12px;">No se encontró ninguna reserva con el folio <strong>${folio}</strong>.</p>
            </div>
          `;
    return;
  }

  let timelineHTML = "";
  if (res.historial && res.historial.length > 0) {
    const histSorted = [...res.historial].sort(
      (a, b) => new Date(b.timestamp) - new Date(a.timestamp),
    );

    histSorted.forEach((ev) => {
      const dt = new Date(ev.timestamp);
      const fechaStr = dt.toLocaleDateString("es-MX", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
      timelineHTML += `
                <div style="border-left: 2px solid var(--primary); padding-left: 16px; margin-bottom: 20px; position: relative;">
                   <div style="width: 12px; height: 12px; background: var(--primary); border-radius: 50%; position: absolute; left: -7px; top: 4px;"></div>
                   <div style="font-size: 11px; color: var(--text-muted); font-weight: 600; text-transform: uppercase;">${fechaStr}</div>
                   <div style="font-weight: 700; color: var(--text-main); margin: 4px 0;">${ev.evento}</div>
                   <div style="font-size: 13px; color: var(--text-muted); line-height: 1.4;">${ev.detalles}</div>
                </div>
              `;
    });
  } else {
    timelineHTML = `<p style="color: var(--text-muted); padding: 20px;">No hay historial registrado para esta reserva.</p>`;
  }

  resultsArea.innerHTML = `
          <div class="card">
             <div class="card-title" style="padding: 16px 20px; border-bottom: 1px solid var(--border-color);">
                <span class="material-symbols-outlined">description</span> Detalles de la Reserva ${folio}
             </div>
             <div style="padding: 20px; display: grid; grid-template-columns: 1fr 1fr; gap: 20px; background: var(--surface-variant-alpha); border-bottom: 1px solid var(--border-color);">
                <div><span style="color: var(--text-muted); font-size: 11px; text-transform:uppercase; font-weight:600;">Huésped</span><br/><strong style="font-size:16px;">${res.huesped}</strong></div>
                <div><span style="color: var(--text-muted); font-size: 11px; text-transform:uppercase; font-weight:600;">Estatus Actual</span><br/><strong style="color: var(--primary); font-size:16px;">${res.estado}</strong></div>
                <div><span style="color: var(--text-muted); font-size: 11px; text-transform:uppercase; font-weight:600;">Habitación</span><br/><strong>${res.habitacion || "-"}</strong> (${res.tipo || "-"})</div>
                <div><span style="color: var(--text-muted); font-size: 11px; text-transform:uppercase; font-weight:600;">Periodo</span><br/><strong>${res.entrada} al ${res.salida}</strong></div>
             </div>
             <div style="padding: 24px;">
                <h4 style="margin: 0 0 20px 0; color: var(--text-muted); font-size: 12px; text-transform: uppercase; letter-spacing: 1px; font-weight:700;">Línea de Tiempo de Eventos</h4>
                ${timelineHTML}
             </div>
          </div>
        `;
};

window.auditarHabitacion = async function () {
  const numHab = document.getElementById("inputAuditHab").value.trim();
  const resultsArea = document.getElementById("auditResultsArea");

  if (!numHab) {
    alert("Por favor ingresa un número de habitación.");
    return;
  }

  resultsArea.innerHTML = `<div style="text-align:center; padding: 60px;"><div class="loading-spinner" style="margin: auto;"></div><p style="margin-top:16px; color: var(--text-muted);">Consultando registros históricos para la habitación ${numHab}...</p></div>`;

  try {
    const reservaciones = datosGlobales.reservas.filter(
      (r) => String(r.habitacion) === String(numHab),
    );
    const bloqueosSnapshot = await db
      .collection("bloqueos_historial")
      .where("habitacion", "==", numHab)
      .get();
    const bloqueos = [];
    bloqueosSnapshot.docs.forEach((d) => bloqueos.push(d.data()));

    let todosEventos = [];
    reservaciones.forEach((res) => {
      if (res.historial) {
        res.historial.forEach((h) => {
          todosEventos.push({
            timestamp: h.timestamp,
            tipo: "RESERVA",
            titulo: `${h.evento} - Huésped: ${res.huesped}`,
            detalles: `Reserva: ${res.reserva} | ${h.detalles}`,
          });
        });
      }
    });

    bloqueos.forEach((bl) => {
      todosEventos.push({
        timestamp: bl.timestamp || bl.fecha,
        tipo: "BLOQUEO",
        titulo: "HABITACIÓN BLOQUEADA",
        detalles: `Motivo: ${bl.motivo || "No especificado"} | Fecha Operativa: ${bl.fecha}`,
      });
    });

    todosEventos.sort((a, b) => {
      const dateA =
        typeof a.timestamp === "number"
          ? a.timestamp
          : new Date(a.timestamp).getTime();
      const dateB =
        typeof b.timestamp === "number"
          ? b.timestamp
          : new Date(b.timestamp).getTime();
      return dateB - dateA;
    });

    if (todosEventos.length === 0) {
      resultsArea.innerHTML = `
                <div class="card" style="text-align: center; color: var(--text-muted); padding: 40px;">
                   <span class="material-symbols-outlined" style="font-size: 48px;">info</span>
                   <p style="margin-top: 12px;">No se encontraron registros históricos para la habitación <strong>${numHab}</strong>.</p>
                </div>
              `;
      return;
    }

    let timelineHTML = "";
    todosEventos.forEach((ev) => {
      const dt = new Date(ev.timestamp);
      const fechaStr = dt.toLocaleDateString("es-MX", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
      const colorIcon =
        ev.tipo === "BLOQUEO" ? "var(--error)" : "var(--primary)";

      timelineHTML += `
                <div style="border-left: 2px solid ${colorIcon}; padding-left: 16px; margin-bottom: 24px; position: relative;">
                   <div style="width: 12px; height: 12px; background: ${colorIcon}; border-radius: 50%; position: absolute; left: -7px; top: 4px;"></div>
                   <div style="font-size: 11px; color: var(--text-muted); font-weight: 600; text-transform: uppercase;">${fechaStr}</div>
                   <div style="font-weight: 700; color: var(--text-main); margin: 6px 0; font-size: 14px;">${ev.titulo}</div>
                   <div style="font-size: 13px; color: var(--text-muted); line-height: 1.5;">${ev.detalles}</div>
                </div>
              `;
    });

    resultsArea.innerHTML = `
             <div class="card">
                <div class="card-title" style="padding: 16px 20px; border-bottom: 1px solid var(--border-color);">
                   <span class="material-symbols-outlined">meeting_room</span> Historial Consolidado de Habitación ${numHab}
                </div>
                <div style="padding: 24px;">
                   <h4 style="margin: 0 0 20px 0; color: var(--text-muted); font-size: 12px; text-transform: uppercase; letter-spacing: 1px; font-weight:700;">Acciones y Ocupantes Recientes</h4>
                   ${timelineHTML}
                </div>
             </div>
           `;
  } catch (error) {
    console.error(error);
    resultsArea.innerHTML = `<div class="card" style="padding:24px; color:var(--error); text-align:center;">Error al cargar auditoría: ${error.message}</div>`;
  }
};

// UTILERÍA: AUTOCOMPLETADO POR CÓDIGO POSTAL (MÉXICO)
// ============================================================
// UTILERÍA: GOOGLE PLACES AUTOCOMPLETE
// ============================================================
const ESTADOS_MX = [
  "AGUASCALIENTES",
  "BAJA CALIFORNIA",
  "BAJA CALIFORNIA SUR",
  "CAMPECHE",
  "CHIAPAS",
  "CHIHUAHUA",
  "COAHUILA",
  "COLIMA",
  "CIUDAD DE MÉXICO",
  "DURANGO",
  "GUANAJUATO",
  "GUERRERO",
  "HIDALGO",
  "JALISCO",
  "ESTADO DE MÉXICO",
  "MICHOACÁN",
  "MORELOS",
  "NAYARIT",
  "NUEVO LEÓN",
  "OAXACA",
  "PUEBLA",
  "QUERÉTARO",
  "QUINTANA ROO",
  "SAN LUIS POTOSÍ",
  "SINALOA",
  "SONORA",
  "TABASCO",
  "TAMAULIPAS",
  "TLAXCALA",
  "VERACRUZ",
  "YUCATÁN",
  "ZACATECAS",
];
const ESTADOS_US = [
  "ALABAMA",
  "ALASKA",
  "ARIZONA",
  "ARKANSAS",
  "CALIFORNIA",
  "COLORADO",
  "CONNECTICUT",
  "DELAWARE",
  "FLORIDA",
  "GEORGIA",
  "HAWAII",
  "IDAHO",
  "ILLINOIS",
  "INDIANA",
  "IOWA",
  "KANSAS",
  "KENTUCKY",
  "LOUISIANA",
  "MAINE",
  "MARYLAND",
  "MASSACHUSETTS",
  "MICHIGAN",
  "MINNESOTA",
  "MISSISSIPPI",
  "MISSOURI",
  "MONTANA",
  "NEBRASKA",
  "NEVADA",
  "NEW HAMPSHIRE",
  "NEW JERSEY",
  "NEW MEXICO",
  "NEW YORK",
  "NORTH CAROLINA",
  "NORTH DAKOTA",
  "OHIO",
  "OKLAHOMA",
  "OREGON",
  "PENNSYLVANIA",
  "RHODE ISLAND",
  "SOUTH CAROLINA",
  "SOUTH DAKOTA",
  "TENNESSEE",
  "TEXAS",
  "UTAH",
  "VERMONT",
  "VIRGINIA",
  "WASHINGTON",
  "WEST VIRGINIA",
  "WISCONSIN",
  "WYOMING",
];
const ESTADOS_CA = [
  "ALBERTA",
  "BRITISH COLUMBIA",
  "MANITOBA",
  "NEW BRUNSWICK",
  "NEWFOUNDLAND AND LABRADOR",
  "NORTHWEST TERRITORIES",
  "NOVA SCOTIA",
  "NUNAVUT",
  "ONTARIO",
  "PRINCE EDWARD ISLAND",
  "QUÉBEC",
  "SASKATCHEWAN",
  "YUKON",
];

window.actualizarListaEstados = function (paisInputId, datalistId) {
  const pais = (document.getElementById(paisInputId)?.value || "")
    .trim()
    .toUpperCase();
  const dl = document.getElementById(datalistId);
  if (!dl) return;
  let lista = [];
  if (pais.includes("MÉXICO") || pais.includes("MEXICO")) lista = ESTADOS_MX;
  else if (
    pais.includes("ESTADOS UNIDOS") ||
    pais.includes("UNITED STATES") ||
    pais === "USA" ||
    pais === "US"
  )
    lista = ESTADOS_US;
  else if (pais.includes("CANADÁ") || pais.includes("CANADA"))
    lista = ESTADOS_CA;
  dl.innerHTML = lista.map((e) => `<option value="${e}">`).join("");
};

// Callback invocado por el SDK de Google Maps al cargar
window.initGooglePlaces = function () {
  // Attach autocomplete to both address fields once they exist
  function attachPlaces(inputId, cpId, munId, estId, paisId) {
    const input = document.getElementById(inputId);
    if (!input || !window.google?.maps?.places) return;
    const ac = new google.maps.places.Autocomplete(input, {
      types: ["address"],
      fields: ["address_components", "formatted_address"],
    });
    ac.addListener("place_changed", () => {
      const place = ac.getPlace();
      if (!place.address_components) return;
      let route = "",
        streetNum = "",
        cp = "",
        locality = "",
        stato = "",
        country = "";
      place.address_components.forEach((c) => {
        if (c.types.includes("route")) route = c.long_name;
        if (c.types.includes("street_number")) streetNum = c.long_name;
        if (c.types.includes("postal_code")) cp = c.long_name;
        if (c.types.includes("locality")) locality = c.long_name.toUpperCase();
        if (c.types.includes("administrative_area_level_1"))
          stato = c.long_name.toUpperCase();
        if (c.types.includes("country")) country = c.long_name.toUpperCase();
      });
      // Actualizar campos
      if (streetNum) input.value = `${route} ${streetNum}`;
      if (cp) {
        const el = document.getElementById(cpId);
        if (el) el.value = cp;
      }
      if (locality) {
        const el = document.getElementById(munId);
        if (el) el.value = locality;
      }
      if (stato) {
        const el = document.getElementById(estId);
        if (el) el.value = stato;
      }
      if (country) {
        const el = document.getElementById(paisId);
        if (el) el.value = country;
      }
      // Actualizar lista de estados según país detectado
      const dlId = (datalistId) => {
        /* inferir desde paisId */
      };
      if (paisId === "newResPais")
        actualizarListaEstados("newResPais", "newResListEstados");
      if (paisId === "mdlPais")
        actualizarListaEstados("mdlPais", "mdlListEstados");
    });
  }
  // Inicializar con un pequeño delay para asegurar que el DOM está listo
  setTimeout(() => {
    attachPlaces(
      "newResCalle",
      "newResCP",
      "newResMunicipio",
      "newResEstado",
      "newResPais",
    );
    attachPlaces("mdlCalle", "mdlCP", "mdlMunicipio", "mdlEstado", "mdlPais");
    // Inicializar listas de estados al cargar
    actualizarListaEstados("newResPais", "newResListEstados");
    actualizarListaEstados("mdlPais", "mdlListEstados");
  }, 500);
};

// UTILERÍA: RECALCULAR VALORES AUTOMÁTICOS
window.recalcularValoresAutomaticos = function (prefix) {
  let fAd, fJr, fMn, fLleg, fSal, fTar, fTotal, fTAlb;
  if (prefix === "new") {
    fAd = "newResAd";
    fJr = "newResJr";
    fMn = "newResMn";
    fLleg = "newResLlegada";
    fSal = "newResSalida";
    fTar = "newResTarifa";
    fTotal = "newResTarifaTotal";
    fTAlb = "newResToallasAlberca";
  } else {
    fAd = "mdlAd";
    fJr = "mdlJr";
    fMn = "mdlMn";
    fLleg = "mdlLlegada";
    fSal = "mdlSalida";
    fTar = "mdlTarifa";
    fTotal = "mdlTarifaTotal";
    fTAlb = "mdlToallasAlberca";
  }

  const ad = parseInt(document.getElementById(fAd)?.value) || 0;
  const jr = parseInt(document.getElementById(fJr)?.value) || 0;
  const mn = parseInt(document.getElementById(fMn)?.value) || 0;
  const totalNoInf = ad + jr + mn;

  const llegada = document.getElementById(fLleg)?.value;
  const salida = document.getElementById(fSal)?.value;
  const tarifaStr = document.getElementById(fTar)?.value || "0";
  const tNoche = parseFloat(tarifaStr.replace(/[^0-9.]/g, "")) || 0;

  let noches = 0;
  if (llegada && salida) {
    const d1 = new Date(llegada);
    const d2 = new Date(salida);
    if (d2 > d1) noches = Math.ceil((d2 - d1) / (1000 * 60 * 60 * 24));
  }

  if (llegada) {
    const elSalida = document.getElementById(fSal);
    if (elSalida) {
      let limitDate = new Date(llegada);
      limitDate.setDate(limitDate.getDate() + 1);
      elSalida.min = limitDate.toISOString().split("T")[0];
    }
  }

  const totalDinero = tNoche * noches;
  const toalAlberca = totalNoInf;

  // Solo auto-rellenar toallas si están vacíos (0 o no tocados)
  const elAlb = document.getElementById(fTAlb);
  if (elAlb && (!elAlb.value || elAlb.value === "0")) elAlb.value = toalAlberca;

  // Tarifa Total
  const elTotal = document.getElementById(fTotal);
  if (elTotal)
    elTotal.value = totalDinero.toLocaleString("es-MX", {
      style: "currency",
      currency: "MXN",
    });

  return { toalAlberca, totalDinero, noches };
};
