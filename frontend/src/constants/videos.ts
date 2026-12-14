/**
 * Bucket público de videos del proyecto (Supabase Storage).
 * Aquí también se alojan los videos de los niveles del Camino.
 */
const VIDEO_STORAGE_URL =
  "https://ccjanucsoycipueisyzd.supabase.co/storage/v1/object/public/videos";

/**
 * Video tutorial que explica cómo usar la app.
 * Se muestra en el Home.
 *
 * Para cambiarlo, sube el archivo `tutorial-app.mp4` a ese bucket
 * o reemplaza esta constante por la URL del video que quieras usar.
 */
export const APP_TUTORIAL_VIDEO_URL = `${VIDEO_STORAGE_URL}/tutorial-app.mp4`;
