import os; ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
from playwright.sync_api import sync_playwright
import io
from PIL import Image,ImageDraw
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={'width':960,'height':480}); pg.goto('file://'+ROOT+'/test/looks.html')
    pg.evaluate("()=>{document.body.innerHTML='<canvas id=c style=\"width:960px;height:480px;display:block\"></canvas>';Eyes.start(document.getElementById('c'),true)}")
    ls=pg.evaluate("Eyes.looks"); ims=[]
    for l in ls:
        pg.evaluate("l=>{Eyes.look(l);Eyes.noBlink(99999);Eyes.gaze(l=='thinking'?.5:l=='suspicious'?.6:l=='smug'?.4:0,l=='thinking'?-.6:0);Eyes.tick(1500)}",l)
        im=Image.open(io.BytesIO(pg.screenshot())).convert('RGB').resize((400,200)); ImageDraw.Draw(im).text((6,4),l,fill='white'); ims.append(im)
        if l=='neutral': pg.screenshot(path=ROOT+'/test/neutral.png')
    o=Image.new('RGB',(1600,200*((len(ims)+3)//4)))
    for i,m in enumerate(ims): o.paste(m,(i%4*400,i//4*200))
    o.save(ROOT+'/test/looks.png')
