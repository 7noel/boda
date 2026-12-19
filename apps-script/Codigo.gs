/**
 * ============================================================================
 * CÓDIGO DE GOOGLE APPS SCRIPT — CONFIRMACIÓN DE ASISTENCIA
 * Boda Noel & Estefany · 29 · 03 · 2027
 * ============================================================================
 * Este archivo se pega en el editor de Apps Script (archivo "Código.gs").
 * El archivo HTML "Formulario.html" se mantiene igual y funciona como
 * respaldo (formulario alojado en Google).
 * ============================================================================
 */

/**
 * Punto de entrada de la aplicación web (peticiones GET).
 * Sirve dos cosas:
 *  1) La API que consume la invitación publicada en GitHub Pages (JSONP/JSON).
 *  2) El formulario alojado en Google (respaldo), como hasta ahora.
 * @param {Object} e - Objeto con los parámetros de la URL (e.parameter).
 */
function doGet(e) {
  const params = (e && e.parameter) || {};

  // --- API para la invitación de GitHub Pages --------------------------------

  // Confirmar asistencia: /exec?accion=confirmar&codigo=...&confirmacion=...&callback=fn
  if (params.accion === 'confirmar') {
    const respuesta = guardarRespuesta({
      codigo: params.codigo || '',
      nombre: params.nombre || '',
      confirmacion: params.confirmacion || ''
    });
    return responder(respuesta, params.callback);
  }

  // Consultar si un código ya respondió: /exec?accion=estado&codigo=...&callback=fn
  if (params.accion === 'estado') {
    const respuesta = consultarEstado(params.codigo || '');
    return responder(respuesta, params.callback);
  }

  // --- Formulario alojado en Google (respaldo) -------------------------------

  const template = HtmlService.createTemplateFromFile('Formulario');
  template.codigo = params.codigo || '';
  template.nombre = params.nombre || '';

  return template.evaluate()
    .setTitle('Confirmación de Asistencia - Boda Noel & Estefany')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/**
 * Punto de entrada para peticiones POST con cuerpo JSON.
 * Ejemplo de cuerpo: {"codigo":"INV-001","nombre":"Rafael","confirmacion":"Sí"}
 * @param {Object} e - Evento con e.postData.contents.
 */
function doPost(e) {
  let datos = {};
  try {
    datos = JSON.parse((e && e.postData && e.postData.contents) || '{}');
  } catch (error) {
    datos = {};
  }

  const respuesta = guardarRespuesta({
    codigo: datos.codigo || '',
    nombre: datos.nombre || '',
    confirmacion: datos.confirmacion || ''
  });

  return responder(respuesta, '');
}

/**
 * Devuelve una respuesta como JSONP (si llega un callback válido) o como JSON.
 * El JSONP permite que la página de GitHub Pages lea la respuesta sin
 * problemas de CORS.
 * @param {Object} respuesta - Objeto a enviar.
 * @param {string} callback - Nombre de la función JavaScript (opcional).
 */
function responder(respuesta, callback) {
  const json = JSON.stringify(respuesta);

  // Solo se aceptan nombres de función seguros (letras, números, _ y $).
  if (callback && /^[A-Za-z_$][\w$]*$/.test(callback)) {
    return ContentService
      .createTextOutput(callback + '(' + json + ');')
      .setMimeType(ContentService.MimeType.JAVASCRIPT);
  }

  return ContentService
    .createTextOutput(json)
    .setMimeType(ContentService.MimeType.JSON);
}

/**
 * Consulta el estado de un invitado: si aún está pendiente o si ya respondió.
 * @param {string} codigo - Código de invitación (columna A).
 * @returns {Object} { exito, respondido, confirmacion, mensaje }
 */
function consultarEstado(codigo) {
  const codigoLimpio = String(codigo || '').trim();
  if (!codigoLimpio) {
    return { exito: false, mensaje: 'Código de invitación no válido.' };
  }

  const hojaInvitados = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Invitados');
  const datosInvitados = hojaInvitados.getDataRange().getValues();
  const filaEncontrada = datosInvitados.findIndex(function (fila) {
    return String(fila[0]).trim() === codigoLimpio;
  });

  if (filaEncontrada === -1) {
    return { exito: false, mensaje: 'Código de invitación no válido.' };
  }

  // La fila en la hoja es el índice + 1 (porque las hojas empiezan en 1).
  const numeroFila = filaEncontrada + 1;
  const confirmacion = String(hojaInvitados.getRange(numeroFila, 5).getValue()).trim();

  if (!confirmacion || confirmacion === 'Pendiente') {
    return { exito: true, respondido: false, confirmacion: '', mensaje: 'Pendiente de confirmar.' };
  }

  return { exito: true, respondido: true, confirmacion: confirmacion, mensaje: 'Ya registramos tu respuesta.' };
}

/**
 * Función de servidor que recibe los datos del formulario y los guarda en la hoja.
 * La usan tanto el formulario alojado en Google (google.script.run) como la
 * invitación de GitHub Pages (JSONP).
 * @param {Object} formData - { codigo, nombre, confirmacion }
 * @returns {Object} { exito, mensaje }
 */
function guardarRespuesta(formData) {
  const datos = formData || {};
  const codigo = String(datos.codigo || '').trim();
  const confirmacion = normalizarConfirmacion(datos.confirmacion);

  if (!codigo) {
    return { exito: false, mensaje: 'Código de invitación no válido.' };
  }
  if (!confirmacion) {
    return { exito: false, mensaje: 'Por favor, elige una opción.' };
  }

  const hojaInvitados = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Invitados');

  // Validación en el servidor: buscamos el código en la columna A.
  const datosInvitados = hojaInvitados.getDataRange().getValues();
  const filaEncontrada = datosInvitados.findIndex(function (fila) {
    return String(fila[0]).trim() === codigo;
  });

  if (filaEncontrada === -1) {
    return { exito: false, mensaje: 'Código de invitación no válido.' };
  }

  // La fila en la hoja es el índice + 1 (porque las hojas empiezan en 1).
  const numeroFila = filaEncontrada + 1;

  // Columna E (5): Confirmación. Vacía o "Pendiente" = todavía no responde.
  const respuestaExistente = String(hojaInvitados.getRange(numeroFila, 5).getValue()).trim();
  if (respuestaExistente && respuestaExistente !== 'Pendiente') {
    return { exito: false, mensaje: 'Ya registramos tu respuesta. ¡Gracias!' };
  }

  // Guardamos los datos:
  // Columna E (5): Confirmación ("Sí" o "No")
  hojaInvitados.getRange(numeroFila, 5).setValue(confirmacion);
  // Columna G (7): Fecha de respuesta (fecha y hora actual)
  hojaInvitados.getRange(numeroFila, 7).setValue(new Date());

  return { exito: true, mensaje: '¡Gracias! Tu confirmación ha sido registrada. 🤍' };
}

/**
 * Normaliza la confirmación: acepta "Sí", "Si", "No" (con o sin tilde,
 * mayúsculas o minúsculas) y devuelve "Sí", "No" o "" si no es válida.
 * @param {string} valor
 * @returns {string}
 */
function normalizarConfirmacion(valor) {
  const texto = String(valor || '').trim().toLowerCase();
  if (texto === 'sí' || texto === 'si') return 'Sí';
  if (texto === 'no') return 'No';
  return '';
}
