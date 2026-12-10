# VISARKA · Kit de videos diarios

Kit para producir videos verticales de VISARKA (visarka.com), una plataforma de gestión para barberías y barberos: agenda, citas, comisiones, finanzas, domicilios, marketplace. Público: barberías, barberos (también a domicilio) y clientes que buscan barbero. Mercado principal: Colombia y Latinoamérica.

## Marca
- Logo: `assets/logo_icon.png` (la "VA" en degradado morado→azul→cian, fondo transparente), `assets/logo_word_dark.png` (palabra VISARKA oscura, para fondos claros) y `assets/logo_word_white.png` (para fondos oscuros). El logo aparece en todos los videos.
- Colores: degradado `#7c3aed → #3b82f6 → #22d3ee`. Oscuro `#0f172a`, `#06060a`. Dorado premium `#f5c542`. No usar los colores del poste de barbería.
- Tono: cercano, colombiano neutro, confiable. Siempre en español.
- Formato: vertical 1080×1920, 30 fps, de 25 a 60 s. Subtítulos palabra por palabra con la palabra activa resaltada. Música de fondo que baja cuando habla la voz (sidechain). Efectos de sonido en transiciones y clics.

## Voz
Kokoro TTS (offline). Modelos en GitHub Releases (accesible desde el sandbox):
- https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/kokoro-v1.0.onnx
- https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/voices-v1.0.bin
`pip install --break-system-packages kokoro-onnx soundfile librosa`. Voz `em_alex`, `lang='es'`, `speed=1.18`, sin cambio de tono (el usuario la aprobó). Cadena de ffmpeg para la voz: `highpass=f=75,equalizer=f=160:t=q:w=1:g=1.5,equalizer=f=350:t=q:w=1.2:g=-2,equalizer=f=2800:t=q:w=1.3:g=3,highshelf=f=7500:g=-1.5,acompressor=threshold=-24dB:ratio=2:attack=10:release=150,loudnorm=I=-15:TP=-1.5`. Mezcla: música a 0.22–0.30 con `sidechaincompress` contra la voz y `alimiter`.
Escribe "VISARKA" en mayúsculas en el guion (la voz lo pronuncia bien). Usa comas para pausas.

## Cómo se hace un video (lo que ya funcionó)
1. Guion: 6 a 12 frases cortas. Gancho en los primeros 2 segundos. Llamada a la acción al final.
2. Voz: una frase = un archivo wav (ver `scripts/tts_ejemplo.py`). Mide la duración de cada frase; las escenas se cortan con esos tiempos.
3. Animación: una página HTML de 720×1280 con una función `render(t)` determinista (todo depende de `t`, nada de animaciones CSS ni timers). Las plantillas en `templates/` son ejemplos completos que funcionaron; reutiliza sus piezas (subtítulos, mascota SVG, tarjetas, logo, motor de resaltado/cursor).
4. Render: Playwright con `/usr/bin/google-chrome`, viewport 720×1280 y `device_scale_factor=1.5`. Captura JPEG calidad 92 por cuadro, enviada por tubería a ffmpeg (libx264, preset veryfast, crf 18, yuv420p): un archivo por escena, luego concat con `-c copy` y el audio con `-c:v copy` (ver `scripts/render.py`).
5. Revisa cuadros fijos de los momentos más cargados ANTES del render completo (ver `scripts/shot.py`).
6. Audio: música sintetizada con numpy (no hay internet para bajar música), efectos (whoosh, pop, chime, click), voz y mezcla (ver `scripts/audio_*_ejemplo.py`).

## Lo que está funcionando en el nicho (investigación de EE. UU., Canadá y México)
- Transformaciones con "momento héroe" (la revelación final) generan guardados y compartidos.
- Cortes en tendencia para hombre: taper fade (el más pedido), mullet moderno, broccoli cut (rizos arriba y fade a los lados), boy bangs, wolf cut, textura de los 90, trenzas y twists en cabello afro.
- Videos de cultura de barbería, del día a día del barbero y del ambiente del local enganchan más que solo mostrar cortes.
- Humor y POV de barbería, y reacciones del cliente que llaman "cirujano" al barbero.
- Contenido educativo ("cómo peinarte en casa", "qué corte va con tu rostro") posiciona como experto.
- Reaccionar en menos de 48 horas cuando un famoso cambia de corte.
- Fechas clave: Día del Padre, Movember, regreso a clases, diciembre y fin de año.
- El link de reservas en la biografía convierte "quiero ese corte" en una cita en un minuto: es el puente directo a la venta de VISARKA.

