import asyncio,json,io,wave,math,struct
from aiohttp import web
LOG={'audio':0,'calls':[],'texts':[],'ended':0,'tts':[]}
HEAR={'text':'tell me a joke'}; REPLY={'text':'[laugh] Why do programmers hate nature? Too many bugs.'}
STATES=[{'entity_id':e,'state':s,'attributes':{'friendly_name':n,**a}} for e,s,n,a in [('light.lepro','on','Lepro strip lights',{'brightness':200}),('light.bytech','off','Bytech bulb',{}),('switch.fan','off','Desk fan plug',{}),('light.porch','unavailable','Porch light',{})]]
def wav():
    b=io.BytesIO(); w=wave.open(b,'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(16000)
    w.writeframes(b''.join(struct.pack('<h',int(12000*math.sin(i/9)*abs(math.sin(i/1500)))) for i in range(32000))); w.close(); return b.getvalue()
async def ws(req):
    s=web.WebSocketResponse(); runs={}; await s.prepare(req); q=asyncio.Queue(); await s.send_json({'type':'auth_required'}); m=await s.receive_json()
    if m.get('access_token')!='good': await s.send_json({'type':'auth_invalid'}); await s.close(); return s
    await s.send_json({'type':'auth_ok'})
    async def run(m):
        i=m['id']; ev=lambda t,d=None: s.send_json({'id':i,'type':'event','event':{'type':t,'data':d,'timestamp':''}})
        st=m['start_stage']; assert st in('stt','intent','tts') and m['end_stage']==st; await s.send_json({'id':i,'type':'result','success':True,'result':None})
        await ev('run-start',{'runner_data':{'stt_binary_handler_id':7 if st=='stt' else None,'timeout':30}})
        if st=='stt':
            assert m['input']=={'sample_rate':16000}; n=0
            while True:
                d=await q.get(); assert d[0]==7
                if len(d)==1: LOG['ended']+=1; break
                n+=len(d)-1; LOG['audio']+=len(d)-1
                if n>40000: await ev('stt-vad-end',{'timestamp':1}); n=-10**9
            if HEAR['text'] is None: await ev('error',{'code':'stt-no-text-recognized','message':'No text'})
            else: await ev('stt-end',{'stt_output':{'text':HEAR['text']}})
        if st=='intent':
            LOG['texts'].append(m['input']['text']); await asyncio.sleep(.3); w=REPLY['text'].split(' '); await ev('intent-progress',{'chat_log_delta':{'role':'assistant'}})
            if REPLY.get('stream'):
                await ev('intent-progress',{'chat_log_delta':{'role':'tool_result','content':'SECRET JSON. '}}); await ev('intent-progress',{'chat_log_delta':{'role':'assistant'}})
                for x in w: await ev('intent-progress',{'chat_log_delta':{'content':x+' '}}); await asyncio.sleep(.08)
            await ev('intent-end',{'intent_output':{'response':{'speech':{'plain':{'speech':REPLY['text']}}},'conversation_id':'c1','continue_conversation':False}})
        if st=='tts': LOG['tts'].append(m['input']['text']); await ev('tts-end',{'tts_output':{'url':'/api/tts_proxy/x.wav','mime_type':'audio/wav'}})
        await ev('run-end')
    async for x in s:
        if x.type.name=='BINARY': q.put_nowait(x.data); continue
        if x.type.name!='TEXT': break
        m=json.loads(x.data); t=m['type']
        if t=='assist_pipeline/run':
            while not q.empty(): q.get_nowait()
            runs[m['id']]=asyncio.create_task(run(m))
        elif t=='unsubscribe_events':
            k=runs.pop(m['subscription'],None); k and k.cancel(); await s.send_json({'id':m['id'],'type':'result','success':True,'result':None})
        elif t=='ping': await s.send_json({'id':m['id'],'type':'pong'})
        else:
            r={'get_config':{'latitude':40.71,'longitude':-74.01,'unit_system':{'temperature':'°F'}},'get_states':STATES,'tts/engine/list':{'providers':[{'engine_id':'tts.google_ai_tts'},{'engine_id':'tts.google_translate_en_com'},{'engine_id':'tts.piper'}]}}.get(t)
            if t=='call_service': LOG['calls'].append(m)
            await s.send_json({'id':m['id'],'type':'result','success':True,'result':r})
    return s
SLOW={'pipe':0,'fast':200}
async def geturl(r):
    j=await r.json(); LOG['fast']=LOG.get('fast',[])+[(j['engine_id'],j['message'],asyncio.get_event_loop().time())]
    return web.json_response({'url':'x','path':'/api/tts_proxy/x.wav'},status=SLOW['fast'])
async def tts(r): return web.Response(body=wav(),content_type='audio/wav')
app=web.Application(); app.router.add_get('/api/websocket',ws); app.router.add_get('/api/tts_proxy/x.wav',tts)

app.router.add_post('/api/tts_get_url',geturl)
