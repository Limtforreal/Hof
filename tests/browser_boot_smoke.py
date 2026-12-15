from pathlib import Path
from bs4 import BeautifulSoup
from playwright.sync_api import sync_playwright
base=Path(__file__).resolve().parent.parent; html=BeautifulSoup((base/'index.html').read_text(),'html.parser')
for t in html.find_all('script',src=True):t.decompose()
for t in html.find_all('link',rel='stylesheet'):
 s=html.new_tag('style');s.string=(base/t['href'].split('?')[0]).read_text();t.replace_with(s)
with sync_playwright() as w:
 b=w.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 for profile,fsr in [('low','off'),('ultra','quality'),('medium','performance')]:
  p=b.new_page(viewport={'width':844,'height':390},has_touch=True,is_mobile=True)
  p.set_content(str(html));p.evaluate("([q,fsr])=>{const storage={};storage['aegis2.alpha.loadout']=JSON.stringify({quality:q,gfxFSR:fsr,gfxResolution:'720'});Object.defineProperty(window,'localStorage',{value:{getItem:k=>storage[k],setItem:(k,v)=>storage[k]=v}})}",[profile,fsr]);p.add_script_tag(path=str(base/'tests/babylon-mock.js'));p.add_script_tag(path=str(base/'src/aegis-1.4.5.js'));p.wait_for_timeout(300)
  print(profile,fsr,p.locator('#status').inner_text(),p.locator('#renderDetails').inner_text(), 'frames',p.evaluate('window.mockFrames||0'))
  assert 'WEBGL · 1.4.5' in p.locator('#status').inner_text();assert p.locator('#deploy').is_enabled();assert p.evaluate('window.mockFrames||0')>=1
  assert p.evaluate('window.mockPasses||0')==(0 if fsr=='off' else (3 if profile=='ultra' else 2));p.close()
 b.close()
