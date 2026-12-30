"use strict";

const loginSection = document.querySelector("#login-section");
const loginForm = document.querySelector("#login-form");
const loginButton = document.querySelector("#login-button");
const loginStatus = document.querySelector("#login-status");
const connectionStatus = document.querySelector("#admin-connection-status");
const dashboardSection = document.querySelector("#dashboard-section");
const signOutButton = document.querySelector("#sign-out");
const searchForm = document.querySelector("#search-form");
const clearSearchButton = document.querySelector("#clear-search");
const recordsList = document.querySelector("#records-list");
const recordsStatus = document.querySelector("#records-status");
const loadMoreButton = document.querySelector("#load-more");
const detailPanel = document.querySelector("#detail-panel");
const detailContent = document.querySelector("#detail-content");
const detailStatus = document.querySelector("#detail-status");
const backToListButton = document.querySelector("#back-to-list");
const downloadPdfButton = document.querySelector("#download-pdf");
const exportCsvButton = document.querySelector("#export-csv");
const exportStatus = document.querySelector("#export-status");
const correctionNotesTable = "notas_administrativas";
const pageSize = 50;
const searchLimit = 500;
const csvPageSize = 1000;
const summaryColumns = "tutor,mascota,telefono,datos,version_texto";
const csvFields = [
  ["Tutor", (record, data) => record.tutor],
  ["Nombre del firmante", (record, data) => data.nombre_firmante],
  ["Cédula", (record, data) => data.cedula],
  ["Teléfono", (record, data) => record.telefono],
  ["Dirección", (record, data) => data.direccion],
  ["Contacto alterno", (record, data) => data.contacto_alterno && data.contacto_alterno.nombre],
  ["Teléfono alterno", (record, data) => data.contacto_alterno && data.contacto_alterno.telefono],
  ["Mascota", (record, data) => record.mascota],
  ["Especie", (record, data) => data.especie],
  ["Raza", (record, data) => data.raza],
  ["Sexo", (record, data) => data.sexo],
  ["Edad", (record, data) => data.edad],
  ["Peso (kg)", (record, data) => data.peso_kg],
  ["Vacunas al día", (record, data) => data.vacunas_al_dia],
  ["Fecha y hora de firma", (record, data) => data.fecha_hora_firma],
  ["Fecha y hora de ingreso", (record, data) => data.fecha_hora_ingreso],
  ["Salud / comportamiento", (record, data) => data.salud],
  ["Detalles de salud", (record, data) => data.detalles_salud],
  ["Medicamentos", (record, data) => data.medicamentos],
  ["Servicios", (record, data) => data.servicios],
  ["Otro servicio", (record, data) => data.otro_servicio],
  ["Indicaciones", (record, data) => data.indicaciones_corte],
  ["Valor acordado (COP)", (record, data) => data.valor_acordado_cop],
  ["Estado al ingreso", (record, data) => data.estado_ingreso],
  ["Objetos", (record, data) => data.objetos],
  ["Declaraciones", (record, data) => data.declaraciones],
  ["Decisión sobre nudos", (record, data) => data.decision_nudos],
  ["Autorización de urgencia", (record, data) => data.autorizacion_urgencia],
  ["Fotos y videos", (record, data) => data.acepta_fotos_videos],
  ["Uso de datos personales", (record, data) => data.acepta_uso_datos],
  ["Promociones por WhatsApp", (record, data) => data.promociones_whatsapp],
  ["Términos aceptados", (record, data) => data.acepta_terminos],
  ["Versión del texto", (record, data) => record.version_texto]
];

let supabaseClient = null;
let listOffset = 0;
let searchIsActive = false;
let recordsAreLoading = false;

function showConnectionError(message) {
  connectionStatus.textContent = message;
  connectionStatus.hidden = false;
}

function createSupabaseClient() {
  const config = window.KAHU_SUPABASE_CONFIG;
  const configured = config
    && config.url
    && config.publicKey
    && !config.url.startsWith("PEGA_AQUI_")
    && !config.publicKey.startsWith("PEGA_AQUI_");

  if (!configured) {
    showConnectionError("Falta configurar la URL y la clave pública en supabase-config.js.");
    return null;
  }
  if (!window.supabase || typeof window.supabase.createClient !== "function") {
    showConnectionError("No se pudo cargar Supabase. Revisa tu conexión a internet e inténtalo más tarde.");
    return null;
  }

  try {
    return window.supabase.createClient(config.url, config.publicKey);
  } catch (error) {
    console.error("No se pudo inicializar Supabase en el panel.", error);
    showConnectionError("La configuración de Supabase no es válida.");
    return null;
  }
}