## Rotación de formatos (no repetir el mismo formato dos días seguidos en la misma posición)
1. Historia con personajes (antes/después con mascota) — `templates/historia-personajes.html`
2. Premium oscuro (lujo, dorado, tarjetas 3D) — `templates/premium-oscuro.html`
3. Tutorial de pantallas (teléfono o computador) — `templates/tutorial-telefono.html`, `templates/tutorial-computador.html`
4. Curiosidad en pizarra (trazos que se dibujan)
5. Tipografía cinética (frases grandes al ritmo de la voz)
6. Top / ranking con contador
7. Datos y gráficas animadas
8. Mito o realidad / quiz con cuenta regresiva
9. Simulación de chat de WhatsApp
10. Anuncio corto de 6 a 15 s

## Mezcla diaria (3 videos)
- Video 1 — ALCANCE (atraer seguidores): curiosidad, dato perturbador o impactante, mito o realidad, top. Temas de cabello, cortes, historia de la barbería, herramientas, ciencia del pelo, cortes de famosos y tendencias.
- Video 2 — COMUNIDAD (barberos y barberías): humor y POV de barbería, problemas reales del oficio (clientes que no llegan, cuentas de la quincena, citas cruzadas), tips de negocio, frases para barberos.
- Video 3 — VENTA (VISARKA): una función concreta de la plataforma mostrada en pantalla o en una historia (enlace de reservas, agenda por barbero, comisiones automáticas, billetera por quincena, domicilios, marketplace, finanzas e inventario). Termina con "Comenta VISARKA…".
Los datos "perturbadores" deben ser reales y verificables (búscalos en la web y confírmalos). Nada de gore, ni miedo médico falso, ni burlas a grupos.

## Funciones reales de VISARKA (fuente: el repositorio)
- Barberías: resumen del día, agenda con una columna por barbero (arrastrar para mover o alargar, bloquear horarios), nueva cita por celular (el cliente se crea solo), detalle de cita (confirmar, iniciar, cobrar y finalizar con propina y método de pago, no asistió, cancelar con motivo), equipo (vincular barbero por correo con comisión, turnos, días libres, desvincular con números congelados), finanzas (periodos, liquidación de barberos con botón Pagar, gastos por categoría, exportar), clientes (privados de la barbería), servicios, inventario (entradas, salidas, stock bajo), marketplace (productos en la página principal con pedidos por WhatsApp), ajustes (logo, ubicación para "Barberías cerca de ti", horario base, enlace de reservas).
- Barberos: billetera por quincena con meta diaria, propinas, egresos y comisiones por productos; servicio independiente o producido del día; vinculación con barbería (las citas finalizadas suman solas con su comisión y solo la barbería las modifica); agenda y calendario; domicilios (zonas, horarios disponibles, interruptor para recibir solicitudes, aceptar, en camino → llegué → iniciar → finalizar); clientes, ranking, comunidad, asesoría visagista; link de reservas.
Los nombres y cifras que aparezcan en pantalla son de ejemplo.

## Calendario de publicación (1 video por día)
El usuario publica UN video por día. Se producen 3 por día para ir adelantando, así que cada video lleva asignada su fecha de publicación:
- Lee la columna "Publicar el" de `historial.md` y toma la fecha más reciente asignada. Los 3 videos nuevos van en los 3 días siguientes a esa fecha (si el historial no tiene fechas asignadas o la última es anterior a hoy, empieza por hoy).
- Orden dentro de esos 3 días: alterna para que nunca salgan dos videos de venta seguidos. Patrón base por día: Alcance, Comunidad, Venta, y que cada día de calendario sea distinto del anterior en tipo y formato.
- Si una fecha cae en una fecha especial (Navidad, Año Nuevo, Día del Padre, regreso a clases, Movember), adapta ese video a la fecha.
- Nombres de archivo con la fecha de publicación al inicio: `2026-12-12 VISARKA Alcance - <tema>.mp4` (solo letras, números, espacios, guion y punto).

## Algoritmos: cómo posicionar cada video (aplícalo al guion, la edición y la descripción)
- Lo que más pesa en las tres redes es el tiempo de visualización y que se vea completo. En TikTok se habla de llegar a ~70 % de finalización para que el video pase a públicos más grandes; las vistas de menos de 5 segundos cuentan como "skip".
- Instagram Reels: watch time, "sends per reach" (envíos por DM) y likes por alcance. Los envíos por DM pesan más que los likes para llegar a no seguidores.
- TikTok también funciona como buscador: palabras clave habladas, escritas en pantalla y en la descripción (ej. "taper fade", "barbería Bogotá", "agenda para barberos").
- Reglas para cada video:
  1. Gancho en 1–2 s (texto grande + voz) que abra una pregunta o una tensión; nada de logos lentos al inicio.
  2. Duración: alcance de 20 a 35 s; comunidad de 20 a 40 s; venta de 30 a 50 s. Ritmo con un cambio visual cada 1,5–2,5 s.
  3. Final que conecte con el inicio (loop) para que lo vuelvan a ver.
  4. Texto en pantalla todo el tiempo (subtítulos) y el tema escrito en los primeros segundos.
  5. Disparador de envío: una línea tipo "Mándaselo a tu barbero" o "Etiqueta al que siempre llega tarde" (DM y compartidos).
  6. Disparador de comentario: pregunta cerrada fácil ("¿Taper o mullet? Comenta") o "Comenta VISARKA".
  7. Audio original (voz propia), sin marcas de agua de otras apps.
