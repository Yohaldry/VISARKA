// Detección de un documento (cédula, tarjeta de propiedad…) dentro del recuadro guía.
//
// No usa librerías: busca los cuatro bordes del documento justo donde deberían estar
// (alrededor del recuadro) analizando el cambio de luz de la imagen, y comprueba que
// tenga contenido (texto, foto) y que esté nítida. Así solo se captura cuando el
// documento de verdad está bien puesto, y no una mesa, una pared o una foto movida.

// Fracción del recuadro que se toma a cada lado para buscar el borde (el documento
// puede quedar un poco más grande o más pequeño que la guía).
export const MARGEN = 0.14;

const gris = (d, i) => (d[i] * 299 + d[i + 1] * 587 + d[i + 2] * 114) / 1000;

// imagen: ImageData de la zona del recuadro ampliada con MARGEN a cada lado.
// Devuelve { lados: [arriba, derecha, abajo, izquierda] (0..1), nitidez, contraste, brillo, ok, motivo }.
export function analizarDocumento(imagen) {
  const { width: w, height: h, data } = imagen;
  const g = new Float32Array(w * h);
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) g[y * w + x] = gris(data, (y * w + x) * 4);

  // Gradientes (Sobel) horizontal y vertical.
  const gx = new Float32Array(w * h);
  const gy = new Float32Array(w * h);
  const mags = [];
  for (let y = 1; y < h - 1; y += 1) {
    for (let x = 1; x < w - 1; x += 1) {
      const i = y * w + x;
      const a = g[i - w - 1]; const b = g[i - w]; const c = g[i - w + 1];
      const d = g[i - 1]; const f = g[i + 1];
      const p = g[i + w - 1]; const q = g[i + w]; const r = g[i + w + 1];
      gx[i] = (c + 2 * f + r) - (a + 2 * d + p);
      gy[i] = (p + 2 * q + r) - (a + 2 * b + c);
      if ((x + y) % 7 === 0) mags.push(Math.abs(gx[i]) + Math.abs(gy[i]));
    }
  }
  mags.sort((m, n) => m - n);
  const mediana = mags[Math.floor(mags.length / 2)] || 0;
  // Un borde de documento es un salto de luz claro y bien definido.
  const umbral = Math.max(50, mediana * 3.5);

  // Posición esperada de cada borde dentro de la zona ampliada.
  const k = MARGEN / (1 + 2 * MARGEN);
  const x0 = w * k; const x1 = w * (1 - k);
  const y0 = h * k; const y1 = h * (1 - k);
  const bandaX = w * k * 0.95; // tolerancia hacia dentro y hacia fuera
  const bandaY = h * k * 0.95;

  const MUESTRAS = 28;
  // Para un lado: en cada punto de muestra busca el salto más fuerte cruzando la banda;
  // cuenta los puntos donde hay borde y además quedan en línea recta (mismo desplazamiento).
  const lado = (horizontal, pos, desde, hasta, banda) => {
    const offs = [];
    for (let s = 0; s < MUESTRAS; s += 1) {
      const t = desde + ((hasta - desde) * (s + 0.5)) / MUESTRAS;
      let mejor = 0; let off = null;
      for (let o = -banda; o <= banda; o += 1) {
        const x = Math.round(horizontal ? t : pos + o);
        const y = Math.round(horizontal ? pos + o : t);
        if (x < 1 || y < 1 || x >= w - 1 || y >= h - 1) continue;
        const v = Math.abs(horizontal ? gy[y * w + x] : gx[y * w + x]);
        if (v > mejor) { mejor = v; off = o; }
      }
      if (mejor >= umbral) offs.push(off);
    }
    if (offs.length < 4) return offs.length / MUESTRAS;
    const orden = [...offs].sort((a, b) => a - b);
    const med = orden[Math.floor(orden.length / 2)];
    const tol = Math.max(2, banda * 0.18);
    return offs.filter((o) => Math.abs(o - med) <= tol).length / MUESTRAS;
  };
  // Se miden solo el 70 % central de cada lado: las esquinas pueden ser redondeadas.
  const mx = (x1 - x0) * 0.15; const my = (y1 - y0) * 0.15;
  const lados = [
    lado(true, y0, x0 + mx, x1 - mx, bandaY),
    lado(false, x1, y0 + my, y1 - my, bandaX),
    lado(true, y1, x0 + mx, x1 - mx, bandaY),
    lado(false, x0, y0 + my, y1 - my, bandaX),
  ];

  // Interior del documento: nitidez (Laplaciano), contraste y brillo.
  const ix0 = Math.round(x0 + (x1 - x0) * 0.12); const ix1 = Math.round(x1 - (x1 - x0) * 0.12);
  const iy0 = Math.round(y0 + (y1 - y0) * 0.12); const iy1 = Math.round(y1 - (y1 - y0) * 0.12);
  let n = 0; let suma = 0; let suma2 = 0; let lap = 0; let lap2 = 0;
  for (let y = iy0; y < iy1; y += 1) {
    for (let x = ix0; x < ix1; x += 1) {
      const i = y * w + x;
      const v = g[i];
      const l = 4 * v - g[i - 1] - g[i + 1] - g[i - w] - g[i + w];
      n += 1; suma += v; suma2 += v * v; lap += l; lap2 += l * l;
    }
  }
  const brillo = n ? suma / n : 0;
  const contraste = n ? Math.sqrt(Math.max(0, suma2 / n - brillo * brillo)) : 0;
  const nitidez = n ? lap2 / n - (lap / n) ** 2 : 0;

  const buenos = lados.filter((v) => v >= 0.6).length;
  const flojos = lados.filter((v) => v < 0.35).length;
  let motivo = '';
  if (brillo < 45) motivo = 'oscuro';
  else if (buenos < 3 || flojos > 0) motivo = buenos >= 2 ? 'ajustar' : 'buscar';
  else if (contraste < 14) motivo = 'vacio';
  else if (nitidez < 60) motivo = 'borroso';
  return { lados, nitidez, contraste, brillo, ok: !motivo, motivo };
}

export const MENSAJES_DETECCION = {
  buscar: 'Posiciona bien el documento en el recuadro',
  ajustar: 'Acerca o aleja el documento hasta que sus bordes coincidan con el recuadro',
  oscuro: 'Hay poca luz. Busca un lugar más iluminado',
  vacio: 'No vemos el documento. Ubícalo dentro del recuadro',
  borroso: 'La imagen está borrosa. Mantén el teléfono quieto',
  ok: 'Documento detectado. No lo muevas…',
};
