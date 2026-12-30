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
const speciesSelect = form.querySelector('[name="species"]');
const breedSelect = document.querySelector("#breed-select");
const vaccinesWarning = document.querySelector("#vaccines-warning");
const teamEditDialog = document.querySelector("#team-edit-dialog");
const teamLoginEmail = document.querySelector("#team-login-email");
const teamLoginPassword = document.querySelector("#team-login-password");
const teamLoginView = document.querySelector("#team-login-view");
const teamLoginButton = document.querySelector("#team-login-button");
const teamEditView = document.querySelector("#team-edit-view");
const teamEditPrice = document.querySelector("#team-edit-price");
const teamEditCondition = document.querySelector("#team-edit-condition");
const saveTeamFieldsButton = document.querySelector("#save-team-fields");
const closeTeamDialogButton = document.querySelector("#close-team-dialog");
const teamDialogStatus = document.querySelector("#team-dialog-status");
const teamFieldTriggers = document.querySelectorAll(".team-field-trigger");
const agreedPriceInput = form.querySelector('[name="agreedPrice"]');
const intakeConditionInput = form.querySelector('[name="intakeCondition"]');
let hasSignature = false;
let drawing = false;
let supabaseClient = null;
let isSubmitting = false;
let teamDialogLoggedIn = false;

const breedOptions = {
  Canino: [
    "Mestizo", "Affenpinscher", "Airedale Terrier", "Akita", "Alaskan Malamute",
    "American Staffordshire Terrier", "Basenji", "Basset Hound", "Beagle", "Bichón Frisé",
    "Border Collie", "Boston Terrier", "Boxer", "Braco Alemán", "Bull Terrier",
    "Bulldog Francés", "Bulldog Inglés", "Bullmastiff", "Cairn Terrier", "Cane Corso",
    "Caniche (Poodle)", "Chihuahua", "Chow Chow", "Cocker Spaniel", "Collie",
    "Dachshund (Salchicha)", "Dálmata", "Doberman", "Dogo Argentino", "Dogo de Burdeos",
    "Fila Brasileiro", "Fox Terrier", "Galgo", "Golden Retriever", "Gran Danés",
    "Greyhound", "Husky Siberiano", "Jack Russell Terrier", "Labrador Retriever",
    "Lhasa Apso", "Maltés", "Mastín", "Mastín Napolitano", "Papillón", "Pastor Alemán",
    "Pastor Australiano", "Pastor Belga", "Pastor Collie de Shetland", "Pastor Inglés",
    "Pequinés", "Pinscher Miniatura", "Pitbull", "Pointer", "Pomerania", "Pug (Carlino)",
    "Rhodesian Ridgeback", "Rottweiler", "Saluki", "Samoyedo", "San Bernardo",
    "Schnauzer", "Setter Irlandés", "Shar Pei", "Shiba Inu", "Shih Tzu",
    "Staffordshire Bull Terrier", "Terranova", "Vizsla", "Weimaraner", "Welsh Corgi",
    "West Highland White Terrier", "Whippet", "Yorkshire Terrier", "Otra raza"
  ],
  Felino: [
    "Mestizo", "Abisinio", "American Bobtail", "American Curl", "American Shorthair",
    "American Wirehair", "Angora Turco", "Azul Ruso", "Balinés", "Bengalí", "Birmano",
    "Bombay", "Bosque de Noruega", "Brazilian Shorthair", "British Longhair",
    "British Shorthair", "Burmés", "Burmilla", "California Spangled", "Cartujo (Chartreux)",
    "Ceylon", "Chantilly-Tiffany", "Colorpoint Shorthair", "Cornish Rex", "Cymric",
    "Devon Rex", "Donskoy", "Dragon Li", "Egipcio Mau", "Esfinge (Sphynx)",
    "Europeo de pelo corto", "Exótico de pelo corto", "German Rex", "Havana Brown",
    "Highlander", "Himalayo", "Javanés", "Japanese Bobtail", "Khao Manee", "Korat",
    "Kurilian Bobtail", "LaPerm", "Maine Coon", "Manx", "Munchkin", "Nebelung",
    "Ocicat", "Oriental de pelo corto", "Oriental de pelo largo", "Persa", "Peterbald",
    "Pixiebob", "Ragamuffin", "Ragdoll", "Savannah", "Scottish Fold", "Scottish Straight",
    "Selkirk Rex", "Serengeti", "Siamés", "Siberiano", "Singapura", "Snowshoe",
    "Sokoke", "Somalí", "Sphynx", "Thai", "Tonkinés", "Toyger", "Turco Van",
    "Van Turco", "York Chocolate", "Otra raza"
  ]
};

