from pathlib import Path
import json,re,base64
from playwright.sync_api import sync_playwright
base=Path(__file__).resolve().parent.parent
src=(base/'src/aegis-2.1.2.js').read_text(); old=(base/'src/aegis-2.0.1.js').read_text(); html=(base/'index.html').read_text()
# Combat VFX, physics, tracer and fire logic must remain byte-for-byte unchanged.
for a,b in [('// 2.0.1: soft, camera-facing tracer ribbon','// Match-only presentation'),('function fire(){','function inspectWeapon')]:
 assert src[src.index(a):src.index(b)]==old[old.index(a):old.index(b)]
assert 'addKillFeed(attacker,playerCallsign);showDeathBanner(attacker);respawn=2.4' in src
assert "src/aegis-2.1.2.js?v=212" in html
catalog,_=json.JSONDecoder().raw_decode(src.split('async function boot(){catalog=',1)[1]); extra=json.loads((base/'src/catalog.json').read_text()); weapons={w['id']:w for w in extra['WEAPONS']+catalog['WEAPONS']}; skins=catalog['SKINS']; catalog['WEAPONS']=list(weapons.values())
css='\n'.join((base/p.split('?')[0]).read_text() for p in re.findall(r'<link[^>]+href="([^"]+\.css(?:\?[^\"]*)?)"',html) if (base/p.split('?')[0]).exists())
markup=re.sub(r'<script\b[^>]*>.*?</script>','',html,flags=re.S|re.I)
markup=re.sub(r'<link\b[^>]*>','',markup,flags=re.I).replace('</head>','<style>'+css+'</style></head>')
logic=src[src.index('const CAMO_FX='):src.index("const tracerPolish=")]+src[src.index('const callsigns='):src.index('let mapBackground=')]
pre='const catalog='+json.dumps(catalog)+";const $=id=>document.getElementById(id),clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),nativeTracerThemes={stg44_godzilla:'godzilla_blue',a5_frost_dragon:'frost_dragon'};let weapon=catalog.WEAPONS[0],config={camo:'original'},kills=0,matchXP=0,killFeed=[],killBanner=null;"
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox'])
 for width,height in [(1440,900),(844,390),(667,320),(390,844)]:
  page=browser.new_page(viewport={'width':width,'height':height},reduced_motion='reduce')
  page.set_content(markup); page.evaluate("document.body.className='playing touch-playing';document.getElementById('hud').hidden=false;document.getElementById('touchControls').hidden=false;document.querySelector('header').hidden=true;document.querySelector('main').hidden=true")
  page.evaluate(pre+logic+'''\nwindow.medalTest={run(){let count=0;for(const w of catalog.WEAPONS)for(const camo of ['original',...catalog.SKINS.map(s=>s.id)]){weapon=w;config.camo=camo;kills++;showCamoKill(false,{name:'Dagger-9'});const el=$('killMessage'),p=killTheme(w,camo);if(el.hidden||el.dataset.camo!==p.theme||el.querySelector('.elim-title').textContent!=='KILL CONFIRMED'||el.style.getPropertyValue('--elim-camo')!==p.primary||!/^#[0-9a-f]{6}$/i.test(p.primary)||el.querySelector('.elim-theme').textContent!==w.name)throw Error(w.id+' '+camo);count++;}return count;},preview(){resetKillUI();weapon=catalog.WEAPONS[0];config.camo='original';kills=1;showCamoKill(false,{name:'Dagger-9'});addKillFeed(playerCallsign,{name:'Dagger-9',team:'red'});},death(){showDeathBanner({name:'Ghost-2',botWeapon:catalog.WEAPONS[0]});},head(){showCamoKill(true,{name:'Ghost-2'});},advance:advanceKillUI,reset:resetKillUI};''')
  count=page.evaluate('medalTest.run()');page.evaluate('medalTest.preview()');assert page.locator('.elim-xp').inner_text()=='+100 XP';assert page.locator('.kf-row').count()==1
  box=page.locator('#killMessage').bounding_box();assert box and box['x']>=0 and box['y']>=0 and box['x']+box['width']<=width+1 and box['y']+box['height']<=height+1,(width,height,box)
  if width>height:
   def overlap(a,b):return b and a['x']<b['x']+b['width'] and a['x']+a['width']>b['x'] and a['y']<b['y']+b['height'] and a['y']+a['height']>b['y']
   for id in ['touchPause','touchActions','movePad','feed']:
    assert not overlap(box,page.locator('#'+id).bounding_box()),(width,id,box,page.locator('#'+id).bounding_box())
  page.evaluate('medalTest.head()');assert page.locator('.elim-title').inner_text()=='HEADSHOT';assert page.locator('.elim-xp').inner_text()=='+125 XP'
  page.evaluate('medalTest.death()');assert page.locator('.elim-title').inner_text()=='KILLED BY';assert page.locator('.elim-sub').inner_text()=='Ghost-2';assert page.locator('.elim-xp').is_hidden()
  page.evaluate('medalTest.advance(5)');assert page.locator('#killMessage').is_hidden();assert page.locator('.kf-row').count()==0
  page.evaluate('medalTest.preview();medalTest.reset()');assert page.locator('#killMessage').is_hidden()
  print('PASS',width,height,count,'weapon/camo pairs, event states, timeout and reset');page.close()
 browser.close()
