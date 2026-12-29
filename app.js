"use strict";

const form = document.querySelector("#consent-form");
const arrivalAt = document.querySelector("#arrival-at");
const signaturePad = document.querySelector("#signature-pad");
const signatureContext = signaturePad.getContext("2d");
const clearSignatureButton = document.querySelector("#clear-signature");
const signatureStatus = document.querySelector("#signature-status");
const signatureError = document.querySelector("#signature-error");
const submitStatus = document.querySelector("#submit-status");
const connectionStatus = document.querySelector("#connection-status");
const submitButton = form.querySelector('button[type="submit"]');
const healthOptions = document.querySelector("#health-options");
const healthError = document.querySelector("#health-error");
const serviceOptions = document.querySelector("#service-options");
const serviceError = document.querySelector("#service-error");
const healthNone = document.querySelector("#health-none");
const teamLoginEmail = document.querySelector("#team-login-email");
const teamLoginPassword = document.querySelector("#team-login-password");
const teamAuthControls = document.querySelector("#team-auth-controls");
const unlockTeamFieldsButton = document.querySelector("#unlock-team-fields");
const lockTeamFieldsButton = document.querySelector("#lock-team-fields");
const teamAuthStatus = document.querySelector("#team-auth-status");
const teamFieldsError = document.querySelector("#team-fields-error");
const agreedPriceInput = form.querySelector('[name="agreedPrice"]');
const intakeConditionInput = form.querySelector('[name="intakeCondition"]');
let hasSignature = false;
let drawing = false;
let supabaseClient = null;
let isSubmitting = false;
let teamFieldsUnlocked = false;
let teamFieldsVerified = false;

function showConnectionError(message) {
  connectionStatus.textContent = message;
  connectionStatus.hidden = false;
}

function createSupabaseClient() {
  const config = window.KAHU_SUPABASE_CONFIG;
  const hasConfiguration = config
    && config.url
    && config.publicKey
    && !config.url.startsWith("PEGA_AQUI_")
    && !config.publicKey.startsWith("PEGA_AQUI_");

  if (!hasConfiguration) {
    showConnectionError("Falta configurar la URL del proyecto y su clave pública en supabase-config.js. No se puede guardar todavía.");
    return null;
  }

  if (!window.supabase || typeof window.supabase.createClient !== "function") {
    showConnectionError("No se pudo cargar la conexión con Supabase. Revisa tu conexión a internet e inténtalo más tarde.");
    return null;
  }

  try {
    return window.supabase.createClient(config.url, config.publicKey, {
      auth: { persistSession: false }
    });
  } catch (error) {
    console.error("No se pudo inicializar Supabase.", error);
    showConnectionError("La configuración de Supabase no es válida. Revisa la URL y la clave pública.");
    return null;
  }
}

function setCurrentArrivalTime() {
  const now = new Date();
  const localDate = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
  arrivalAt.value = localDate.toISOString().slice(0, 16);
}

function resizeSignaturePad() {
  const savedSignature = hasSignature ? signaturePad.toDataURL() : null;
  const pixelRatio = Math.max(window.devicePixelRatio || 1, 1);
  const bounds = signaturePad.getBoundingClientRect();
  signaturePad.width = Math.round(bounds.width * pixelRatio);
  signaturePad.height = Math.round(bounds.height * pixelRatio);
  signatureContext.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  signatureContext.lineWidth = 2.5;
  signatureContext.lineCap = "round";
  signatureContext.lineJoin = "round";
  signatureContext.strokeStyle = "#111";

  if (savedSignature) {
    const image = new Image();
    image.onload = () => signatureContext.drawImage(image, 0, 0, bounds.width, bounds.height);
    image.src = savedSignature;
  }
}

function pointerPosition(event) {
  const bounds = signaturePad.getBoundingClientRect();
  return {
    x: event.clientX - bounds.left,
    y: event.clientY - bounds.top
  };
}

signaturePad.addEventListener("pointerdown", (event) => {
  event.preventDefault();
  drawing = true;
  signaturePad.setPointerCapture(event.pointerId);
  const point = pointerPosition(event);
  signatureContext.beginPath();
  signatureContext.moveTo(point.x, point.y);
  signatureContext.lineTo(point.x + 0.1, point.y + 0.1);
  signatureContext.stroke();
  hasSignature = true;
  signatureStatus.textContent = "Firma lista";
  signatureError.textContent = "";
});

signaturePad.addEventListener("pointermove", (event) => {
  if (!drawing) return;
  event.preventDefault();
  const point = pointerPosition(event);
  signatureContext.lineTo(point.x, point.y);
  signatureContext.stroke();
});

function finishSignature() {
  drawing = false;
}

signaturePad.addEventListener("pointerup", finishSignature);
signaturePad.addEventListener("pointercancel", finishSignature);

clearSignatureButton.addEventListener("click", () => {
  signatureContext.clearRect(0, 0, signaturePad.width, signaturePad.height);
  hasSignature = false;
  signatureStatus.textContent = "Firma pendiente";
  signatureError.textContent = "";
});