function setSessionView(isSignedIn) {
  loginSection.hidden = isSignedIn;
  dashboardSection.hidden = !isSignedIn;
  if (!isSignedIn) {
    recordsList.replaceChildren();
    detailContent.replaceChildren();
    recordsStatus.textContent = "";
    detailStatus.textContent = "";
    detailPanel.hidden = true;
  }
}

function formatDate(value) {
  if (!value) return "No disponible";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return new Intl.DateTimeFormat("es-CO", {
    dateStyle: "medium",
    timeStyle: "short"
  }).format(date);
}

function getRecordData(record) {
  if (record.datos && typeof record.datos === "object" && !Array.isArray(record.datos)) {
    return record.datos;
  }
  if (typeof record.datos === "string") {
    const parsed = JSON.parse(record.datos);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) return parsed;
  }
  return {};
}

function getRecordIdentity(record) {
  const data = getRecordData(record);
  return [
    record.tutor,
    record.mascota,
    record.telefono,
    record.version_texto,
    data.fecha_hora_firma || JSON.stringify(data)
  ].join("\u001f");
}

function showBackendError(message, error) {
  console.error(message, error);

  const code = error && (error.code || error.status);
  const rawMessage = error && (error.message || error.details || "");

  if (code === "42P01" || /relation .* does not exist/i.test(rawMessage)) {
    return `${message} Falta crear la tabla consentimiento_correcciones. Ejecuta supabase-admin-corrections.sql en Supabase.`;
  }
  if (code === "42501" || /permission denied|row-level security|rls/i.test(rawMessage)) {
    return `${message} El usuario no tiene permisos para esta tabla. Revisa los permisos y las políticas RLS en Supabase.`;
  }
  if (code === "PGRST301" || code === 401 || /jwt|session|sesión|auth/i.test(rawMessage)) {
    return `${message} La sesión venció o ya no es válida. Vuelve a iniciar sesión.`;
  }
  if (/fetch|network|failed to fetch|connection|conexión/i.test(rawMessage)) {
    return `${message} No hay conexión con Supabase. Revisa tu conexión a internet.`;
  }

  return `${message} Revisa la consola del navegador para ver el detalle técnico.`;
}

function createRecordCard(record) {
  const data = getRecordData(record);
  const card = document.createElement("article");
  card.className = "record-card";
  const summary = document.createElement("div");
  const title = document.createElement("p");
  const details = document.createElement("p");
  const date = document.createElement("p");
  const openButton = document.createElement("button");

  title.textContent = `${record.mascota || "Mascota sin nombre"} · ${record.tutor || "Tutor sin nombre"}`;
  title.setAttribute("class", "record-title");
  details.textContent = `${data.especie || "Especie no indicada"} · Firmado: ${formatDate(data.fecha_hora_firma)}`;
  date.textContent = `Versión del texto: ${record.version_texto || "No indicada"}`;
  summary.append(title, details, date);
  openButton.type = "button";
  openButton.className = "button button-secondary";
  openButton.textContent = "Ver detalle";
  openButton.addEventListener("click", () => loadRecordDetail(record));
  card.append(summary, openButton);
  return card;
}

function renderRecordCards(records, append) {
  const cards = records.map(createRecordCard);
  if (append) recordsList.append(...cards);
  else recordsList.replaceChildren(...cards);
}

async function loadRecentRecords(append) {
  if (recordsAreLoading) return;
  recordsAreLoading = true;
  recordsStatus.textContent = "Cargando consentimientos…";
  loadMoreButton.disabled = true;
  const from = append ? listOffset : 0;

  try {
    const { data, error } = await supabaseClient
      .from("consentimientos")
      .select(summaryColumns)
      .order("datos->>fecha_hora_firma", { ascending: false, nullsFirst: false })
      .range(from, from + pageSize - 1);

    if (error) {
      recordsStatus.textContent = showBackendError("No se pudo cargar la lista.", error);
      return;
    }

    renderRecordCards(data, append);
    listOffset = from + data.length;
    loadMoreButton.hidden = data.length < pageSize;
    recordsStatus.textContent = data.length
      ? `${listOffset} consentimiento(s) cargado(s).`
      : "No hay consentimientos para mostrar.";
  } catch (error) {
    recordsStatus.textContent = showBackendError("Falló la carga de consentimientos.", error);
  } finally {
    recordsAreLoading = false;
    loadMoreButton.disabled = false;
  }
}

