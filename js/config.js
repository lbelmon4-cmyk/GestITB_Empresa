/*
 * Configuració del portal.
 *
 * - Deixa API_URL buit per fer servir el MODE DEMOSTRACIÓ: les dades surten de l'xlsx de mostra
 *   (data/GestITB_Practiques.xlsx, amb el format del full de coordinació) i s'entra amb un usuari de prova.
 * - Per treballar amb el Full de càlcul de Google real, publica apps-script/ com a
 *   aplicació web i enganxa aquí la seva URL i l'ID de client OAuth de Google (vegeu el README).
 */
window.CONFIG = {
  API_URL: 'https://script.google.com/macros/s/AKfycbyotR_WN-IhrrjgPprBx8NHUsDVNSUJGei6CWN59e2lrA-FJvF-zEGKSFpvSywi5ljR/exec',
  GOOGLE_CLIENT_ID: '',
  XLSX_DEMO: 'data/GestITB_Practiques.xlsx',
  NOM_CENTRE: 'Institut Tecnològic de Barcelona',
  // Enllaços als formularis de Google que alimenten les pestanyes form_alumnat i import_empresa
  URL_FORMULARI_ALUMNAT: '',
  URL_FORMULARI_EMPRESES: '',
};
