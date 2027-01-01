const WIDTH = 480;
const HEIGHT = 270;

/**
 * Verkleinertes Bild der 3D-Ansicht für den Spielstand (ohne Menü und Anzeigen).
 * Zeichnet selbst neu, weil der WebGL-Puffer nach dem Frame nicht erhalten bleibt.
 * @param {import('../engine/Game.js').Game} game
 * @returns {string | null} JPEG als Data-URL
 */
export function captureThumbnail(game) {
  try {
    game.renderer.render(game.scene, game.camera);
    const source = game.renderer.renderer.domElement;
    const canvas = document.createElement('canvas');
    canvas.width = WIDTH;
    canvas.height = HEIGHT;
    // Mittig zuschneiden, damit auch Hochformat nicht verzerrt wird.
    const scale = Math.max(WIDTH / source.width, HEIGHT / source.height);
    const w = WIDTH / scale;
    const h = HEIGHT / scale;
    canvas
      .getContext('2d')
      .drawImage(
        source,
        (source.width - w) / 2,
        (source.height - h) / 2,
        w,
        h,
        0,
        0,
        WIDTH,
        HEIGHT,
      );
    return canvas.toDataURL('image/jpeg', 0.75);
  } catch (err) {
    console.warn('Vorschaubild fehlgeschlagen', err);
    return null;
  }
}