function escapeLikeValue(value) {
  return value.replace(/[\\%_]/g, "\\$&");
}

async function searchRecords(value) {
  const searchTerm = value.trim();
  if (!searchTerm) {
    searchIsActive = false;
    listOffset = 0;
    loadMoreButton.hidden = true;
    await loadRecentRecords(false);
    return;
  }

  recordsStatus.textContent = "Buscando…";
  loadMoreButton.hidden = true;
  const pattern = `%${escapeLikeValue(searchTerm)}%`;

  try {
    const [guardianResult, petResult] = await Promise.all([
      supabaseClient.from("consentimientos").select(summaryColumns)
        .ilike("tutor", pattern).order("datos->>fecha_hora_firma", { ascending: false, nullsFirst: false }).limit(searchLimit),
      supabaseClient.from("consentimientos").select(summaryColumns)
        .ilike("mascota", pattern).order("datos->>fecha_hora_firma", { ascending: false, nullsFirst: false }).limit(searchLimit)
    ]);

    if (guardianResult.error || petResult.error) {
      const error = guardianResult.error || petResult.error;
      recordsStatus.textContent = showBackendError("No se pudo buscar.", error);
      return;
    }

    const byId = new Map();
    [...guardianResult.data, ...petResult.data].forEach((record) => {
      byId.set(getRecordIdentity(record), record);
    });
    const results = Array.from(byId.values())
      .sort((left, right) => {
        const leftSignedAt = getRecordData(left).fecha_hora_firma || "";
        const rightSignedAt = getRecordData(right).fecha_hora_firma || "";
        return rightSignedAt.localeCompare(leftSignedAt);
      });
    searchIsActive = true;
    renderRecordCards(results, false);
    recordsStatus.textContent = results.length
      ? `${results.length} resultado(s). Se muestran hasta ${searchLimit} coincidencias por campo.`
      : "No encontramos coincidencias.";
  } catch (error) {
    recordsStatus.textContent = showBackendError("Falló la búsqueda.", error);
  }
}

function addDetailSection(title, fields) {
  const section = document.createElement("section");
  section.className = "detail-section";
  const heading = document.createElement("h3");
  const grid = document.createElement("dl");
  grid.className = "detail-grid";
  heading.textContent = title;

  fields.forEach(([label, value]) => {
    const wrapper = document.createElement("div");
    const term = document.createElement("dt");
    const description = document.createElement("dd");
    wrapper.className = "detail-item";
    term.textContent = label;
    description.textContent = value === null || value === undefined || value === ""
      ? "No indicado"
      : String(value);
    wrapper.append(term, description);
    grid.append(wrapper);
  });

  section.append(heading, grid);
  detailContent.append(section);
}

function yesNo(value) {
  return value ? "Sí" : "No";
}

function optionalYesNo(value) {
  return typeof value === "boolean" ? yesNo(value) : "";
}

