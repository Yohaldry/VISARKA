from kokoro_onnx import Kokoro
import soundfile as sf, json, numpy as np
k=Kokoro('/home/claude/src/models/kokoro.onnx','/home/claude/src/models/voices.bin')
L=[
"Bienvenido al panel de barberías de VISARKA. En este tutorial te explico todo, paso a paso: desde vincular a tus barberos, hasta desvincularlos.",
"Para entrar, regístrate como establecimiento en el portal profesional, e inicia sesión con tu correo.",
"A la izquierda tienes todas las secciones: Resumen, Agenda, Clientes, Equipo, Finanzas, Servicios, Inventario, Marketplace y Ajustes. Y arriba, el botón Nueva cita.",
"Empieza por Ajustes. Sube la foto o el logo, y escribe el nombre de tu barbería, el WhatsApp, la ciudad y la dirección.",
"Estando en tu barbería, haz clic en Usar mi ubicación. Así apareces en Barberías cerca de ti.",
"Luego, define el horario de atención. Es el horario base; los turnos de cada barbero se ajustan después, en Equipo.",
"Abajo está tu enlace de reservas. Cópialo y compártelo en Instagram o WhatsApp, para que tus clientes agenden solos.",
"Ahora, Servicios. Haz clic en Nuevo servicio, escribe el nombre y el precio, elige la duración y un color, y guarda. Puedes editarlos o eliminarlos cuando quieras.",
"Vamos con lo más importante: tu equipo. Entra a Equipo, y haz clic en Vincular barbero.",
"Escribe el correo con el que tu barbero se registró en VISARKA, y haz clic en Buscar. Si no aparece, pídele que primero se registre como barbero.",
"Cuando aparezca, define su comisión: el porcentaje de cada servicio que le corresponde. Y haz clic en Enviar invitación.",
"Su tarjeta queda con Invitación pendiente. El barbero la acepta desde la campana de su panel, y desde ese momento, ya hace parte de tu equipo.",
"En cada tarjeta ves su comisión, los días que trabaja, y su turno de hoy. Haz clic en Turnos y comisión, para configurarlo.",
"Activa los días que trabaja, y pon su hora de entrada y de salida.",
"Agrega también sus días libres, vacaciones, permisos o incapacidades. Si quieres, ajusta su comisión, y haz clic en Guardar turnos.",
"Ahora, la Agenda. Ves una columna por cada barbero, con todas sus citas del día.",
"Para agendar, haz clic en Nueva cita, o en un espacio vacío de la columna del barbero.",
"Escribe el celular del cliente. Si ya es tu cliente, lo encontramos. Si es nuevo, escribe su nombre y apellido, y queda guardado solo.",
"Elige el barbero, y marca los servicios que quieras sumar: el precio y la duración se calculan solos. Elige fecha y hora, y haz clic en Agendar cita.",
"En el calendario, arrastra una cita para cambiar la hora o pasarla a otro barbero. Arrastra el borde, para cambiar la duración.",
"Si haces clic en un espacio libre, también puedes bloquear ese horario. Y las citas personales del barbero, solo él las puede modificar.",
"Haz clic en una cita para ver su detalle. Desde ahí la confirmas, llamas o escribes al cliente por WhatsApp, y haces clic en Iniciar servicio.",
"Al terminar, haz clic en Cobrar y finalizar. Revisa el valor cobrado, agrega la propina, elige el método de pago, y confirma.",
"Así, el servicio se suma a tus finanzas, y la comisión aparece sola en el panel del barbero.",
"Si el cliente no llegó, márcala como No asistió. Si se cancela, elige el motivo. Y si te equivocaste, puedes editarla o moverla.",
"En Resumen, ves tu día de un vistazo: el producido, las citas, las finalizadas, las canceladas, y las comisiones.",
"También tus próximas citas, los barberos que trabajan hoy, la caja por método de pago, y alertas de invitaciones pendientes o stock bajo.",
"En Finanzas, elige el periodo: hoy, semana, quincena, mes, o un rango. Ves tus ingresos, las comisiones, los gastos, y tu utilidad.",
"En Liquidación de barberos, ves cuántos servicios hizo cada uno, su producido, su comisión, lo pagado, y el saldo. Haz clic en Pagar, y el pago queda registrado.",
"Registra tus gastos por categoría, como arriendo o insumos, y descarga tu reporte con el botón Exportar.",
"En Clientes, están todos tus clientes, con sus visitas y lo que han gastado. Solo tú ves sus datos: tus barberos ven la cita, no el contacto completo.",
"En Inventario, registras tus productos con costo, precio y stock mínimo, y anotas entradas y salidas. Te avisamos cuando el stock esté bajo.",
"Y en Marketplace, publicas tus productos en la página principal de VISARKA. Los clientes te los piden por tu WhatsApp.",
"Por último: cómo desvincular a un barbero. Entra a Equipo, y en su tarjeta, haz clic en el botón rojo de desvincular.",
"Confirma con Desvincular. El barbero deja de aparecer en tu equipo y en tu agenda.",
"Lo que facturó hasta hoy queda congelado en tus finanzas, y él sigue con sus propias finanzas. Así, las cuentas quedan claras para los dos.",
"Y también puedes llevar el control desde tu teléfono: el mismo panel, con todo a la mano, estés donde estés.",
"Eso es todo. Si tienes dudas, comenta, y te ayudo a configurar tu barbería.",
]
out=[]
for i,l in enumerate(L):
    s,sr=k.create(l,voice='em_alex',speed=1.12,lang='es'); s=np.asarray(s)
    idx=np.where(np.abs(s)>0.01)[0]; s=s[max(0,idx[0]-400):idx[-1]+1200]
    sf.write(f'vo/l{i:02d}.wav',s,sr); out.append({'text':l,'dur':len(s)/sr})
json.dump(out,open('vo/lines.json','w'),ensure_ascii=False)
print(len(out), sum(o['dur'] for o in out)+0.5*len(out))
