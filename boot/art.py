"""Draws Twerp's power-on logo (the bootloader's 315x170 slot) and his Android boot animation."""
from playwright.sync_api import sync_playwright
from PIL import Image,ImageChops
import io,zlib,struct,zipfile,os,shutil
W,H=640,320; FPS=15; SLOT=6105
def page(p,w,h):
    g=p.chromium.launch().new_page(viewport={'width':w,'height':h}); g.goto('file://'+os.path.dirname(os.path.dirname(os.path.abspath(__file__)))+'/test/looks.html')
    g.evaluate("([w,h])=>{document.body.innerHTML='<canvas id=c style=\"width:'+w+'px;height:'+h+'px;display:block\"></canvas>';Eyes.start(document.getElementById('c'),true);Eyes.noBlink(1e9)}",[w,h]); return g
shot=lambda g:Image.open(io.BytesIO(g.screenshot())).convert('RGB')
FADE=Image.new('L',(W,H)); FADE.putdata([int(255*min(1,y/44,(H-1-y)/44,x/60,(W-1-x)/60)) for y in range(H) for x in range(W)]); FADE=FADE.convert('RGB')
fade=lambda im:ImageChops.multiply(im,FADE)
def logo(g):
    # No glow here: it would end in a hard box at the edge of the slot.
    g.evaluate("(()=>{const o=CanvasRenderingContext2D.prototype.drawImage;CanvasRenderingContext2D.prototype.drawImage=function(i,x,y,w,h){if(i.width===256&&w>150)return;return o.apply(this,arguments)}})()")
    # Flat colors: the slot is only 6 KB, and the bootloader reads exactly this size once unpacked.
    g.evaluate("Eyes.place(.5,.5,1.64);Eyes.look('neutral');Eyes.tick(2500)"); im=shot(g)
    for n in (64,56,48,40,36,32,28,24,20,16,12,8):
        q=im.quantize(n,dither=Image.Dither.NONE).convert('RGB'); q=q.point(lambda v:0 if v<14 else v); raw=b''.join(bytes((b,gg,r,255)) for r,gg,b in q.get_flattened_data()); assert len(raw)==315*170*4
        z=min(((lambda c:c.compress(raw)+c.flush())(zlib.compressobj(9,zlib.DEFLATED,15,9,k)) for k in (0,1,2)),key=len)
        if len(z)+12<=SLOT: print('logo',n,'colors',len(z)+12,'of',SLOT); q.save('logo.png'); d=struct.pack('<III',1,len(z)+12,12)+z; open('twerp-wordmark.bin','wb').write(d+bytes(SLOT-len(d))); return
    raise SystemExit('logo does not fit')
def anim(g):
    g.evaluate("CanvasRenderingContext2D.prototype.fillText=()=>{}")
    s0=1.64*170/320*min(315*.48,170)/170/(min(W*.48,H)/H); fr=[]
    def run(js,sec):
        g.evaluate(js)
        for _ in range(round(sec*FPS)): g.evaluate("Eyes.tick(1000/15)"); fr.append(fade(shot(g)))
    g.evaluate(f"Eyes.place(.5,.5,{s0});Eyes.look('neutral');Eyes.tick(3000)")
    run("0",.3); run("Eyes.blink()",.5); run("Eyes.look('sleepy')",.8); run("Eyes.look('asleep')",.7); run("Eyes.look('surprised');Eyes.place(.5,.5,1.05);Eyes.bounce(3)",.8); run("Eyes.look('happy')",.8); a=fr; fr=[]
    def run(js,sec):
        g.evaluate(js)
        for _ in range(round(sec*FPS)): g.evaluate("Eyes.tick(1000/15)"); fr.append(fade(shot(g)))
    run("Eyes.look('neutral');Eyes.gaze(-.8,.05)",.9); run("Eyes.gaze(.8,-.05)",1); run("Eyes.gaze(0,0);Eyes.blink()",.7); run("Eyes.look('bored');Eyes.gaze(0,-.3)",1); run("Eyes.look('happy');Eyes.gaze(0,0)",.8)
    return a,fr
def pack(name,parts,turn):
    w,h=(W,H) if not turn else (H,W)
    with zipfile.ZipFile(name,'w',zipfile.ZIP_STORED) as z:
        z.writestr('desc.txt',f'{w} {h} {FPS}\nc 1 0 part0\np 0 0 part1\n')
        for k,f in enumerate(parts):
            for i,im in enumerate(f):
                o=io.BytesIO(); (im.rotate(turn,expand=True) if turn else im).quantize(96,dither=Image.Dither.FLOYDSTEINBERG).save(o,'PNG'); z.writestr(f'part{k}/{i:03d}.png',o.getvalue())
    print(name,os.path.getsize(name)//1024,'KB',[len(x) for x in parts])
with sync_playwright() as p: logo(page(p,315,170))
with sync_playwright() as p: P=anim(page(p,W,H))
for t,n in ((0,'normal'),(90,'left'),(270,'right')): pack(f'bootanimation-{n}.zip',P,t)
S=Image.new('RGB',(960*2,480*2+4),'#555')
def scr(im): o=Image.new('RGB',(960,480)); o.paste(im,((960-im.width)//2,(480-im.height)//2)); return o
for i,im in enumerate((Image.open('logo.png').convert('RGB'),P[0][24],P[0][42],P[1][8])): S.paste(scr(im),(i%2*962,i//2*482))
S.save('sheet.png'); f=[scr(x).resize((480,240)) for x in P[0]+P[1]*2]; f[0].save('preview.gif',save_all=True,append_images=f[1:],duration=66,loop=0)