function getSignatureSource(signatureData) {
  if (typeof signatureData !== "string") return null;
  if (/^data:image\/(?:png|jpeg|jpg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(signatureData)) {
    return signatureData;
  }
  if (/^[A-Za-z0-9+/]+={0,2}$/.test(signatureData)) {
    return `data:image/png;base64,${signatureData}`;
  }
  return null;
}

function renderRecordDetail(record, signatureData) {
  const data = getRecordData(record);
  const alternateContact = data.contacto_alterno || {};
  detailContent.replaceChildren();
  addDetailSection("Registro y visita", [
    ["Fecha y hora de firma", formatDate(data.fecha_hora_firma)],
    ["Versión del consentimiento", record.version_texto],
    ["Ingreso", formatDate(data.fecha_hora_ingreso)]
  ]);
  addDetailSection("Tutor", [
    ["Nombre", record.tutor],
    ["Nombre del firmante", data.nombre_firmante],
    ["Cédula", data.cedula],
    ["Teléfono", record.telefono],
    ["Dirección", data.direccion],
    ["Contacto alterno", alternateContact.nombre],
    ["Teléfono alterno", alternateContact.telefono]
  ]);
  addDetailSection("Mascota", [
    ["Nombre", record.mascota],
    ["Especie", data.especie],
    ["Raza", data.raza],
    ["Sexo", data.sexo],
    ["Edad", data.edad],
    ["Peso (kg)", data.peso_kg],
    ["Vacunas al día", optionalYesNo(data.vacunas_al_dia)]
  ]);
  addDetailSection("Salud y comportamiento", [
    ["Condiciones informadas", Array.isArray(data.salud) ? data.salud.join(", ") : data.salud],
    ["Detalles", data.detalles_salud],
    ["Medicamentos", data.medicamentos]
  ]);
  addDetailSection("Servicio e ingreso", [
    ["Servicios", Array.isArray(data.servicios) ? data.servicios.join(", ") : data.servicios],
    ["Otro servicio", data.otro_servicio],
    ["Indicaciones", data.indicaciones_corte],
    ["Valor acordado (COP)", data.valor_acordado_cop],
    ["Estado al ingreso", data.estado_ingreso],
    ["Objetos", data.objetos]
  ]);
  addDetailSection("Aceptaciones y urgencias", [
    ["Declaraciones aceptadas", Array.isArray(data.declaraciones) ? data.declaraciones.join(" · ") : data.declaraciones],
    ["Decisión sobre nudos", data.decision_nudos],
    ["Opción de urgencia", data.autorizacion_urgencia],
    ["Fotos y videos promocionales", optionalYesNo(data.acepta_fotos_videos)],
    ["Uso de datos personales", optionalYesNo(data.acepta_uso_datos)],
    ["Recordatorios y promociones por WhatsApp", optionalYesNo(data.promociones_whatsapp)],
    ["Términos aceptados", optionalYesNo(data.acepta_terminos)]
  ]);

  const signatureSection = document.createElement("section");
  signatureSection.className = "detail-section";
  const heading = document.createElement("h3");
  heading.textContent = "Firma";
  signatureSection.append(heading);
  const signatureSource = getSignatureSource(signatureData);
  if (signatureSource) {
    const signature = document.createElement("img");
    signature.className = "signature-preview";
    signature.alt = "Firma del tutor";
    signature.src = signatureSource;
    signatureSection.append(signature);
  } else {
    const invalidSignature = document.createElement("p");
    invalidSignature.textContent = "La firma no está disponible en un formato válido.";
    signatureSection.append(invalidSignature);
  }
  detailContent.append(signatureSection);
  renderCorrectionNotes(record);
}

function createCorrectionIdentityQuery(query, record) {
  const data = getRecordData(record);
  if (!data.fecha_hora_firma) {
    throw new Error("Este consentimiento no tiene fecha de firma y no se puede asociar una nota de forma segura.");
  }
  return query
    .eq("tutor", record.tutor)
    .eq("mascota", record.mascota)
    .eq("telefono", record.telefono)
    .eq("version_texto", record.version_texto)
    .eq("signed_at", data.fecha_hora_firma);
}

function renderCorrectionNotes(record) {
  const section = document.createElement("section");
  section.className = "detail-section correction-section";
  const heading = document.createElement("h3");
  const notesList = document.createElement("div");
  const form = document.createElement("form");
  form.className = "correction-entry";
  const label = document.createElement("label");
  const input = document.createElement("textarea");
  const status = document.createElement("p");
  const saveButton = document.createElement("button");

  heading.textContent = "Notas y correcciones administrativas";
  notesList.className = "correction-list";
  notesList.setAttribute("aria-live", "polite");
  label.textContent = "Agregar una nota (no modifica lo firmado)";
  input.name = "correction";
  input.rows = 3;
  input.maxLength = 2000;
  input.required = true;
  input.placeholder = "Describe la corrección o nota administrativa.";
  label.append(input);
  status.className = "admin-status";
  status.setAttribute("role", "status");
  status.setAttribute("aria-live", "polite");
  saveButton.type = "submit";
  saveButton.className = "button button-secondary";
  saveButton.textContent = "Agregar nota";
  form.append(label, saveButton, status);
  section.append(heading, notesList, form);
  detailContent.append(section);

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    saveCorrectionNote(record, input, saveButton, status, notesList);
  });
  loadCorrectionNotes(record, notesList, status);
}