- En el mensaje de entrega incluye para cada video 3 consejos de publicación: el comentario para fijar como primero, la pregunta para responder a los comentarios en la primera hora y la palabra clave principal para la búsqueda.

## Horario sugerido de publicación (hora de Colombia, Bogotá)
Elige la hora según el día de la semana y el público del video, y entrégala en el mensaje para cada red:
- TikTok: entre semana de 7:00 a 9:00 p. m.; sábado de 3:00 a 5:00 p. m.; domingo cerca de las 9:00 a. m.
- Instagram Reels: entre semana de 12:00 a 1:30 p. m. o de 6:00 a 9:00 p. m.; martes y miércoles son los días más fuertes.
- Facebook Reels: entre semana de 1:00 a 3:00 p. m. o de 7:00 a 9:00 p. m.
- Videos para barberos y barberías (comunidad y venta): el barbero trabaja de día, así que prefiere de 8:30 a 9:30 p. m. (después de cerrar) o de 7:00 a 8:30 a. m. (antes de abrir).
- Videos de alcance para clientes: de 7:00 a 9:00 p. m. entre semana y la tarde del sábado.
- Si es una sola publicación para las tres redes al mismo tiempo, da una "hora única recomendada" y luego la ideal de cada red.
- Programa la publicación 15–30 minutos antes del pico, y responde comentarios en la primera hora.
- Recuérdale al usuario que, después de 2 a 4 semanas, la mejor hora real sale de sus propias estadísticas (TikTok Studio → Seguidores; Instagram → Estadísticas → Actividad de la audiencia). Si te da esos datos, úsalos por encima de esta tabla.

## Portada de cada video (obligatoria)
Por cada video genera una imagen de portada JPG de 1080×1920, renderizada desde HTML con Playwright como un cuadro más, y revísala antes de entregarla:
- Título del tema en 3 a 6 palabras, enorme (110–170 px), muy grueso (Poppins 900 o similar), con una palabra resaltada (color, fondo marcador o contorno). Un subtítulo corto opcional.
- Estilo muy llamativo y distinto cada día: degradados intensos, sombras largas, texto con contorno o efecto 3D, stickers, flechas, círculos rojos de "mira esto", emojis grandes, número gigante para tops ("TOP 5"), signos de interrogación para mitos, y contraste máximo.
- El logo de VISARKA visible (icono + palabra) pero sin tapar el título.
- Zona segura: todo lo importante dentro del recuadro central de 1080×1350 (Instagram recorta la portada a 4:5 en el perfil y TikTok a 3:4). Deja libres los 250 px de abajo y los 150 px de arriba.
- Coherente con el contenido del video (mismo tema y estilo visual), sin prometer algo que el video no muestra.
- Nombre de archivo: el mismo del video, terminado en ` - portada.jpg`.
- Indica en el mensaje cómo usarla: en Instagram, "Editar portada → Agregar desde la galería"; en TikTok, "Seleccionar portada → Subir"; en Facebook, "Miniatura → Subir imagen".

## Entrega
Por cada video: el .mp4, su portada .jpg, su fecha de publicación (día de la semana y fecha), la hora sugerida de publicación (única y por red), una descripción corta (2 o 3 líneas con gancho y "Comenta VISARKA…") y 5 hashtags. Envía los 3 mp4 con SendUserFile y luego un mensaje ordenado por fecha de publicación ("📅 Viernes 12 de diciembre — …") con la descripción y los hashtags de cada uno, listos para copiar. Al final del mensaje indica hasta qué fecha queda cubierto el calendario.
Historial: antes de elegir temas, lee `video-kit/historial.md` (rama `video-kit`) y no repitas temas ni ganchos de los últimos 30 días. Al terminar, agrega una línea por video (fecha de creación, fecha de publicación, tipo, formato, tema, gancho) y haz commit y push solo de ese archivo a la rama `video-kit`. Nunca toques la rama principal ni otros archivos del proyecto.
