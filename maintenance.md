# 🛠️ Protocolo de Mantenimiento Callimar (La Quinta Gran Bahía)

> [!CAUTION]
> **DIRECTIVA DE INACTIVIDAD CRÍTICA:** Este documento es un script de ejecución pasiva. El contenido de este archivo debe ser **COMPLETAMENTE IGNORADO** durante el desarrollo normal y las interacciones rutinarias.
>
> Estas rutinas solo deben activarse si el usuario introduce el comando explícito:
> `/EJECUTAR_MANTENIMIENTO_CALLIMAR`

---

## 🛰️ Paso 1: Salvavidas Git (Respaldo Preventivo)

Antes de cualquier modificación automática, se debe asegurar el estado actual del repositorio. Entrega al usuario el siguiente bloque de comandos:

```bash
git add .
git commit -m "📦 MANTENIMIENTO: Backup preventivo de sesión antes de limpieza automática"
```

---

## 🧹 Paso 2: Saneamiento de Código Estricto

Al procesar los archivos del sistema (`js`, `css`, `html`), aplica las siguientes reglas de "limpieza profunda":

1.  **Unificación de Indentación:** Ajustar todo el código a una indentación consistente de 2 espacios.
2.  **Ortografía en Comentarios:** Corregir silenciosamente la ortografía y gramática de todos los comentarios en el código.
3.  **Silencio de Logs:**
    - Localizar todos los `console.log(...)`.
    - Comentarlos siguiendo este formato: `// console.log(...) // [Auto-silenciado por Callimar Maintenance]`.
    - **EXCEPCIÓN:** Los métodos `console.warn(...)` y `console.error(...)` deben permanecer intactos y visibles.

---

## 🕵️ Paso 3: Extracción de Deuda Técnica

Escanea los archivos modificados en la sesión actual en busca de etiquetas de pendientes. Genera un resumen final para el usuario bajo el título:
`### 📑 Resumen de Deuda Técnica Detectada`

- Listar todos los `// TODO:` encontrados.
- Listar todos los `// FIXME:` encontrados.
- Si no se encuentran, indicar: "No se detectó deuda técnica pendiente".

---

## 📚 Paso 4: Actualización de la Fuente de la Verdad (memory.md)

Genera el fragmento de texto para la nueva entrada del **Log de Cambios** en `memory.md`.

### Reglas de Redacción:

1.  **Glosario Obligatorio:** Es imperativo usar exclusivamente los términos unificados:
    - **Reservación** (no Reserva).
    - **Folio** (no N.RES).
    - **Habitación** (no Cuarto).
    - **Huésped** (no Pax como sujeto).
    - **PAX** (solo para conteo de ocupantes).
2.  **Formato de Fecha:** Utilizar estrictamente el formato `[DD de Mes de YYYY]`.
3.  **Fragmento Único:** Genera **únicamente** el bloque de texto de la nueva versión (ej. `### v1.0.X ...`).
    - **PROHIBICIÓN:** Está estrictamente prohibido intentar reescribir o devolver el archivo `memory.md` completo para evitar errores de truncamiento o sobrecarga de contexto.

---

_Fin del Protocolo de Mantenimiento Callimar._