function renderCorrectionNote(note) {
  const item = document.createElement("article");
  item.className = "correction-note";
  const text = document.createElement("p");
  const metadata = document.createElement("p");
  text.textContent = note.note;
  metadata.className = "correction-note-meta";
  metadata.textContent = `${note.author_email || "Equipo"} · ${formatDate(note.created_at)}`;
  item.append(text, metadata);
  return item;
}

async function loadCorrectionNotes(record, notesList, status) {
  status.textContent = "Cargando notas…";
  try {
    const query = createCorrectionIdentityQuery(
      supabaseClient.from(correctionNotesTable).select("note,author_email,created_at"),
      record
    );
    const { data, error } = await query.order("created_at", { ascending: true });
    if (error) throw error;
    notesList.replaceChildren(...data.map(renderCorrectionNote));
    status.textContent = data.length ? "" : "Todavía no hay notas administrativas.";
  } catch (error) {
    console.error("No se pudieron cargar las notas administrativas.", error);
    status.textContent = `No se pudieron cargar las notas: ${error.message || "error de conexión o permisos"}. Verifica que exista la tabla notas_administrativas y vuelve a iniciar sesión.`;
  }
}

async function saveCorrectionNote(record, input, saveButton, status, notesList) {
  const note = input.value.trim();
  if (!note) {
    status.textContent = "Escribe una nota antes de guardarla.";
    input.focus();
    return;
  }

  saveButton.disabled = true;
  status.textContent = "Guardando nota…";
  try {
    const { data: userData, error: userError } = await supabaseClient.auth.getUser();
    if (userError) throw userError;
    if (!userData.user) throw new Error("No hay una sesión autenticada del equipo.");

    const data = getRecordData(record);
    const { error } = await supabaseClient.from(correctionNotesTable).insert({
      tutor: record.tutor,
      mascota: record.mascota,
      telefono: record.telefono,
      version_texto: record.version_texto,
      signed_at: data.fecha_hora_firma,
      author_id: userData.user.id,
      author_email: userData.user.email || "Equipo",
      note
    });
    if (error) throw error;

    input.value = "";
    await loadCorrectionNotes(record, notesList, status);
  } catch (error) {
    console.error("No se pudo guardar la nota administrativa.", error);
    status.textContent = `No se pudo guardar la nota: ${error.message || "error de conexión o permisos"}. Verifica la tabla notas_administrativas y vuelve a iniciar sesión.`;
  } finally {
    saveButton.disabled = false;
  }
}

async function loadRecordDetail(record) {
  detailPanel.hidden = false;
  detailContent.replaceChildren();
  detailStatus.textContent = "Cargando detalle…";
  detailPanel.scrollIntoView({ behavior: "smooth", block: "start" });

  try {
    const data = getRecordData(record);
    let signatureQuery = supabaseClient
      .from("consentimientos")
      .select("firma")
      .eq("tutor", record.tutor)
      .eq("mascota", record.mascota)
      .eq("telefono", record.telefono)
      .eq("version_texto", record.version_texto);
    if (data.fecha_hora_firma) {
      signatureQuery = signatureQuery.eq("datos->>fecha_hora_firma", data.fecha_hora_firma);
    }
    const { data: signatures, error } = await signatureQuery.limit(2);

    if (error) {
      detailStatus.textContent = showBackendError("No se pudo abrir el consentimiento.", error);
      return;
    }

    if (signatures.length === 1) {
      renderRecordDetail(record, signatures[0].firma);
      detailStatus.textContent = "";
      return;
    }

    renderRecordDetail(record, null);
    detailStatus.textContent = signatures.length
      ? "Hay varios registros iguales sin una fecha de firma única; no se puede asociar la firma con seguridad."
      : "No se encontró la firma para este registro.";
  } catch (error) {
    detailStatus.textContent = showBackendError("Falló la carga del detalle.", error);
  }
}

