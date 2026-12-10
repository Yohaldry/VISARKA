import json
from playwright.sync_api import sync_playwright
L=[{'text':t,'dur':3.5} for t in ["Barbero, esto te va a volar la cabeza.","Hoy te muestro cinco errores que vacían tu barbería.","Error uno: anotar citas en un cuaderno.","Tres planes, tres precios, una sola solución.","Herramientas que usan las barberías top.","El ochenta por ciento de clientes agenda por el celular.","Los cinco errores, en una lista.","Así se ve desde el celular.","Antes y después de VISARKA.","Únete a más de cuatrocientos barberos."]]
S=[{'type':'title','from':0,'to':0,'small':'OJO BARBERO','big':'TE VA A VOLAR','accent':'VOLAR'},{'type':'mascot','from':1,'to':1,'say':'5 errores que vacían tu barbería 😱','pose':'wave'},{'type':'mascot','from':2,'to':2,'say':'¿Citas en cuaderno? 🙈','pose':'think','side':'right'},{'type':'cards','from':3,'to':3,'items':[['Agenda','24/7','Tus clientes reservan solos'],['Comisiones','Auto','Se calculan solas'],['Caja','Hoy','Por método de pago']]},{'type':'icons','from':4,'to':4,'items':[['📅','Agenda'],['💈','Equipo'],['💰','Finanzas'],['🛍️','Tienda'],['🛵','Domicilios']]},{'type':'stat','from':5,'to':5,'value':80,'suffix':'%','label':'de los clientes prefiere agendar por el celular'},{'type':'list','from':6,'to':6,'title':'5 errores','items':['Citas en cuaderno','Cuentas a mano','Sin link de reservas','No cobrar propinas','Sin control de stock']},{'type':'phones','from':7,'to':7,'items':[['📅','Agenda'],['💵','Cobrar'],['📊','Resumen'],['🔗','Reservas']]},{'type':'compare','from':8,'to':8,'left':['SIN VISARKA',['Citas cruzadas','Cuentas a mano','Clientes perdidos']],'right':['CON VISARKA',['Reservas solas','Comisiones claras','Más clientes']]},{'type':'crowd','from':9,'to':9,'big':'ÚNETE A +400'}]
h=open('youtube-monitor.html').read().replace('__LINES__',json.dumps(L,ensure_ascii=False)).replace('__SCENES__',json.dumps(S,ensure_ascii=False))
open('t.html','w').write(h)
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/google-chrome');pg=b.new_page(viewport={'width':1280,'height':720})
    e=[];pg.on('pageerror',lambda x:e.append(str(x)))
    pg.goto('file://file://CARPETA/t.html');pg.wait_for_timeout(500)
    cuts=pg.evaluate('CUTS')
    for i in range(10):
        t=cuts[i]+(cuts[i+1]-cuts[i])*0.7
        pg.evaluate(f'render({t})');pg.screenshot(path=f's{i}.jpg',type='jpeg',quality=80)
    pg.evaluate("thumb({l1:'5 errores que',l2:'vacían tu barbería',emoji:'😱',badge:'¡EL #3 ES EL PEOR!'})");pg.screenshot(path='thumb.jpg',type='jpeg',quality=90)
    print(e);b.close()
from PIL import Image
s=Image.new('RGB',(640*3,360*4))
for i in range(10): s.paste(Image.open(f's{i}.jpg').resize((640,360)),((i%3)*640,(i//3)*360))
s.paste(Image.open('thumb.jpg').resize((640,360)),(640,1080));s.save('sheet.jpg',quality=82)
