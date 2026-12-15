from pathlib import Path
from bs4 import BeautifulSoup
from playwright.sync_api import sync_playwright
base=Path(__file__).resolve().parent.parent; html=BeautifulSoup((base/'index.html').read_text(),'html.parser')
for t in html.find_all('script',src=True):t.decompose()
for t in html.find_all('link',rel='stylesheet'):
 s=html.new_tag('style');s.string=(base/t['href'].split('?')[0]).read_text();t.replace_with(s)
with sync_playwright() as w:
 b=w.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 for width,height in [(844,310),(390,844),(1280,720)]:
  p=b.new_page(viewport={'width':width,'height':height},has_touch=True,is_mobile=width<900)
  p.set_content(str(html));p.evaluate("()=>{const storage={};Object.defineProperty(window,'localStorage',{value:{getItem:k=>storage[k],setItem:(k,v)=>storage[k]=v}})}");p.add_script_tag(path=str(base/'tests/babylon-mock.js'));p.add_script_tag(path=str(base/'src/aegis-1.3.5.js'));p.wait_for_timeout(200)
  p.locator('nav [data-tab=armory]').click();p.locator('#blueprintName').fill('Test build');p.locator('#blueprintSave').click();assert 'BUILD SAVED' in p.locator('#benchStatus').inner_text();assert p.locator('#blueprints option').count()==2
  old=p.locator('#weapon').input_value();p.locator('#weapon').select_option(index=1 if old==p.locator('#weapon option').first.get_attribute('value') else 0);p.locator('#blueprints').select_option('0');p.locator('#blueprintLoad').click();assert p.locator('#weapon').input_value()==old
  p.locator('#blueprints').select_option('0');p.locator('#blueprintDelete').click();assert p.locator('#blueprints option').count()==1
  print('PASS',width,height,'save/load/delete UI');p.close()
 b.close()
