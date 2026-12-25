import sys,pathlib;sys.path.insert(0,str(pathlib.Path(__file__).resolve().parent));from current_build import RUNTIME_PATH
from pathlib import Path
import base64, zipfile,re
from playwright.sync_api import sync_playwright
base=Path(__file__).resolve().parent.parent
s=RUNTIME_PATH.read_text(); mod=s[s.index("modules['combat-audio.js']="):s.index("modules['support-arm.js']=")]
files={f.relative_to(base).as_posix():base64.b64encode(f.read_bytes()).decode() for d in ('alpha135','moves334','reload381') for f in (base/'assets/audio'/d).iterdir() if not re.search(r'_[1-3]\.',f.name)}
# Optional original samples can be added from installed base project in a production test.
with sync_playwright() as w:
 b=w.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--no-proxy-server','--autoplay-policy=no-user-gesture-required']);p=b.new_page();p.set_content('<button id="start">Start</button>');p.evaluate('data=>{window.modules={};window.fetch=async url=>{if(!data[url])return {ok:false};const x=Uint8Array.from(atob(data[url]),s=>s.charCodeAt(0));return {ok:true,arrayBuffer:async()=>x.buffer}}}',files);p.add_script_tag(content=mod);p.evaluate("()=>{window.audio=modules['combat-audio.js'].createCombatAudio(()=>({master:0,combat:1,movement:1,ambient:1,ui:1}));document.getElementById('start').onclick=()=>audio.unlock()}");p.click('#start');p.wait_for_function(f'audio.status().loaded==={len(files)}');p.evaluate("()=>{audio.advance(.016,{active:true,x:0,z:0,yaw:0,sheltered:false,rain:true});for(let i=0;i<60;i++)audio.movement('p',1/60,{speed:5,local:true,surface:'wet'});}");assert p.evaluate('audio.status().loops')==3;assert p.evaluate('audio.status().active')>0;p.evaluate('audio.stop()');assert p.evaluate('audio.status().loops')==0;p.wait_for_function('audio.status().active===0');print(f'PASS actual Chromium Web Audio: {len(files)} decoded buffers, 3 looping sources, footsteps, cleanup (muted test)');b.close()