function updateBreedOptions() {
  const species = speciesSelect.value;
  const breeds = breedOptions[species];
  breedSelect.replaceChildren(new Option(
    breeds ? "Selecciona una raza" : "Selecciona primero la especie",
    ""
  ));
  breedSelect.disabled = !breeds;
  if (breeds) {
    breeds.forEach((breed) => breedSelect.add(new Option(breed, breed)));
  }
}

function updateVaccinesWarning() {
  vaccinesWarning.hidden = form.querySelector('[name="vaccinesCurrent"]:checked')?.value !== "No";
}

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

speciesSelect.addEventListener("change", updateBreedOptions);
form.querySelectorAll('[name="vaccinesCurrent"]').forEach((input) => {
  input.addEventListener("change", updateVaccinesWarning);
});

function validateCheckboxGroup(container, errorElement, message) {
  const isSelected = Array.from(container.querySelectorAll('input[type="checkbox"]'))
    .some((checkbox) => checkbox.checked);
  errorElement.textContent = isSelected ? "" : message;
  return isSelected;
}

function resetTeamDialog() {
  teamDialogLoggedIn = false;
  teamLoginView.hidden = false;
  teamEditView.hidden = true;
  teamLoginEmail.value = "";
  teamLoginPassword.value = "";
  teamLoginEmail.disabled = true;
  teamLoginPassword.disabled = true;
  teamLoginButton.disabled = true;
  teamEditPrice.value = "";
  teamEditCondition.value = "";
  teamEditPrice.disabled = true;
  teamEditCondition.disabled = true;
  saveTeamFieldsButton.disabled = true;
  teamDialogStatus.textContent = "";
}

function openTeamEditDialog() {
  if (teamEditDialog.open) return;
  resetTeamDialog();
  teamLoginEmail.disabled = false;
  teamLoginPassword.disabled = false;
  teamLoginButton.disabled = false;
  teamEditDialog.showModal();
  teamLoginEmail.focus();
}

async function closeTeamEditDialog() {
  if (teamDialogLoggedIn) {
    closeTeamDialogButton.disabled = true;
    try {
      const { error } = await supabaseClient.auth.signOut();
      if (error) {
        console.error("No se pudo cerrar la sesión del equipo.", error);
        teamDialogStatus.textContent = "No se pudo cerrar la sesión. Inténtalo de nuevo para cerrar esta ventana.";
        return;
      }
    } catch (error) {
      console.error("Falló el cierre de sesión del equipo.", error);
      teamDialogStatus.textContent = "No se pudo cerrar la sesión por un problema de conexión.";
      return;
    } finally {
      closeTeamDialogButton.disabled = false;
    }
  }

  resetTeamDialog();
  teamEditDialog.close();
}

teamFieldTriggers.forEach((trigger) => {
  trigger.addEventListener("click", openTeamEditDialog);
  trigger.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    openTeamEditDialog();
  });
});

