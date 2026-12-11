// Mirada de auditor · configuración del sitio.
// Conectado el 19/11/2026 al proyecto de Supabase «test-vocacional» (el mismo del test vocacional y del sitio).
// En local (localhost) no se mide ni se envía ningún correo: lo corta datos.js.
// La clave es la pública (anon): solo permite insertar en las tablas de medición.
export const CONFIG = {
  supabaseUrl: "https://ypmowaaxoyuknlmwmyth.supabase.co",
  supabaseKey: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InlwbW93YWF4b3l1a25sbXdteXRoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzcwNzk1ODEsImV4cCI6MjA5MjY1NTU4MX0.r9c_VB5H-kUmICseEc5La-VZ2_jKlAdAuDlWIIVVh1w",
  // Función de Supabase que guarda el correo y envía el desglose con Resend (supabase/functions/auditor-desglose).
  desgloseUrl: "https://ypmowaaxoyuknlmwmyth.supabase.co/functions/v1/auditor-desglose",
  // Plantilla de Notion que se regala con el desglose. Vacío: el sitio publicado no la promete ni la muestra.
  plantillaUrl: "https://elegant-unicorn-d6c.notion.site/41dfe4da3fb981aa98ffe180364579ef",
  kit: "https://app.kit.com/forms/10214262/subscriptions", // formulario propio del juego, sin correo de confirmación
  kitOrigen: "mirada-de-auditor",
  skool: "https://www.skool.com/comunidaduxui/about",
  classroom: "https://www.skool.com/comunidaduxui/classroom",
  legales: "https://legales.comunidaduxui.com/",
  // Hotjar (grabaciones y mapas de calor). 0 = apagado. Encendido el 6/12/2026 con el sí de Anita;
  // ese mismo día se sumó a la página de privacidad y de cookies (legales-netlify). No carga en Europa ni en local: ver datos.js.
  hotjarId: 2609082,
  // Pixel de Meta (para medir y excluir en los anuncios a quien ya jugó). 0 = apagado. Es el único conjunto de datos de la
  // cuenta publicitaria CUXUI 2357887958045892, «Skool-first», el mismo de Skool (leído con el OK de Anita, 11/12/2026).
  // Mismas reglas que Hotjar: no carga en Europa, ni en local, ni con ?vista. Ver datos.js.
  metaPixelId: "958693533282479",
};
