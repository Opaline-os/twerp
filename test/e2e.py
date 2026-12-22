import os; ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
import asyncio,json,base64,io,sys,datetime,math,struct,urllib.request
from aiohttp import web
from PIL import Image,ImageDraw
from playwright.async_api import async_playwright
import mock
OUT=ROOT+'/test/shots/'; import os; os.makedirs(OUT,exist_ok=True)
INIT="""window.__cfg=%s;window.__b=[];window.Native={getConfig:()=>JSON.stringify(window.__cfg),setConfig:j=>{window.__cfg=JSON.parse(j)},
startMic(g){let n=0;this.t=setInterval(()=>{let a=new Uint8Array(2048);for(let i=0;i<1024;i++){let v=Math.sin((n*1024+i)/11)*9000|0;a[i*2]=v&255;a[i*2+1]=v>>8&255}n++;onMic(btoa(String.fromCharCode(...a)),.3+.3*Math.random(),n<25?900:20)},64);return true},stopMic(){clearInterval(this.t)},
fetch(id,u){fetchTTS(u).then(b=>onFetch(id,b))},speak(id,e,t,w){window.__who=[e,w];speakTTS(e,t).then(b=>b[0]=='!'?onFetch(id,null,b):onFetch(id,b))},setWake(on,s,f,w,l){this.on=on;this.w=s;this.f=f;this.l=l},pauseWake(p){this.pw=p},setBrightness(v){window.__b.push(v)},setVolume(v){this.v=v},getVolume(){return this.v||.5},openDashboard(p){window.__dash=p},openAndroidSettings(){},openLauncher(){}};"""
def wx():
    now=datetime.datetime(2026,12,21,17,0); H=[now.replace(hour=0)+datetime.timedelta(hours=i) for i in range(144)]
    return {'current':{'time':'2026-12-21T17:15','temperature_2m':33.6,'apparent_temperature':26.2,'relative_humidity_2m':80,'weather_code':73,'wind_speed_10m':9.3,'is_day':1},
     'hourly':{'time':[h.strftime('%Y-%m-%dT%H:%M') for h in H],'temperature_2m':[30+6*math.sin(h.hour/4) for h in H],'weather_code':[[73,3,61,2,0][i//5%5] for i in range(144)],'precipitation_probability':[i*7%90 for i in range(144)],'is_day':[int(7<h.hour<18) for h in H]},
     'daily':{'time':['2026-12-%d'%(21+i) for i in range(6)],'weather_code':[73,3,61,95,1,0],'temperature_2m_max':[36,41,44,39,31,28],'temperature_2m_min':[27,30,35,28,19,17],'precipitation_probability_max':[70,20,80,60,5,0],'sunrise':['2026-12-%dT08:06'%(21+i) for i in range(6)],'sunset':['2026-12-%dT17:24'%(21+i) for i in range(6)]}}
def jpg(c):
    im=Image.new('RGB',(960,640),c); d=ImageDraw.Draw(im); d.ellipse((330,170,630,470),fill='white'); b=io.BytesIO(); im.save(b,'JPEG'); return b.getvalue()
PAGES={str(i):{'index':i,'title':t,'imageinfo':[{'thumburl':f'https://upload.wikimedia.org/{i}.jpg','mime':'image/jpeg','width':2000,'height':1400}]} for i,t in enumerate(['File:Red panda in a tree.jpg','File:Ailurus_fulgens_eating.jpg','File:nude study.jpg','File:Red panda cub.png'],1)}
ok=0
def check(n,c,x=''):
    global ok; print(('PASS ' if c else 'FAIL ')+n,x if not c else ''); ok+= not c
async def main():
    r=web.AppRunner(mock.app); await r.setup(); await web.TCPSite(r,'127.0.0.1',8199).start()
    async with async_playwright() as p:
        b=await p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required']); cfg={'url':'http://127.0.0.1:8199/','token':'good','nightOn':False,'dash':'/twerp-home','antics':'calm','follow':False}
        async def page(cfg):
            c=await b.new_context(viewport={'width':960,'height':480},timezone_id='America/Indianapolis'); g=await c.new_page(); g.errs=[]
            g.on('pageerror',lambda e:g.errs.append(str(e))); g.on('console',lambda m:g.errs.append(m.text) if m.type=='error' else None)
            async def tts(u): return base64.b64encode(await asyncio.to_thread(lambda:urllib.request.build_opener(urllib.request.ProxyHandler({})).open(u).read())).decode()
            async def spk(e,t):
                def go():
                    o=urllib.request.build_opener(urllib.request.ProxyHandler({}))
                    try: p=json.load(o.open(urllib.request.Request('http://127.0.0.1:8199/api/tts_get_url',json.dumps({'engine_id':e,'message':t}).encode(),{'Content-Type':'application/json'})))['path']
                    except Exception as x: return '!'+str(x)
                    return base64.b64encode(o.open('http://127.0.0.1:8199'+p).read()).decode()
                return await asyncio.to_thread(go)
            await g.expose_function('speakTTS',spk); await g.expose_function('fetchTTS',tts); await g.add_init_script(INIT%json.dumps(cfg))
            H={'Access-Control-Allow-Origin':'*'}
            await g.route('https://api.open-meteo.com/**',lambda t:t.fulfill(json=wx(),headers=H)); await g.route('https://commons.wikimedia.org/**',lambda t:t.fulfill(json={'query':{'pages':PAGES}},headers=H))
            st=[{'name':'Jazz %d'%i,'tags':'jazz','codec':'MP3','hls':0,'url_resolved':'http://127.0.0.1:8199/api/tts_proxy/x.wav?%d'%i} for i in range(4)]
            await g.route('https://de1.api.radio-browser.info/**',lambda t:t.fulfill(status=500)); await g.route('https://de2.api.radio-browser.info/**',lambda t:t.fulfill(json=st if 'jazz' in t.request.url else [],headers=H))
            for h in('fi1','nl1'): await g.route(f'https://{h}.api.radio-browser.info/**',lambda t:t.fulfill(json=[],headers=H))
            async def jf(t):
                u=t.request.url
                if '/stream' in u: await t.fulfill(body=mock.wav(),content_type='audio/wav',headers=H)
                else: await t.fulfill(json={'Items':[{'Id':'a1','Name':'Click I Agree','Type':'Audio','Artists':['King Mustard']}] if 'click' in u.lower() else []},headers=H)
            await g.route('http://jelly.test/**',jf)
            await g.route('https://upload.wikimedia.org/**',lambda t:t.fulfill(body=jpg((180,70,30)),content_type='image/jpeg')); await g.goto('file://'+ROOT+'/assets/index.html'); return g
        g=await page(cfg); ev=g.evaluate; shot=lambda n:g.screenshot(path=OUT+n+'.png')
        async def until(f,t=12):
            for _ in range(int(t*20)):
                if await ev(f'!!({f})'): return
                await g.wait_for_timeout(50)
            raise Exception('timed out: '+f+' mode='+await ev('mode')+str(g.errs))
        await until("ha.state==='on'&&wx"); await g.wait_for_timeout(900); check('connects and gets weather',await ev("$('wtemp').textContent")=='34°')
        await ev("clearTimeout(anticT);seq++;rest()"); await g.wait_for_timeout(700); await shot('1-home')
        a=await ev("home.style.transform"); await g.wait_for_timeout(1100); b2=await ev("home.style.transform"); check('clock shifts each second',a!=b2,(a,b2))
        await g.mouse.click(480,440); await until("mode==='listening'"); await g.wait_for_timeout(500); await shot('2-listening'); await until("mode==='thinking'"); await g.wait_for_timeout(350); await shot('3-thinking'); await until("mode==='speaking'"); await g.wait_for_timeout(700); await shot('4-speaking')
        check('mic audio reached HA',mock.LOG['audio']>30000 and mock.LOG['ended']==1,mock.LOG); check('question sent with background',mock.LOG['texts'][0].endswith('They just said: tell me a joke') and 'You are Twerp' in mock.LOG['texts'][0] and 'Snow' in mock.LOG['texts'][0] or 'snow' in mock.LOG['texts'][0],mock.LOG['texts']); check('tag stripped, fast voice used',mock.LOG['fast'][0][:2]==('tts.piper','Why do programmers hate nature? Too many bugs.'),mock.LOG['fast']); check('laughs',await ev("Eyes.current()")=='laugh'); await until("mode==='idle'")
        async def say(t,reply=None):
            mock.HEAR['text']=t
            if reply: mock.REPLY['text']=reply
            await ev("closeAll();listen()"); await until("mode==='listening'"); await until("mode!=='listening'")
        await say('Show me pictures of a red panda.'); await until("pics&&$('pic').style.opacity==1"); await g.wait_for_timeout(700); await shot('5-pictures'); check('bad title filtered',await ev("pics.list.length")==3); await until("mode==='idle'"); await ev('clearTimeout(picT);pics.i=0'); await g.mouse.move(800,200); await g.mouse.down(); await g.mouse.move(500,200,steps=4); await g.mouse.up(); check('swipe changes picture',await ev("pics.i")==1); 
        await say('tell me about red pandas','They are tiny fire foxes. [show: red panda] [love]'); await until("pics"); check('AI can show pictures',True); await until("mode==='idle'")
        await say('Set a timer for twelve minutes'); await until("mode==='speaking'"); check('timer',await ev("timers.length===1&&timers[0].len")==720); await until("mode==='idle'"); await g.wait_for_timeout(2800); await ev("clearTimeout(anticT);seq++;Eyes.look('smug');Eyes.gaze(-.6,-.1)"); await g.wait_for_timeout(500); await shot('6-timer')
        mock.REPLY['stream']=1; k=len(mock.LOG['fast']); await say('tell me a story','[smug] Once there was a fox. It ate 3.5 pies and then it slept for a very long time under the old oak tree by the river. The end!'); await until("mode==='speaking'"); t1=asyncio.get_event_loop().time(); early=await ev("live!==null"); await until("mode==='idle'",20); L=mock.LOG['fast'][k:]; check('starts talking before the answer is finished',early); check('sentences in order',[x[1] for x in L]==['Once there was a fox.','It ate 3.5 pies and then it slept for a very long time under the old oak tree by the river.','The end!'],L); check('timing shown','answered in' in await ev('lastTook')); print(await ev('lastTook'))
        mock.SLOW['fast']=500; k=len(mock.LOG['tts']); await say('hello','Hey.'); await until("mode==='speaking'"); check('falls back to another voice',mock.LOG['tts'][k:]==['Hey.'],mock.LOG['tts']); await until("mode==='idle'"); check('says why','500' in await ev('voiceErr')); mock.SLOW['fast']=200; await ev('lastBad={}')
        await ev("window.__n=0;(()=>{let o=AudioContext.prototype.createBufferSource;AudioContext.prototype.createBufferSource=function(){if(__n++===0)this.suspend();return o.call(this)};let r=AudioContext.prototype.resume;AudioContext.prototype.resume=function(){return __n?r.call(this):r.call(this)}})()"); await say('hi again','Yo.'); await until("__n>=2",8); check('dead speaker is restarted',True); await until("mode==='idle'")
        check('wake word armed',await ev("Native.w")==0 and await ev("Native.on") and await ev("Native.pw===false")); n=len(mock.LOG['texts']); mock.HEAR['text']='Twerp, how tall is a giraffe?'; mock.REPLY['text']='Very.'; await ev("openView('weather');onWake()"); check('Hey Twerp starts listening',await ev("mode==='listening'&&!view&&Native.pw===true")); await until("mode==='speaking'"); check('his name is cut from the question',mock.LOG['texts'][-1].endswith('how tall is a giraffe?'),mock.LOG['texts'][n:]); await ev("onWake()"); check('ignores his name while talking',await ev("mode==='speaking'")); await until("mode==='idle'"); check('other names on while awake',await ev('Native.l<99')); await ev("cfg.wake='off';ears()"); check('can be turned off',await ev("Native.on===false")); await ev("cfg.wake='normal';ears()")
        n=len(mock.LOG['texts']); await say('turn on the strip lights','Turned on the lights.'); await until("mode==='speaking'"); check('light requests go to HA',mock.LOG['texts'][n:]==['turn on the strip lights']); await until("mode==='idle'")
        await say(None); await g.wait_for_timeout(300); check('silence handled',await ev("mode==='idle'&&$('caption').textContent")=="Didn't catch that.")
        await ev("timers=[];cfg.follow=true;convoAt=0;chat=[];unseen=[]"); mock.HEAR['text']='set a timer'; await ev('listen()'); await until("mode==='speaking'"); mock.HEAR['text']='One second.'; await until("timers.length===1&&timers[0].len===1||mode==='ringing'"); check('timer for how long -> one second',True); mock.HEAR['text']=None; await until("mode==='ringing'"); await ev('quiet()'); await until("mode==='idle'"); await ev('hush()')
        mock.HEAR['text']='my favorite color is mustard yellow'; mock.REPLY['text']='Bold choice.'; await ev('listen()'); await until("mode==='speaking'"); mock.HEAR['text']='why'; mock.REPLY['text']='Because. [timer: 10 minutes pizza] [music: jazz]'; check('keeps the timer talk in his memory','One second' in mock.LOG['texts'][-1],mock.LOG['texts'][-1]); await until("mode==='listening'"); check('listens again without his name',await ev('soft')); await until("mode==='speaking'"); check('follow up goes to the same chat',mock.LOG['texts'][-1]=='why',mock.LOG['texts'][-1]); mock.HEAR['text']=None
        await until("timers.some(t=>t.len===600&&t.name==='pizza')"); check('AI can set timers',True); await until("music.on"); check('AI can play music',True); await until("mode==='idle'"); await g.wait_for_timeout(400); await until("mode==='idle'"); check('silence after a chat is quiet',True); await ev('cfg.follow=false;timers=[];keep();music.stop()')
        await say('play some jazz'); await until("music.on&&mode==='speaking'"); check('radio survives a dead server',await ev("music.now.by")=='Radio'); await until("mode==='idle'"); await g.wait_for_timeout(3000); await ev("clearTimeout(anticT)"); await shot('8-music'); check('sound is playing',await ev("!$('np').hidden")); await say('pause'); await until("mode==='idle'"); check('pause',await ev('music.paused')); await say('stop the music'); await until("!music.on"); check('stop music',True)
        await ev("cfg.jf='http://jelly.test';cfg.jfkey='k'"); await say('play Click I Agree'); await until("music.on"); check('plays his own song',await ev("music.now.t+music.now.by")=='Click I AgreeKing Mustard'); await until("mode==='speaking'"); await until("mode==='idle'"); await ev("music.stop();cfg.jf=''")
        await say('play zzqx blorp'); await until("mode==='speaking'"); check('says when it finds nothing',"couldn't find" in await ev("$('caption').textContent")); await until("mode==='idle'")
        await say('remember that my dog is named Biscuit'); await until("mode==='speaking'"); await until("mode==='idle'"); mock.REPLY['text']='Biscuit.'; await say("who is my dog"); await until("mode==='speaking'"); check('remembers facts','named biscuit' in mock.LOG['texts'][-1],mock.LOG['texts'][-1]); await until("mode==='idle'")
        for v in('weather','lights','timers','settings'): await ev(f"openView('{v}')"); await g.wait_for_timeout(900); await shot('7-'+v)
        await ev("document.querySelector('.cast').scrollIntoView()"); await g.wait_for_timeout(200); await shot('7-voices'); await g.click('.cast >> text=Alan'); await until("mode==='speaking'"); check('voice picker',await ev('__who.join()')=='tts.piper,en_GB-alan-medium' and await ev("cfg.got['en_GB-alan-medium']")==1); await ev('cfg.pitch=1.3;hush()'); await say('yo','Yo.'); await until("mode==='speaking'"); check('pitch',abs(await ev('player.playbackRate.value')-1.3)<.01); await until("mode==='idle'"); await ev("cfg.pitch=1;openView('settings');$('pbody').scrollTop=9999"); await g.wait_for_timeout(200); await shot('7-settings2'); await ev("openView('lights')"); await g.wait_for_timeout(500); await g.click('.tile >> nth=0'); await g.wait_for_timeout(200); check('light tile toggles',mock.LOG['calls'][-1]['service']=='toggle' and 'entity_id' in mock.LOG['calls'][-1]['target'])
        await ev("closeAll()"); await g.mouse.move(480,400); await g.mouse.down(); await g.mouse.move(480,150,steps=4); await g.mouse.up(); await g.wait_for_timeout(500); await shot('8-menu'); check('menu opens',await ev("$('menu').classList.contains('on')")); await g.click('#menu button >> nth=3'); check('dashboard path',await ev("window.__dash")=='/twerp-home')
        e=await ev("(()=>{let c=Eyes.center();return [c.x-c.u*.72,c.y]})()"); await g.mouse.click(*e); await until("mode==='listening'"); await ev("hush()"); await g.mouse.click(*e); await g.wait_for_timeout(250); check('poke in the eye',await ev("Eyes.current()")=='annoyed'); await shot('9-poke')
        await ev("timers=[{kind:'timer',at:Date.now()-5,len:60,name:'pizza'}]"); await until("mode==='ringing'"); await g.wait_for_timeout(500); await shot('10-ring'); await g.click('#stopring'); check('timer stops',await ev("mode")=='idle' )
        await ev("closeAll();manualNight={on:true,sched:false};setNight.force=true;nightHush=0;everySecond()"); await g.wait_for_timeout(2500); check('sleeps dim',await ev("Eyes.current()")=='asleep' and await ev("__b[__b.length-1]")==0.02,await ev("[Eyes.current(),__b.slice(-3)]")); await shot('11-asleep'); check('asleep: only Hey Twerp counts',await ev('Native.l==99&&Native.f==99')); await g.mouse.click(480,440); await g.wait_for_timeout(300); check('tap does not wake him',await ev("sleeping()")); await g.mouse.click(900,40); await g.wait_for_timeout(200); check('weather button does nothing asleep',await ev("sleeping()&&!view"))
        mock.HEAR['text']='Okay Twerp, what time is it?'; await ev('onWake()'); check('Hey Twerp wakes him',await ev("mode==='listening'&&awake()&&!isNight")); await until("mode==='speaking'"); check('other names back on',await ev('Native.l<99')); check('okay twerp is cut',"It's" in await ev("$('caption').textContent")); await until("mode==='idle'")
        await ev("manualNight={on:true,sched:false};setNight.force=true;nightHush=0;everySecond()"); await g.wait_for_timeout(300); await g.mouse.move(480,440); await g.mouse.down(); await g.wait_for_timeout(3200); await g.mouse.up(); check('3 second hold wakes him',await ev('awake()')); await ev("manualNight={on:true,sched:false};setNight.force=true;nightHush=0;everySecond();timers=[{kind:'alarm',at:Date.now()-5,name:''}]"); await until("mode==='ringing'"); check('alarm rings through sleep',await ev("$('sleeper').hidden")); await ev('quiet()'); await ev("onMicError('x');manualNight={on:true,sched:false};setNight.force=true;nightHush=0;everySecond()"); await g.wait_for_timeout(200); await g.mouse.click(480,440); check('tap works if his mic is broken',await ev('awake()')); await ev("manualNight=null;setNight.force=true;everySecond()")
        for k in await ev("Object.keys(ANTICS)"): await ev(f"seq++;play(ANTICS['{k}']())"); await g.wait_for_timeout(120)
        fps=await ev("new Promise(r=>{let n=0,o=CanvasRenderingContext2D.prototype.clearRect;CanvasRenderingContext2D.prototype.clearRect=function(){n++;return o.apply(this,arguments)};setTimeout(()=>r(n/2),2000)})"); print('fps',fps)
        check('no page errors',not [x for x in g.errs if 'status of 500' not in x],g.errs); f=await page({'url':'http://127.0.0.1:8199','token':'nope','nightOn':False}); await f.wait_for_timeout(1500); check('bad token explained','token' in await f.evaluate("$('caption').textContent")); f=await page({'nightOn':False}); await f.wait_for_timeout(2000); await f.screenshot(path=OUT+'0-first.png'); check('first run hint','Settings' in await f.evaluate("$('caption').textContent")); check('first run no errors',not f.errs,f.errs); await b.close()
    fs=sorted(os.listdir(OUT)); o=Image.new('RGB',(1448,364*((len(fs)+1)//2)),'#555')
    for i,x in enumerate(fs): o.paste(Image.open(OUT+x).convert('RGB').resize((720,360)),(i%2*724,i//2*364))
    o.save(ROOT+'/test/sheet.png'); print(fs,'failures',ok)
asyncio.run(main())
