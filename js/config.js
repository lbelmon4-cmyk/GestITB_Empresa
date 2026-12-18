/*
 * Configuració del portal.
 *
 * - Deixa API_URL buit per fer servir el MODE DEMOSTRACIÓ: les dades surten de l'xlsx
 *   de mostra (data/GestITB_Practiques.xlsx) i s'entra amb un usuari de prova per perfil.
 * - Per treballar amb el Full de càlcul de Google real, publica apps-script/ com a
 *   aplicació web i enganxa aquí la seva URL i l'ID de client OAuth de Google (vegeu el README).
 */
window.CONFIG = {
  API_URL: '',
  GOOGLE_CLIENT_ID: '',
  XLSX_DEMO: 'data/GestITB_Practiques.xlsx',
  NOM_CENTRE: 'Institut Tecnològic de Barcelona',
};