teamLoginButton.addEventListener("click", async () => {
  teamDialogStatus.textContent = "";
  if (!supabaseClient) {
    teamDialogStatus.textContent = "La conexión con Supabase no está lista. Avísale al administrador.";
    return;
  }

  const email = teamLoginEmail.value.trim();
  const password = teamLoginPassword.value;
  if (!email || !teamLoginEmail.checkValidity() || !password) {
    teamDialogStatus.textContent = "Ingresa el correo y la contraseña de una cuenta autorizada del equipo.";
    if (!email || !teamLoginEmail.checkValidity()) teamLoginEmail.focus();
    else teamLoginPassword.focus();
    return;
  }

  teamLoginButton.disabled = true;
  teamLoginButton.textContent = "Verificando…";
  try {
    const { data, error } = await supabaseClient.auth.signInWithPassword({ email, password });
    if (error || !data.session) {
      console.error("No se pudo autenticar al equipo para cambiar los datos.", error);
      teamDialogStatus.textContent = "No se pudo iniciar sesión. Revisa las credenciales o consulta al administrador.";
      return;
    }

    teamDialogLoggedIn = true;
    teamLoginView.hidden = true;
    teamEditView.hidden = false;
    teamEditPrice.value = agreedPriceInput.value;
    teamEditCondition.value = intakeConditionInput.value;
    teamEditPrice.disabled = false;
    teamEditCondition.disabled = false;
    saveTeamFieldsButton.disabled = false;
    teamLoginEmail.disabled = true;
    teamLoginPassword.value = "";
    teamLoginPassword.disabled = true;
    teamDialogStatus.textContent = "Sesión iniciada. Actualiza los datos y guárdalos para cerrar sesión.";
    teamEditPrice.focus();
  } catch (error) {
    console.error("Falló el inicio de sesión del equipo.", error);
    teamDialogStatus.textContent = "No se pudo iniciar sesión por un problema de conexión. Inténtalo de nuevo.";
  } finally {
    teamLoginButton.disabled = teamDialogLoggedIn;
    teamLoginButton.textContent = "Iniciar sesión";
  }
});

saveTeamFieldsButton.addEventListener("click", async () => {
  teamDialogStatus.textContent = "";
  if (teamEditPrice.value.trim() && !teamEditPrice.checkValidity()) {
    teamDialogStatus.textContent = "Ingresa un valor acordado válido.";
    teamEditPrice.focus();
    return;
  }

  saveTeamFieldsButton.disabled = true;
  try {
    const { error } = await supabaseClient.auth.signOut();
    if (error) {
      console.error("No se pudo cerrar la sesión del equipo.", error);
      teamDialogStatus.textContent = "No se pudo cerrar la sesión. Los cambios no se aplicaron; inténtalo de nuevo.";
      return;
    }

    agreedPriceInput.value = teamEditPrice.value;
    intakeConditionInput.value = teamEditCondition.value.trim();
    resetTeamDialog();
    teamEditDialog.close();
  } catch (error) {
    console.error("Falló el cierre de sesión del equipo.", error);
    teamDialogStatus.textContent = "No se pudo cerrar la sesión por un problema de conexión.";
  } finally {
    saveTeamFieldsButton.disabled = !teamDialogLoggedIn;
  }
});

closeTeamDialogButton.addEventListener("click", closeTeamEditDialog);
teamEditDialog.addEventListener("cancel", (event) => {
  event.preventDefault();
  closeTeamEditDialog();
});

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
      peso_kg: formValue("weightKg") === "" ? null : Number(formValue("weightKg")),
      vacunas_al_dia: formValue("vaccinesCurrent") === null
        ? null
        : formValue("vaccinesCurrent") === "Sí",
      salud: new FormData(form).getAll("health"),
      detalles_salud: formValue("healthDetails").trim(),
      medicamentos: formValue("medications").trim(),
      servicios: new FormData(form).getAll("services"),
      otro_servicio: formValue("otherService").trim(),
      indicaciones_corte: formValue("groomingInstructions").trim(),
      valor_acordado_cop: agreedPriceInput.value === "" ? null : Number(agreedPriceInput.value),
      estado_ingreso: intakeConditionInput.value.trim() || null,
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
  const signatureIsValid = hasSignature;

  if (!signatureIsValid) {
    signatureError.textContent = "Por favor, dibuja la firma antes de enviar.";
  }

  const formIsValid = form.reportValidity();
  if (!formIsValid || !healthIsValid || !serviceIsValid || !signatureIsValid) {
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
updateBreedOptions();
updateVaccinesWarning();
resizeSignaturePad();
window.addEventListener("resize", resizeSignaturePad);