healthNone.addEventListener("change", () => {
  if (!healthNone.checked) return;
  healthOptions.querySelectorAll('input[name="health"]:not(#health-none)').forEach((checkbox) => {
    checkbox.checked = false;
  });
  healthError.textContent = "";
});

healthOptions.querySelectorAll('input[name="health"]:not(#health-none)').forEach((checkbox) => {
  checkbox.addEventListener("change", () => {
    if (checkbox.checked) healthNone.checked = false;
    healthError.textContent = "";
  });
});

healthOptions.addEventListener("change", () => {
  healthError.textContent = "";
});

serviceOptions.addEventListener("change", () => {
  serviceError.textContent = "";
});

unlockTeamFieldsButton.addEventListener("click", async () => {
  teamAuthStatus.textContent = "";
  teamFieldsError.textContent = "";
  if (!supabaseClient) {
    teamAuthStatus.textContent = "La conexión con Supabase no está lista. Avísale al administrador.";
    return;
  }

  const email = teamLoginEmail.value.trim();
  const password = teamLoginPassword.value;
  if (!email || !teamLoginEmail.checkValidity() || !password) {
    teamAuthStatus.textContent = "Ingresa el correo y la contraseña de una cuenta autorizada del equipo.";
    if (!email || !teamLoginEmail.checkValidity()) teamLoginEmail.focus();
    else teamLoginPassword.focus();
    return;
  }

  unlockTeamFieldsButton.disabled = true;
  unlockTeamFieldsButton.textContent = "Verificando…";
  try {
    const { data, error } = await supabaseClient.auth.signInWithPassword({ email, password });
    if (error || !data.session) {
      console.error("No se pudo autenticar al equipo para completar el consentimiento.", error);
      teamAuthStatus.textContent = "No se pudo iniciar sesión. Revisa las credenciales o consulta al administrador.";
      return;
    }

    teamFieldsUnlocked = true;
    teamFieldsVerified = false;
    agreedPriceInput.readOnly = false;
    intakeConditionInput.readOnly = false;
    teamAuthControls.hidden = true;
    lockTeamFieldsButton.hidden = false;
    teamAuthStatus.textContent = "Equipo autenticado. Completa ambos datos y luego bloquéalos antes de continuar.";
    agreedPriceInput.focus();
  } catch (error) {
    console.error("Falló el inicio de sesión del equipo.", error);
    teamAuthStatus.textContent = "No se pudo iniciar sesión por un problema de conexión. Inténtalo de nuevo.";
  } finally {
    unlockTeamFieldsButton.disabled = false;
    unlockTeamFieldsButton.textContent = "Iniciar sesión para completar";
  }
});

lockTeamFieldsButton.addEventListener("click", async () => {
  teamAuthStatus.textContent = "";
  teamFieldsError.textContent = "";
  const missingField = !agreedPriceInput.value.trim()
    ? agreedPriceInput
    : !intakeConditionInput.value.trim()
      ? intakeConditionInput
      : null;
  if (missingField) {
    teamFieldsError.textContent = "El equipo debe completar el valor y el estado de ingreso antes de bloquearlos.";
    missingField.focus();
    return;
  }

  lockTeamFieldsButton.disabled = true;
  try {
    const { error } = await supabaseClient.auth.signOut();
    if (error) {
      console.error("No se pudo cerrar la sesión del equipo.", error);
      teamAuthStatus.textContent = "No se pudo cerrar la sesión. Los campos siguen desbloqueados; inténtalo de nuevo.";
      return;
    }

    teamFieldsUnlocked = false;
    teamFieldsVerified = true;
    agreedPriceInput.readOnly = true;
    intakeConditionInput.readOnly = true;
    teamLoginPassword.value = "";
    lockTeamFieldsButton.hidden = true;
    teamAuthControls.hidden = true;
    teamAuthStatus.textContent = "Datos del equipo bloqueados. El tutor puede completar y firmar el consentimiento.";
  } catch (error) {
    console.error("Falló el cierre de sesión del equipo.", error);
    teamAuthStatus.textContent = "No se pudo cerrar la sesión. Los campos siguen desbloqueados; inténtalo de nuevo.";
  } finally {
    lockTeamFieldsButton.disabled = false;
  }
});

function validateCheckboxGroup(container, errorElement, message) {
  const isSelected = Array.from(container.querySelectorAll('input[type="checkbox"]'))
    .some((checkbox) => checkbox.checked);
  errorElement.textContent = isSelected ? "" : message;
  return isSelected;
}

function promptTeamLogin() {
  if (teamFieldsUnlocked || !teamAuthControls.hidden) return;
  teamAuthControls.hidden = false;
  teamAuthStatus.textContent = "Inicia sesión con una cuenta autorizada del equipo para editar estos campos.";
  teamAuthControls.scrollIntoView({ behavior: "smooth", block: "center" });
  teamLoginEmail.focus({ preventScroll: true });
}

agreedPriceInput.addEventListener("focus", promptTeamLogin);
intakeConditionInput.addEventListener("focus", promptTeamLogin);

function formValue(name) {
  return new FormData(form).get(name);
}

