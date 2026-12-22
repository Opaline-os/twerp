import os; ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(); g=b.new_page(viewport={'width':192,'height':192}); g.goto('file://'+ROOT+'/test/looks.html')
    g.evaluate("()=>{document.body.innerHTML='<canvas id=c style=\"width:192px;height:192px;display:block;background:#0b0b0f;border-radius:44px\"></canvas>';document.body.style.background='transparent';Eyes.start(document.getElementById('c'),true);Eyes.place(.5,.5,2);Eyes.look('smug');Eyes.noBlink(99999);Eyes.tick(1500)}")
    g.screenshot(path=ROOT+'/res/mipmap-xhdpi/ic.png',omit_background=True)
