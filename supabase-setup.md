# Configuración de Supabase para Kahu Vet

El proyecto ya tiene la tabla `public.consentimientos`; el formulario usa esa tabla existente. No ejecutes `supabase-schema.sql`: ese archivo corresponde al esquema anterior `grooming_consents` y no coincide con la tabla actual.

## 1. Proyecto existente

Usa el proyecto existente de Kahu Vet. No crees otro proyecto ni otra tabla para conectar este formulario.

## 2. Revisar la tabla y los permisos

1. En **Table Editor**, confirma que `public.consentimientos` tiene las columnas `tutor`, `mascota`, `telefono`, `datos` (jsonb), `firma` y `version_texto`.
2. Confirma que RLS está habilitado y que el rol `anon` puede insertar, pero no leer, modificar ni borrar.
3. El formulario envía solo esas seis columnas y no usa `.select()` después del insert.

El envío guarda fecha/hora de ingreso y firma, además de la versión `1.1`, dentro de `datos` y `version_texto`, respectivamente.

## 3. Cerrar el registro público y crear cuentas del equipo

1. En **Authentication**, abre la configuración de proveedores o inicio de sesión.
2. Desactiva **Allow new users to sign up** (el nombre puede variar un poco).
3. En **Authentication → Users**, crea una cuenta individual para cada persona autorizada del equipo. No publiques un enlace de registro.
4. Conserva el acceso únicamente para las personas que deban consultar consentimientos.

Así, un cliente que visite la página no podrá crear una cuenta. Las cuentas autenticadas serán las que el equipo haya creado desde el panel de Supabase.

## 4. Configurar la página para usar el proyecto

1. En el panel del proyecto, abre **Project Settings → API** (en algunas versiones puede aparecer como **API Keys**).
2. Copia la **Project URL** y la clave pública identificada como `anon` o `publishable`.
3. `supabase-config.js` ya tiene la URL y la clave pública del proyecto.
4. La clave pública se usa en la página del navegador y no es una contraseña; es normal que quede visible en GitHub Pages.
5. **Nunca** copies `service_role`, una clave secreta ni la contraseña de la base de datos al HTML, JavaScript, GitHub o un mensaje.
6. La clave pública no concede lectura por sí sola: las políticas RLS y los permisos de tabla limitan lo que puede hacer cada rol.
7. Prueba primero con datos inventados.

## 5. Versión del consentimiento

El formulario muestra la versión `1.1`. Antes de cambiar cualquier declaración o condición que el cliente firma, debe aumentarse esa versión. El formulario guarda esa versión junto a la fecha y hora de firma en cada registro.

## 6. Panel privado y archivos

- El equipo entra por `admin.html` con una cuenta creada en **Authentication → Users**; no hay registro público.
- Los campos de valor y estado de ingreso aparecen deshabilitados en el formulario. Al pulsar cualquiera, se abre una ventana para iniciar sesión. Tras autenticarse con una cuenta autorizada, el equipo puede actualizar los campos y guardar; la ventana cierra la sesión y los campos vuelven a quedar deshabilitados. El envío del consentimiento sigue usando el rol público `anon`, por lo que se conservan los permisos actuales de inserción.
- La raza se selecciona según la especie; edad, peso y respuesta de vacunas son opcionales. Si se marca que las vacunas no están al día, se muestra el aviso sobre la importancia de la vacunación y su influencia en el servicio de spa. Los campos exclusivos del equipo no son editables por el cliente y no bloquean el envío del formulario.
- El consentimiento ya firmado no se edita: el panel permite agregar notas de corrección administrativas en la tabla privada `consentimiento_correcciones`. Ejecuta `supabase-admin-corrections.sql` en el SQL Editor de Supabase una vez para crear la tabla y sus políticas RLS; solo cuentas autenticadas del equipo pueden leer y agregar notas, y las notas no se pueden modificar ni borrar desde la API.
- El panel lee la tabla `consentimientos` con una sesión autenticada. RLS debe permitir `SELECT` al equipo autorizado y denegarlo al rol público `anon`.
- La búsqueda encuentra tutor o mascota; el detalle muestra la información de `datos` y recupera la firma usando los datos identificadores y la fecha/hora de firma.
- **Descargar PDF / Imprimir** abre el diálogo de impresión; selecciona **Guardar como PDF**.
- **Exportar Excel (CSV)** descarga las respuestas en un archivo. La imagen de la firma se consulta en el detalle o en el PDF.
- Los CSV y PDF contienen datos personales: guárdalos solo en un lugar privado y compártelos únicamente con personal autorizado.
- `supabase-schema.sql` sigue siendo un esquema antiguo de referencia para `grooming_consents`; no lo ejecutes para este proyecto.
