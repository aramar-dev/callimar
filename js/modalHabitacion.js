// ============================================================
// MÓDULO: GESTIÓN DE SITUACIÓN DE HABITACIÓN
// Permite cambiar Limpia / Sucia / Bloqueada manualmente.
// Ocupada solo se asigna por reservas (no editable aquí).
// Los cambios se registran en historial con firma "Callimar".
// ============================================================

(function () {

  // Variable de trabajo para el modal
  let _habitacionActual = null;

  // -----------------------------------------------------------
  // ABRIR MODAL
  // -----------------------------------------------------------
  window.abrirModalHabitacion = function (numero) {
    if (!datosGlobales || !datosGlobales.habitaciones) return;
    const info = datosGlobales.habitaciones.find((h) => h.numero == numero);
    if (!info) return;
    _habitacionActual = info;

    const p = STATUS_PALETTE[obtenerClaseStatusVibrante(info.situacion)]
           || STATUS_PALETTE["status-default"];

    // Header dinámico
    document.getElementById("modalHabHeaderIcon").style.backgroundColor = p.chipBg;
    document.getElementById("modalHabIcono").textContent = p.icon;
    document.getElementById("modalHabNumero").textContent = `Habitación ${info.numero}`;
    document.getElementById("modalHabTipo").textContent  = info.tipo || "";

    // Detectar si está ocupada por una reserva activa
    const reservaOcupante = _buscarReservaOcupante(numero);
    const esOcupada = (obtenerClaseStatusVibrante(info.situacion) === "status-ocupa");

    if (esOcupada && reservaOcupante) {
      _renderizarVistaOcupada(reservaOcupante, p);
    } else {
      _renderizarVistaEditable(info, p);
    }

    document.getElementById("modalHabitacionWrapper").style.display = "flex";
  };

  // -----------------------------------------------------------
  // CERRAR MODAL
  // -----------------------------------------------------------
  window.cerrarModalHabitacion = function () {
    document.getElementById("modalHabitacionWrapper").style.display = "none";
    _habitacionActual = null;
  };

  // -----------------------------------------------------------
  // RENDER: HABITACIÓN OCUPADA (solo info + botón ver reserva)
  // -----------------------------------------------------------
  function _renderizarVistaOcupada(reserva, p) {
    const nombre = reserva.huesped || "Huésped desconocido";
    const folio  = reserva.reserva || reserva.folio || "—";
    const llegada = reserva.llegada || "";
    const salida  = reserva.salida  || "";

    document.getElementById("modalHabBody").innerHTML = `
      <div style="
        background-color: ${p.tonal};
        border-left: 3px solid ${p.border};
        border-radius: 12px;
        padding: 16px;
        margin-bottom: 12px;
      ">
        <div style="font-size:11px;text-transform:uppercase;letter-spacing:0.8px;color:var(--text-muted);margin-bottom:8px;font-weight:600;">
          Huésped actual
        </div>
        <div style="font-family:'Google Sans',sans-serif;font-size:17px;font-weight:500;color:var(--text-main);margin-bottom:4px;">
          ${nombre}
        </div>
        <div style="font-size:12px;color:var(--text-muted);">
          Folio <strong>${folio}</strong>
          ${llegada ? ` &nbsp;·&nbsp; ${llegada} → ${salida}` : ""}
        </div>
      </div>
      <div style="
        background: var(--primary-alpha-4);
        border-radius: 12px;
        padding: 12px 16px;
        font-size:12px;
        color: var(--text-muted);
        display: flex;
        align-items: center;
        gap: 8px;
      ">
        <span class="material-symbols-outlined" style="font-size:16px;color:var(--primary);">info</span>
        La situación <strong>Ocupada</strong> la gestiona el sistema automáticamente a través de las reservaciones activas.
      </div>
    `;

    document.getElementById("modalHabActions").innerHTML = `
      <button class="md3-btn-text" onclick="cerrarModalHabitacion()">Cerrar</button>
      <button class="md3-btn-filled" onclick="cerrarModalHabitacion(); abrirModalEditar('${folio}')">
        <span class="material-symbols-outlined" style="font-size:18px;margin-right:4px;">edit</span>
        Ver reservación
      </button>
    `;
  }

  // -----------------------------------------------------------
  // RENDER: HABITACIÓN EDITABLE (Limpia / Sucia / Bloqueada)
  // -----------------------------------------------------------
  function _renderizarVistaEditable(info, p) {
    const opciones = [
      { value: "Limpia",    label: "Limpia",    icon: "check_circle",     key: "status-limpia" },
      { value: "Sucia",     label: "Sucia",     icon: "cleaning_services",key: "status-sucia"  },
      { value: "Bloqueada", label: "Bloqueada", icon: "build",            key: "status-bloq"   },
    ];

    const claseActual = obtenerClaseStatusVibrante(info.situacion);
    const esBloqueadaActual = claseActual === "status-bloq";

    const radioButtons = opciones.map((op) => {
      const pal = STATUS_PALETTE[op.key];
      const sel = (claseActual === op.key); // compara clase, no texto literal
      return `
        <label class="hab-status-option${sel ? " selected" : ""}"
               style="
                 border-color: ${sel ? pal.border : "var(--border-color)"};
                 background:   ${sel ? pal.tonal  : "var(--bg-surface)"};
               "
               for="habRadio_${op.key}">
          <input type="radio" id="habRadio_${op.key}" name="habSituacion"
                 value="${op.value}" ${sel ? "checked" : ""}
                 onchange="window._onHabRadioChange()">
          <span class="material-symbols-outlined" style="
            font-size:20px;
            color: ${sel ? pal.border : "var(--text-muted)"};
            font-variation-settings: 'FILL' ${sel ? 1 : 0};
          ">${op.icon}</span>
          <span style="
            font-family:'Google Sans',sans-serif;
            font-size:13px;
            font-weight:${sel ? 600 : 400};
            color: ${sel ? pal.border : "var(--text-main)"};
          ">${op.label}</span>
        </label>`;
    }).join("");

    document.getElementById("modalHabBody").innerHTML = `
      <div style="margin-bottom:16px;">
        <div style="font-size:11px;text-transform:uppercase;letter-spacing:0.8px;color:var(--text-muted);font-weight:600;margin-bottom:10px;">
          Situación actual
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          ${radioButtons}
        </div>
      </div>

      <div id="habNotasBloq" style="display:${esBloqueadaActual || claseActual !== "status-bloq" ? "block" : "none"};margin-bottom:4px;">
        <div class="md3-field md3-field-full" style="margin:0;">
          <label>Descripción / Motivo</label>
          <textarea id="habDescripcion" class="md3-input" rows="2"
            placeholder="Ej. En espera de mantenimiento de A/C..."
            style="resize:none;">${info.notasBloqueo || ""}</textarea>
        </div>
    `;

    document.getElementById("modalHabActions").innerHTML = `
      <button class="md3-btn-text" onclick="cerrarModalHabitacion()">Cancelar</button>
      <button class="md3-btn-filled" onclick="window.guardarSituacionHabitacion()">
        <span class="material-symbols-outlined" style="font-size:18px;margin-right:4px;">save</span>
        Guardar
      </button>
    `;
  }

  // -----------------------------------------------------------
  // HELPER: Mostrar/ocultar textarea al cambiar radio
  // -----------------------------------------------------------
  window._onHabRadioChange = function () {
    const sel = document.querySelector('input[name="habSituacion"]:checked');
    if (!sel) return;

    // Actualizar estilos visuales de las opciones
    document.querySelectorAll(".hab-status-option").forEach((label) => {
      const inp   = label.querySelector("input");
      const isChecked = inp?.checked;
      const key   = inp?.value === "Limpia" ? "status-limpia"
                  : inp?.value === "Sucia"  ? "status-sucia"
                  : "status-bloq";
      const pal   = STATUS_PALETTE[key];
      label.style.borderColor  = isChecked ? pal.border       : "var(--border-color)";
      label.style.background   = isChecked ? pal.tonal        : "var(--bg-surface)";
      const icon = label.querySelector(".material-symbols-outlined");
      if (icon) {
        icon.style.color = isChecked ? pal.border : "var(--text-muted)";
        icon.style.fontVariationSettings = `'FILL' ${isChecked ? 1 : 0}`;
      }
      const txt = label.querySelectorAll("span")[1];
      if (txt) {
        txt.style.fontWeight = isChecked ? "600" : "400";
        txt.style.color      = isChecked ? pal.border : "var(--text-main)";
      }
    });
  };

  // -----------------------------------------------------------
  // GUARDAR SITUACIÓN → Firestore + Historial
  // -----------------------------------------------------------
  window.guardarSituacionHabitacion = async function () {
    if (!_habitacionActual) return;

    const sel = document.querySelector('input[name="habSituacion"]:checked');
    if (!sel) { mostrarToast("Selecciona una situación."); return; }

    const nuevaSituacion = sel.value;
    const descripcion    = (document.getElementById("habDescripcion")?.value || "").trim();
    const anteriorSit    = _habitacionActual.situacion || "Sin estado";
    const numero         = _habitacionActual.numero;

    // Evitar guardar si no cambió nada
    if (nuevaSituacion === anteriorSit && !descripcion) {
      cerrarModalHabitacion();
      return;
    }

    const btnGuardar = document.querySelector("#modalHabActions .md3-btn-filled");
    if (btnGuardar) { btnGuardar.disabled = true; btnGuardar.textContent = "Guardando..."; }

    try {
      const db     = firebase.firestore();
      const habRef = db.collection("habitaciones").doc(String(numero));

      const ahora   = new Date().toISOString();

      // Entrada de historial — formato estándar
      const entradaHistorial = {
        timestamp:   ahora,
        evento:      "SITUACION_ACTUALIZADA",
        descripcion: `Situación actualizada de "${anteriorSit}" a "${nuevaSituacion}" manualmente en el sistema Callimar.${descripcion ? ` Motivo: ${descripcion}.` : ""}`,
        origen:      "callimar_manual",
      };

      // Datos a actualizar
      const update = {
        situacion:     nuevaSituacion,
        notasBloqueo:  nuevaSituacion === "Bloqueada" ? descripcion : "",
        historial:     firebase.firestore.FieldValue.arrayUnion(entradaHistorial),
      };

      await habRef.set(update, { merge: true });

      // Actualizar datosGlobales localmente para reflejo inmediato
      const idx = datosGlobales.habitaciones.findIndex((h) => h.numero == numero);
      if (idx !== -1) {
        datosGlobales.habitaciones[idx].situacion    = nuevaSituacion;
        datosGlobales.habitaciones[idx].notasBloqueo = update.notasBloqueo;
      }

      // Re-renderizar ambas vistas
      renderizarTablero();
      renderizarRack();

      mostrarToast(`✅ Hab. ${numero} → ${nuevaSituacion}`);
      cerrarModalHabitacion();
    } catch (err) {
      console.error("Error guardando situación:", err);
      mostrarToast("❌ Error al guardar. Revisa la consola.");
      if (btnGuardar) { btnGuardar.disabled = false; btnGuardar.textContent = "Guardar"; }
    }
  };

  // -----------------------------------------------------------
  // HELPER: Busca reserva activa que ocupa la habitación
  // -----------------------------------------------------------
  function _buscarReservaOcupante(numero) {
    if (!datosGlobales?.reservas) return null;
    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);
    return datosGlobales.reservas.find((r) => {
      if (String(r.habitacion) !== String(numero)) return false;
      const estado = (r.estado || "").toUpperCase();
      if (estado === "HOSPEDADO" || estado === "CHECKIN" || estado === "CHECK-IN") return true;
      // Fallback: fechas activas
      try {
        const llegada = parsearFechaSheets(r.llegada);
        const salida  = parsearFechaSheets(r.salida);
        if (llegada && salida) {
          llegada.setHours(0,0,0,0);
          salida.setHours(0,0,0,0);
          return hoy >= llegada && hoy < salida;
        }
      } catch (_) {}
      return false;
    }) || null;
  }

})();
