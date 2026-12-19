(() => {
  const params = new URLSearchParams(window.location.search);
  const codigo = params.get("codigo") || "";
  const nombre = params.get("nombre") || "";
  const nombreLimpio = nombre.trim();

  const saludo = document.getElementById("guestGreeting");
  const rsvpGuest = document.getElementById("rsvpGuest");
  if (nombreLimpio) {
    saludo.textContent = `Querido/a ${nombreLimpio}, nos alegrará muchísimo compartir este día contigo.`;
    rsvpGuest.textContent = `Esta invitación está preparada para ${nombreLimpio}.`;
  }

  document.getElementById("openInvitation").addEventListener("click", () => {
    document.getElementById("envelopeScreen").classList.add("is-hidden");
    const invitation = document.getElementById("invitation");
    invitation.classList.remove("is-hidden");
    window.scrollTo({ top: 0, behavior: "smooth" });
  });

  const confirmButton = document.getElementById("confirmButton");
  const rsvpNote = document.getElementById("rsvpNote");
  const formularioBase = "https://script.google.com/macros/s/AKfycbx0thv7ibU-rfyT4MP_sQ8lzv5t5nWPWn6ElBn9bhs3jmOX8A2bGKLymdSnKGgTVvwK1g/exec";

  confirmButton.addEventListener("click", () => {
    if (!codigo) {
      rsvpNote.textContent = "Esta invitación no contiene un código personal. Por favor, solicita el enlace que te corresponde.";
      return;
    }
    const destino = new URL(formularioBase);
    destino.searchParams.set("codigo", codigo);
    if (nombreLimpio) destino.searchParams.set("nombre", nombreLimpio);
    window.location.href = destino.toString();
  });
})();