function createConsentRecord() {
  return {
    tutor: formValue("guardianName").trim(),
    mascota: formValue("petName").trim(),
    telefono: formValue("guardianPhone").trim(),
    datos: {
      fecha_hora_ingreso: new Date(formValue("arrivalAt")).toISOString(),
      fecha_hora_firma: new Date().toISOString(),
      hora_estimada_entrega: formValue("estimatedPickup"),
      nombre_firmante: formValue("signerName").trim(),
      cedula: formValue("guardianId").trim(),
      direccion: formValue("guardianAddress").trim(),
      contacto_alterno: {
        nombre: formValue("alternateName").trim(),
        telefono: formValue("alternatePhone").trim()
      },
      especie: formValue("species"),
      raza: formValue("breed").trim(),
      sexo: formValue("sex"),
      edad: formValue("age").trim(),
      peso_kg: Number(formValue("weightKg")),
      vacunas_al_dia: formValue("vaccinesCurrent") === "Sí",
      salud: new FormData(form).getAll("health"),
      detalles_salud: formValue("healthDetails").trim(),
      medicamentos: formValue("medications").trim(),
      servicios: new FormData(form).getAll("services"),
      otro_servicio: formValue("otherService").trim(),
      indicaciones_corte: formValue("groomingInstructions").trim(),
      valor_acordado_cop: Number(formValue("agreedPrice")),
      estado_ingreso: formValue("intakeCondition").trim(),
      objetos: formValue("belongings").trim(),
      declaraciones: new FormData(form).getAll("declaration"),
      autorizacion_urgencia: formValue("emergencyChoice"),
      acepta_fotos_videos: true,
      acepta_uso_datos: true,
      promociones_whatsapp: formValue("whatsappPromotions") === "Sí",
      acepta_terminos: true
    },
    firma: signaturePad.toDataURL("image/png"),
    version_texto: "1.0"
  };
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (isSubmitting) return;
  submitStatus.textContent = "";
  signatureError.textContent = "";

  const healthIsValid = validateCheckboxGroup(
    healthOptions,
    healthError,
    "Selecciona una opción de salud o “Ninguna”."
  );
  const serviceIsValid = validateCheckboxGroup(
    serviceOptions,
    serviceError,
    "Selecciona al menos un servicio."
  );
  const teamFieldsAreValid = teamFieldsVerified;
  const signatureIsValid = hasSignature;

  teamFieldsError.textContent = teamFieldsAreValid
    ? ""
    : teamFieldsUnlocked
      ? "El equipo debe completar y bloquear estos datos antes de que el tutor firme."
      : "El equipo debe iniciar sesión, completar estos datos y bloquearlos antes de la firma.";

  if (!signatureIsValid) {
    signatureError.textContent = "Por favor, dibuja la firma antes de enviar.";
  }

  const formIsValid = form.reportValidity();
  if (!formIsValid || !healthIsValid || !serviceIsValid || !teamFieldsAreValid || !signatureIsValid) {
    submitStatus.textContent = "No se envió. Revisa los campos obligatorios y completa las opciones marcadas.";
    if (!formIsValid) {
      const firstInvalid = form.querySelector(":invalid");
      if (firstInvalid) firstInvalid.focus();
      return;
    }

    const firstCustomError = !healthIsValid
      ? healthError
      : !serviceIsValid
        ? serviceError
        : !teamFieldsAreValid
          ? teamFieldsError
          : signatureError;
    firstCustomError.scrollIntoView({ behavior: "smooth", block: "center" });
    return;
  }

  submitStatus.textContent = "";
  if (!supabaseClient) {
    showConnectionError("No se puede guardar porque la conexión con Supabase no está lista. Avísale al equipo de Kahu Vet.");
    return;
  }

  isSubmitting = true;
  submitButton.disabled = true;
  submitButton.textContent = "Guardando consentimiento…";

  try {
    const { error } = await supabaseClient
      .from("consentimientos")
      .insert(createConsentRecord());

    if (error) {
      console.error("Supabase rechazó el consentimiento.", error);
      submitStatus.textContent = "No se pudo guardar el consentimiento. Revisa la conexión y avisa al equipo de Kahu Vet.";
      isSubmitting = false;
      submitButton.disabled = false;
      submitButton.textContent = "Enviar consentimiento";
      return;
    }

    submitStatus.textContent = "Consentimiento guardado correctamente. Puedes avisar al equipo de Kahu Vet.";
    submitButton.textContent = "Consentimiento guardado";
    form.querySelectorAll("input, select, textarea, button").forEach((field) => {
      field.disabled = true;
    });
  } catch (error) {
    console.error("No se pudo confirmar el guardado del consentimiento.", error);
    submitStatus.textContent = "No se pudo confirmar el guardado. No vuelvas a enviarlo todavía; avisa al equipo de Kahu Vet para verificarlo.";
    isSubmitting = false;
    submitButton.disabled = false;
    submitButton.textContent = "Enviar consentimiento";
  }
});

supabaseClient = createSupabaseClient();
setCurrentArrivalTime();
resizeSignaturePad();
window.addEventListener("resize", resizeSignaturePad);