function csvCell(value) {
  let text = Array.isArray(value) ? value.join("; ") : String(value ?? "");
  if (/^[\t\r\n ]*[=+\-@]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

function downloadCsv(records) {
  const lines = [
    csvFields.map(([header]) => csvCell(header)).join(","),
    ...records.map((record) => {
      const data = getRecordData(record);
      return csvFields.map(([, getValue]) => {
        const value = getValue(record, data);
        if (typeof value === "boolean") return csvCell(yesNo(value));
        return csvCell(value);
      }).join(",");
    })
  ];
  const file = new Blob(["\uFEFF", lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = `kahu-consentimientos-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function exportAllRecords() {
  exportCsvButton.disabled = true;
  exportStatus.textContent = "Preparando el archivo CSV…";
  const records = [];

  try {
    for (let offset = 0; ; offset += csvPageSize) {
      const { data, error } = await supabaseClient
        .from("consentimientos")
        .select(summaryColumns)
        .order("datos->>fecha_hora_firma", { ascending: false, nullsFirst: false })
        .range(offset, offset + csvPageSize - 1);

      if (error) throw error;
      records.push(...data);
      if (data.length < csvPageSize) break;
    }

    downloadCsv(records);
    exportStatus.textContent = `Archivo CSV descargado: ${records.length} registro(s). La firma se consulta en el detalle o en el PDF.`;
  } catch (error) {
    exportStatus.textContent = showBackendError("No se pudo exportar el CSV.", error);
  } finally {
    exportCsvButton.disabled = false;
  }
}

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  loginStatus.textContent = "";
  if (!loginForm.reportValidity()) return;
  if (!supabaseClient) {
    loginStatus.textContent = "La conexión con Supabase no está lista. Avísale al administrador.";
    return;
  }

  loginButton.disabled = true;
  loginButton.textContent = "Ingresando…";
  const formData = new FormData(loginForm);

  try {
    const { data, error } = await supabaseClient.auth.signInWithPassword({
      email: formData.get("email").trim(),
      password: formData.get("password")
    });

    if (error) {
      console.error("Supabase rechazó el inicio de sesión.", error);
      loginStatus.textContent = "No se pudo iniciar sesión. Revisa el correo y la contraseña o consulta al administrador.";
      return;
    }

    loginForm.reset();
    loginStatus.textContent = "";
    setSessionView(Boolean(data.session));
    await loadRecentRecords(false);
  } catch (error) {
    loginStatus.textContent = showBackendError("Falló el inicio de sesión.", error);
  } finally {
    loginButton.disabled = false;
    loginButton.textContent = "Iniciar sesión";
  }
});

signOutButton.addEventListener("click", async () => {
  signOutButton.disabled = true;
  try {
    const { error } = await supabaseClient.auth.signOut();
    if (error) {
      loginStatus.textContent = showBackendError("No se pudo cerrar la sesión.", error);
      return;
    }
    setSessionView(false);
    loginStatus.textContent = "Sesión cerrada.";
  } catch (error) {
    loginStatus.textContent = showBackendError("Falló el cierre de sesión.", error);
  } finally {
    signOutButton.disabled = false;
  }
});

searchForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!searchForm.reportValidity()) return;
  const searchValue = new FormData(searchForm).get("search");
  if (searchIsActive) recordsList.replaceChildren();
  await searchRecords(searchValue);
});

clearSearchButton.addEventListener("click", async () => {
  searchForm.reset();
  searchIsActive = false;
  listOffset = 0;
  await loadRecentRecords(false);
});

loadMoreButton.addEventListener("click", () => loadRecentRecords(true));
backToListButton.addEventListener("click", () => {
  detailPanel.hidden = true;
  document.querySelector("#records-section").scrollIntoView({ behavior: "smooth", block: "start" });
});
downloadPdfButton.addEventListener("click", () => window.print());
exportCsvButton.addEventListener("click", exportAllRecords);

supabaseClient = createSupabaseClient();
if (supabaseClient) {
  supabaseClient.auth.getSession()
    .then(({ data, error }) => {
      if (error) {
        loginStatus.textContent = showBackendError("No se pudo revisar la sesión.", error);
        return;
      }
      if (data.session) {
        setSessionView(true);
        return loadRecentRecords(false);
      }
      setSessionView(false);
    })
    .catch((error) => {
      loginStatus.textContent = showBackendError("Falló la revisión de la sesión.", error);
    });
}
