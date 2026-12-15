from pathlib import Path
from bs4 import BeautifulSoup
from playwright.sync_api import sync_playwright
base=Path(__file__).resolve().parent.parent
html=BeautifulSoup((base/'index.html').read_text(),'html.parser')
for t in html.find_all('script',src=True):t.decompose()
for t in html.find_all('link',rel='stylesheet'):
 s=html.new_tag('style');s.string=(base/t['href'].split('?')[0]).read_text();t.replace_with(s)
js=(base/'src/aegis-1.4.5.js').read_text().replace('window.__aegisStarted=true;boot()', '''window.testKillHUD={setup(){document.body.classList.add('playing','touch-playing');$('hud').hidden=false;$('touchControls').hidden=false;resetKillUI();kills=0;},kill(head){const b={name:'ViperActual',team:'red',dead:0,root:{setEnabled(){}}};killBot(b,playerCallsign,head);kills++;showCamoKill(head,b);},bot(){const b={name:'Echo-3',team:'blue',dead:0,root:{setEnabled(){}}};killBot(b,{name:'CrimsonWolf',team:'red'});},advance:advanceKillUI,reset:resetKillUI,xp:()=>matchXP};window.__aegisStarted=true;boot()''')
with sync_playwright() as w:
 b=w.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 for width,height in [(667,280),(844,310),(844,390),(1024,450),(1920,1080)]:
  p=b.new_page(viewport={'width':width,'height':height},has_touch=True,is_mobile=True)
  p.set_content(str(html));p.evaluate("()=>{const storage={};Object.defineProperty(window,'localStorage',{value:{getItem:k=>storage[k],setItem:(k,v)=>storage[k]=v}})}")
  p.add_script_tag(path=str(base/'tests/babylon-mock.js'));p.add_script_tag(content=js);p.wait_for_timeout(250)
  assert 'WEBGL · 1.4.5' in p.locator('#status').inner_text()
  p.evaluate('testKillHUD.setup();testKillHUD.kill(true);testKillHUD.bot();testKillHUD.kill(false);testKillHUD.bot();')
  p.wait_for_timeout(200)
  assert p.locator('.kf-row').count()==3
  assert p.locator('.kf-row').first.inner_text().strip().startswith('CrimsonWolf')
  assert p.locator('.elim-xp').inner_text()=='+100 XP'
  assert p.locator('.elim-count').inner_text()=='2 ELIMS'
  assert p.evaluate('testKillHUD.xp()')==225
  boxes=p.evaluate('''()=>Object.fromEntries(['feed','killMessage','touchPause','touchActions','movePad'].map(id=>{let r=document.getElementById(id).getBoundingClientRect();return [id,{x:r.x,y:r.y,w:r.width,h:r.height}]}))''')
  def overlap(a,c):return a['x']<c['x']+c['w'] and a['x']+a['w']>c['x'] and a['y']<c['y']+c['h'] and a['y']+a['h']>c['y']
  print(width,height,boxes)
  for key in ['feed','killMessage']:
   a=boxes[key];assert a['x']>=0 and a['x']+a['w']<=width+1 and a['y']>=0 and a['y']+a['h']<=height+1
   for control in ['touchPause','touchActions','movePad']:assert not overlap(a,boxes[control]),(width,height,key,control)
  if width==844 and height==390:p.screenshot(path='/mnt/data/AEGIS2_1.4.5_HUD_Test.png')
  p.evaluate('testKillHUD.advance(5)');assert p.locator('.kf-row').count()==0;assert p.locator('#killMessage').is_hidden()
  p.evaluate('testKillHUD.kill(true);testKillHUD.reset()');assert p.evaluate('testKillHUD.xp()')==0;assert p.locator('#killMessage').is_hidden();assert p.locator('.kf-row').count()==0
  p.close()
 b.close()
