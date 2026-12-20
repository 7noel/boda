/* ==========================================================================
   Boda Noel & Estefany · 29 · 03 · 2027
   Lógica de la invitación: sobre de portada, cuenta regresiva, galería
   y confirmación de asistencia (RSVP) conectada a Google Apps Script.
   ========================================================================== */

(() => {
  "use strict";

  // -------------------------------------------------------------------------
  // Configuración
  // -------------------------------------------------------------------------
  // =====================  EDITA AQUÍ  ======================================
  //  FOTOS Y CANCIÓN DE LA INVITACIÓN
  //
  //  · fotos.principal : foto grande del inicio. Conviene que sea vertical
  //                      en formato 4:5 (p. ej. 1000 x 1250 px).
  //  · fotos.posicion  : encuadre de la foto principal, "horizontal vertical".
  //                      "50% 45%" = centrada y algo hacia arriba; sube el
  //                      segundo valor (p. ej. "50% 30%") para ver más arriba.
  //  · fotos.galeria   : una ruta por foto, en el orden en que se muestran.
  //                      Puedes poner las que quieras (3, 5, 8...).
  //  · cancion.archivo : MP3 que suena al abrir el sobre ("" = sin música).
  //  · cancion.volumen : de 0 a 1 (0.5 = volumen medio).
  //
  //  Para cambiar una foto lo más fácil es reemplazar el archivo por otro
  //  con el MISMO nombre dentro de assets/fotos (ver LEEME.txt, sección 5).
  // =========================================================================
  const CONFIG = {
    // URL /exec de la implementación de Google Apps Script (mantener la misma).
    scriptUrl: "https://script.google.com/macros/s/AKfycbx0thv7ibU-rfyT4MP_sQ8lzv5t5nWPWn6ElBn9bhs3jmOX8A2bGKLymdSnKGgTVvwK1g/exec",
    // Fecha de la boda (29 de marzo de 2027, 2:00 p. m. hora de Lima, UTC-5).
    fechaBoda: "2027-03-29T14:00:00-05:00",
    // Tiempo máximo de espera para la respuesta de Google Apps Script (ms).
    timeout: 15000,

    fotos: {
      principal: "assets/fotos/principal.jpg",
      posicion: "50% 45%",
      galeria: [
        "assets/fotos/galeria-1.jpg",
        "assets/fotos/galeria-2.jpg",
        "assets/fotos/galeria-3.jpg",
        "assets/fotos/galeria-4.jpg",
        "assets/fotos/galeria-5.jpg",
        "assets/fotos/galeria-6.jpg",
        "assets/fotos/galeria-7.jpg",
        "assets/fotos/galeria-8.jpg"
      ]
    },

    cancion: {
      archivo: "assets/music/cancion.mp3",
      volumen: 0.5
    }
  };

  const sinAnimacion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = (id) => document.getElementById(id);

  // Parámetros de la URL: ?codigo=INV-001&nombre=Rafael
  const params = new URLSearchParams(window.location.search);
  const codigo = (params.get("codigo") || "").trim();
  const nombre = (params.get("nombre") || "").trim();

  // -------------------------------------------------------------------------
  // Saludo personalizado
  // -------------------------------------------------------------------------
  const guestGreeting = $("guestGreeting");
  const rsvpGuest = $("rsvpGuest");
  if (nombre) {
    if (guestGreeting) guestGreeting.textContent = "Querido/a " + nombre + ",";
    if (rsvpGuest) rsvpGuest.textContent = "Invitación preparada para " + nombre;
  }

  // -------------------------------------------------------------------------
  // Portada: abrir el sobre
  // -------------------------------------------------------------------------
  const cover = $("cover");
  const envelope = $("openEnvelope");
  const invitation = $("invitation");
  let portadaAbierta = false;

  function abrirInvitacion() {
    if (portadaAbierta) return;
    portadaAbierta = true;

    // Música: suena a partir del toque en el sello (gesto del usuario, necesario
    // en iPhone / Safari), salvo que el invitado la haya silenciado antes.
    if (audioCancion && musicaActivaGuardada()) reproducirMusica();

    cover.classList.add("unsealing");
    if (invitation) invitation.removeAttribute("aria-hidden");

    window.setTimeout(() => {
      cover.classList.add("open");
      document.body.classList.remove("cover-open");
      window.scrollTo({ top: 0, behavior: "auto" });
    }, sinAnimacion ? 60 : 1900);
  }

  if (cover && envelope && invitation) {
    envelope.addEventListener("click", abrirInvitacion);
    envelope.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        abrirInvitacion();
      }
    });
  }

  // -------------------------------------------------------------------------
  // Música de fondo (CONFIG.cancion)
  // Un solo reproductor en bucle + botón flotante con la nota musical.
  // Se recuerda en el navegador si el invitado la dejó silenciada.
  // -------------------------------------------------------------------------
  const CLAVE_MUSICA = "musica_noel_estefany";
  const archivoCancion = (CONFIG.cancion && CONFIG.cancion.archivo) || "";
  const audioCancion = archivoCancion ? new Audio() : null;
  let botonMusica = null;

  function musicaActivaGuardada() {
    try { return window.localStorage.getItem(CLAVE_MUSICA) !== "off"; }
    catch (e) { return true; }
  }

  function guardarMusicaActiva(activa) {
    try { window.localStorage.setItem(CLAVE_MUSICA, activa ? "on" : "off"); }
    catch (e) { /* sin almacenamiento: no hay nada que recordar */ }
  }

  function actualizarBotonMusica() {
    if (!botonMusica || !audioCancion) return;
    const sonando = !audioCancion.paused && !audioCancion.ended;
    botonMusica.classList.toggle("is-playing", sonando);
    botonMusica.setAttribute("aria-pressed", sonando ? "true" : "false");
    botonMusica.setAttribute("aria-label", sonando ? "Pausar música" : "Reproducir música");
    botonMusica.title = sonando ? "Pausar música" : "Reproducir música";
  }

  function reproducirMusica() {
    if (!audioCancion) return;
    guardarMusicaActiva(true);
    const intento = audioCancion.play();
    // play() devuelve una promesa en los navegadores modernos; si el navegador
    // bloquea la reproducción solo se refleja el estado (botón en pausa).
    if (intento && typeof intento.then === "function") {
      intento.then(actualizarBotonMusica, actualizarBotonMusica);
    } else {
      actualizarBotonMusica();
    }
  }

  function pausarMusica() {
    if (!audioCancion) return;
    audioCancion.pause();
    guardarMusicaActiva(false);
    actualizarBotonMusica();
  }

  function prepararMusica() {
    if (!audioCancion) return;

    const volumen = Number(CONFIG.cancion.volumen);
    audioCancion.preload = "none";
    audioCancion.loop = true;
    audioCancion.volume = isFinite(volumen) ? Math.min(1, Math.max(0, volumen)) : 0.5;
    audioCancion.src = archivoCancion;

    audioCancion.addEventListener("play", actualizarBotonMusica);
    audioCancion.addEventListener("pause", actualizarBotonMusica);
    audioCancion.addEventListener("error", () => {
      actualizarBotonMusica();
      // Si el archivo no existe, se oculta el botón para no dejar un control muerto.
      if (botonMusica) botonMusica.classList.add("is-error");
    });

    botonMusica = document.createElement("button");
    botonMusica.type = "button";
    botonMusica.id = "musicToggle";
    botonMusica.className = "music-toggle";
    botonMusica.innerHTML = '<span class="music-icon" aria-hidden="true">♪</span>';
    botonMusica.setAttribute("aria-label", "Reproducir música");
    botonMusica.setAttribute("aria-pressed", "false");
    botonMusica.addEventListener("click", () => {
      if (audioCancion.paused || audioCancion.ended) reproducirMusica();
      else pausarMusica();
    });
    document.body.appendChild(botonMusica);
    actualizarBotonMusica();
  }
  prepararMusica();

  // -------------------------------------------------------------------------
  // Animación de aparición al hacer scroll
  // -------------------------------------------------------------------------
  const revealEls = Array.from(document.querySelectorAll(".reveal"));
  if (sinAnimacion || !("IntersectionObserver" in window)) {
    revealEls.forEach((el) => el.classList.add("visible"));
  } else {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("visible");
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.13 });
    revealEls.forEach((el) => observer.observe(el));
  }

  // -------------------------------------------------------------------------
  // Cuenta regresiva
  // -------------------------------------------------------------------------
  const fechaBoda = new Date(CONFIG.fechaBoda).getTime();
  const daysEl = $("days");
  const hoursEl = $("hours");
  const minsEl = $("mins");
  const secsEl = $("secs");
  const pad = (n) => String(n).padStart(2, "0");

  function actualizarCuenta() {
    const restante = Math.max(0, fechaBoda - Date.now());
    const totalSegundos = Math.floor(restante / 1000);
    if (daysEl) daysEl.textContent = String(Math.floor(totalSegundos / 86400));
    if (hoursEl) hoursEl.textContent = pad(Math.floor((totalSegundos % 86400) / 3600));
    if (minsEl) minsEl.textContent = pad(Math.floor((totalSegundos % 3600) / 60));
    if (secsEl) secsEl.textContent = pad(totalSegundos % 60);
  }
  actualizarCuenta();
  window.setInterval(actualizarCuenta, 1000);

  // -------------------------------------------------------------------------
  // Fotografías: la foto principal y la galería salen de CONFIG.fotos
  // (el HTML solo tiene los huecos; aquí se rellenan)
  // -------------------------------------------------------------------------
  function aplicarFotos() {
    const fotos = CONFIG.fotos || {};

    // Foto principal del inicio
    const fotoPrincipal = document.querySelector(".hero-photo img.js-photo");
    if (fotoPrincipal && fotos.principal) {
      fotoPrincipal.src = fotos.principal;
      if (fotos.posicion) fotoPrincipal.style.objectPosition = fotos.posicion;
    }

    // Galería: una figura por cada ruta de CONFIG.fotos.galeria
    const galeria = Array.isArray(fotos.galeria) ? fotos.galeria.filter(Boolean) : [];
    const track = $("galleryTrack");
    if (track) {
      track.innerHTML = "";
      galeria.forEach((ruta, i) => {
        const figura = document.createElement("figure");
        figura.className = "gallery-item";

        const img = document.createElement("img");
        img.className = "js-photo";
        img.src = ruta;
        img.alt = "Noel y Estefany · fotografía " + (i + 1);

        const etiqueta = document.createElement("figcaption");
        etiqueta.className = "photo-label";
        etiqueta.textContent = "Fotografía " + (i + 1);

        figura.appendChild(img);
        figura.appendChild(etiqueta);
        track.appendChild(figura);
      });
    }

    // Si no hay fotos en la galería, se oculta toda la sección
    const seccionGaleria = $("galeria");
    if (seccionGaleria && !galeria.length) seccionGaleria.hidden = true;
  }
  aplicarFotos();

  // -------------------------------------------------------------------------
  // Fotografías: marcador cuando una imagen todavía no existe
  // -------------------------------------------------------------------------
  function marcarFotoFaltante(img) {
    const contenedor = img.closest(".hero-photo, .gallery-item");
    if (!contenedor) return;
    contenedor.classList.add("photo-missing");
    img.tabIndex = -1;
    img.removeAttribute("role");
    img.setAttribute("aria-hidden", "true");
  }

  document.querySelectorAll("img.js-photo").forEach((img) => {
    img.addEventListener("error", () => marcarFotoFaltante(img));
    // Si la imagen ya falló antes de cargar este script, lo detectamos aquí.
    if (img.complete && img.naturalWidth === 0) marcarFotoFaltante(img);
  });

  // -------------------------------------------------------------------------
  // Galería: ampliar fotografías cargadas (lightbox)
  // -------------------------------------------------------------------------
  const galleryImgs = Array.from(document.querySelectorAll(".gallery-track img"));
  let lightbox = null;
  let lightboxMostrar = null;

  function fotosCargadas() {
    return galleryImgs.filter((img) => img.complete && img.naturalWidth > 0);
  }

  function asegurarLightbox() {
    if (lightbox) return;

    lightbox = document.createElement("dialog");
    lightbox.className = "lightbox";
    lightbox.innerHTML =
      '<button class="lightbox-close" type="button" aria-label="Cerrar fotografía">×</button>' +
      '<button class="lightbox-prev" type="button" aria-label="Fotografía anterior">‹</button>' +
      '<img alt="">' +
      '<button class="lightbox-next" type="button" aria-label="Fotografía siguiente">›</button>' +
      '<span class="lightbox-count"></span>';
    document.body.appendChild(lightbox);

    const dialogImg = lightbox.querySelector("img");
    const contador = lightbox.querySelector(".lightbox-count");
    let actual = 0;

    lightboxMostrar = (indice) => {
      const fotos = fotosCargadas();
      if (!fotos.length) return;
      actual = ((indice % fotos.length) + fotos.length) % fotos.length;
      dialogImg.src = fotos[actual].src;
      dialogImg.alt = fotos[actual].alt || "";
      contador.textContent = (actual + 1) + " / " + fotos.length;
    };

    lightbox.addEventListener("click", (event) => {
      const target = event.target;
      if (target === lightbox || target.classList.contains("lightbox-close")) lightbox.close();
      if (target.classList.contains("lightbox-prev")) lightboxMostrar(actual - 1);
      if (target.classList.contains("lightbox-next")) lightboxMostrar(actual + 1);
    });
    lightbox.addEventListener("keydown", (event) => {
      if (event.key === "ArrowLeft") lightboxMostrar(actual - 1);
      if (event.key === "ArrowRight") lightboxMostrar(actual + 1);
    });
  }

  function abrirLightbox(img) {
    const indice = fotosCargadas().indexOf(img);
    if (indice === -1) return;
    if (typeof HTMLDialogElement !== "function") return;
    asegurarLightbox();
    lightboxMostrar(indice);
    if (typeof lightbox.showModal === "function") lightbox.showModal();
  }

  galleryImgs.forEach((img, i) => {
    img.tabIndex = 0;
    img.setAttribute("role", "button");
    img.setAttribute("aria-label", "Ampliar fotografía " + (i + 1));
    img.addEventListener("click", () => abrirLightbox(img));
    img.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        abrirLightbox(img);
      }
    });
  });

  // -------------------------------------------------------------------------
  // Aviso emergente (toast)
  // -------------------------------------------------------------------------
  const toast = $("toast");
  let toastTimer = null;
  function mostrarToast(texto) {
    if (!toast) return;
    toast.textContent = texto;
    toast.classList.add("show");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toast.classList.remove("show"), 3200);
  }

  // -------------------------------------------------------------------------
  // Google Apps Script: comunicación por JSONP
  // Los <script> no están sujetos a CORS, así que podemos leer la respuesta
  // de Apps Script aunque esté en otro dominio.
  // -------------------------------------------------------------------------
  function llamarAppsScript(parametros) {
    return new Promise((resolve, reject) => {
      const callbackName = "gasCallback_" + Date.now() + "_" + Math.floor(Math.random() * 100000);
      const script = document.createElement("script");
      let timer = null;

      function limpiar() {
        if (timer) window.clearTimeout(timer);
        script.remove();
        try { delete window[callbackName]; } catch (e) { window[callbackName] = undefined; }
      }

      timer = window.setTimeout(() => {
        limpiar();
        reject(new Error("Tiempo de espera agotado"));
      }, CONFIG.timeout);

      window[callbackName] = (respuesta) => {
        limpiar();
        resolve(respuesta);
      };

      script.onerror = () => {
        limpiar();
        reject(new Error("No se pudo conectar con Google Apps Script"));
      };

      const url = new URL(CONFIG.scriptUrl);
      Object.keys(parametros).forEach((clave) => {
        const valor = parametros[clave];
        url.searchParams.set(clave, valor == null ? "" : String(valor));
      });
      url.searchParams.set("callback", callbackName);
      script.src = url.toString();
      document.body.appendChild(script);
    });
  }

  // -------------------------------------------------------------------------
  // Confirmación de asistencia (RSVP)
  // -------------------------------------------------------------------------
  const confirmButton = $("confirmButton");
  const rsvpMensaje = $("rsvpMensaje");
  const rsvpFallback = $("rsvpFallback");
  const rsvpFallbackLink = $("rsvpFallbackLink");
  const radios = Array.from(document.querySelectorAll('input[name="confirmacion"]'));
  const radioCards = Array.from(document.querySelectorAll(".radio-card"));

  const STORAGE_PREFIX = "rsvp_noel_estefany_";
  const storageKey = codigo ? STORAGE_PREFIX + codigo : "";
  const BOTON_TEXTO = confirmButton ? confirmButton.textContent : "Confirmar asistencia";
  let enviando = false;

  function enlaceFormularioGoogle() {
    const url = new URL(CONFIG.scriptUrl);
    if (codigo) url.searchParams.set("codigo", codigo);
    if (nombre) url.searchParams.set("nombre", nombre);
    return url.toString();
  }

  function guardarRespuestaLocal(confirmacion) {
    if (!storageKey) return;
    try { window.localStorage.setItem(storageKey, confirmacion); } catch (e) { /* sin almacenamiento */ }
  }

  function leerRespuestaLocal() {
    if (!storageKey) return "";
    try { return window.localStorage.getItem(storageKey) || ""; } catch (e) { return ""; }
  }

  function borrarRespuestaLocal() {
    if (!storageKey) return;
    try { window.localStorage.removeItem(storageKey); } catch (e) { /* sin almacenamiento */ }
  }

  function marcarRadio(valor) {
    radios.forEach((radio) => { radio.checked = radio.value === valor; });
  }

  function mostrarConfirmado(confirmacion, mensaje) {
    if (confirmacion) marcarRadio(confirmacion);
    radios.forEach((radio) => { radio.disabled = true; });
    radioCards.forEach((card) => card.classList.add("disabled"));
    if (confirmButton) {
      confirmButton.disabled = true;
      confirmButton.textContent = "Confirmación registrada ✓";
    }
    if (rsvpMensaje) {
      rsvpMensaje.textContent = mensaje;
      rsvpMensaje.className = "rsvp-mensaje success";
    }
    if (rsvpFallback) rsvpFallback.hidden = true;
  }

  function mostrarError(mensaje) {
    if (!rsvpMensaje) return;
    rsvpMensaje.textContent = mensaje;
    rsvpMensaje.className = "rsvp-mensaje error";
  }

  // Se activa cuando el formulario no debe usarse (sin código o código inexistente).
  let formularioBloqueado = false;

  function reiniciarFormulario() {
    if (formularioBloqueado) return;
    radios.forEach((radio) => { radio.disabled = false; });
    radioCards.forEach((card) => card.classList.remove("disabled"));
    if (confirmButton) {
      confirmButton.disabled = false;
      confirmButton.textContent = BOTON_TEXTO;
    }
    if (rsvpMensaje) {
      rsvpMensaje.textContent = "";
      rsvpMensaje.className = "rsvp-mensaje";
    }
  }

  function estadoInicial() {
    if (!confirmButton) return;

    // Sin código personal no se puede confirmar.
    if (!codigo) {
      formularioBloqueado = true;
      radios.forEach((radio) => { radio.disabled = true; });
      radioCards.forEach((card) => card.classList.add("disabled"));
      confirmButton.disabled = true;
      mostrarError("Esta invitación no contiene un código personal. Abre el enlace que te enviamos por WhatsApp para confirmar tu asistencia.");
      return;
    }

    if (rsvpFallbackLink) rsvpFallbackLink.href = enlaceFormularioGoogle();

    // Si ya respondió en este dispositivo, lo mostramos de inmediato.
    const guardada = leerRespuestaLocal();
    if (guardada) {
      mostrarConfirmado(guardada, "Ya registramos tu respuesta: " + guardada + ". ¡Gracias!");
    }

    // Consultamos al servidor si ya hay una respuesta (si falla, se ignora).
    llamarAppsScript({ accion: "estado", codigo: codigo })
      .then((respuesta) => {
        if (!respuesta) return;

        // Código que no existe en la hoja "Invitados": bloqueamos el formulario.
        if (!respuesta.exito) {
          if (/no válido/i.test(respuesta.mensaje || "")) {
            formularioBloqueado = true;
            radios.forEach((radio) => { radio.disabled = true; });
            radioCards.forEach((card) => card.classList.add("disabled"));
            if (confirmButton) confirmButton.disabled = true;
            mostrarError(respuesta.mensaje);
          }
          return;
        }

        if (respuesta.respondido) {
          guardarRespuestaLocal(respuesta.confirmacion);
          mostrarConfirmado(respuesta.confirmacion, "Ya registramos tu respuesta: " + respuesta.confirmacion + ". ¡Gracias!");
          return;
        }

        // El servidor es la fuente de verdad: si sigue pendiente, reactivamos el
        // formulario (por si quedó una respuesta vieja guardada en este dispositivo).
        if (guardada) {
          borrarRespuestaLocal();
          reiniciarFormulario();
        }
      })
      .catch(() => { /* sin conexión o sin soporte: se validará al confirmar */ });
  }

  estadoInicial();

  if (confirmButton) {
    confirmButton.addEventListener("click", async () => {
      if (enviando) return;

      const seleccionado = radios.find((radio) => radio.checked);
      if (!seleccionado) {
        mostrarError("Por favor, elige una opción.");
        return;
      }

      enviando = true;
      confirmButton.disabled = true;
      confirmButton.textContent = "Enviando...";
      if (rsvpMensaje) { rsvpMensaje.textContent = ""; rsvpMensaje.className = "rsvp-mensaje"; }
      if (rsvpFallback) rsvpFallback.hidden = true;

      try {
        const respuesta = await llamarAppsScript({
          accion: "confirmar",
          codigo: codigo,
          nombre: nombre,
          confirmacion: seleccionado.value
        });

        if (respuesta && respuesta.exito) {
          guardarRespuestaLocal(seleccionado.value);
          mostrarConfirmado(seleccionado.value, respuesta.mensaje || "¡Gracias! Tu confirmación ha sido registrada. 🤍");
          mostrarToast("¡Gracias! Tu confirmación fue registrada 🤍");
          return;
        }

        // Si el servidor indica que ya había una respuesta, bloqueamos el formulario.
        // Consultamos el estado para mostrar la respuesta que quedó guardada.
        if (respuesta && !respuesta.exito && /ya registramos/i.test(respuesta.mensaje || "")) {
          let valorGuardado = seleccionado.value;
          try {
            const estado = await llamarAppsScript({ accion: "estado", codigo: codigo });
            if (estado && estado.exito && estado.confirmacion) valorGuardado = estado.confirmacion;
          } catch (error) { /* se usa el valor seleccionado */ }
          guardarRespuestaLocal(valorGuardado);
          mostrarConfirmado(valorGuardado, respuesta.mensaje);
          return;
        }

        mostrarError((respuesta && respuesta.mensaje) || "No pudimos registrar tu respuesta. Inténtalo de nuevo.");
        confirmButton.disabled = false;
        confirmButton.textContent = BOTON_TEXTO;
      } catch (error) {
        mostrarError("No pudimos conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.");
        if (rsvpFallback) rsvpFallback.hidden = false;
        confirmButton.disabled = false;
        confirmButton.textContent = BOTON_TEXTO;
      } finally {
        enviando = false;
      }
    });
  }
})();
