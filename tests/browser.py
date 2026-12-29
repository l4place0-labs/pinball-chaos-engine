"""Run against the deliverable directly. Requires Python Playwright and Chromium."""
from pathlib import Path
import os
from time import monotonic
from playwright.sync_api import sync_playwright

source = Path(__file__).resolve().parents[1] / 'offline' / 'Pinball-Chaos-Engine.html'
with sync_playwright() as playwright:
    errors = []
    browser = playwright.chromium.launch(
        executable_path=os.getenv('CHROME_BIN') or None,
        args=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'])
    page = browser.new_page(viewport=dict(width=1010, height=640), locale='zh-CN', has_touch=True)
    page.set_default_timeout(120000)
    page.on('pageerror',lambda e: errors.append(str(e)))
    page.on('console',lambda m: print(m.type,m.text[:154],flush=True) if m.type in ('warning','error') else None)
    page.on('requestfailed',lambda req: errors.append(req.url[:60]))
    logdir = os.getenv('QA_SCREENSHOTS')
    def snapshot(name):
        if logdir:
            page.screenshot(path=str(Path(logdir)/(name+'.png')))
    def phase(expected):
        page.wait_for_function('(expected)=>document.body.dataset.phase===expected',arg=expected,polling=100)
    def read(selector):
        return page.locator(selector).text_content()
    start=monotonic()
    def log(*args):
        print(round(monotonic()-start,1),*args,flush=True)
    page.goto(source.as_uri(),wait_until='domcontentloaded')
    page.wait_for_selector('#start:enabled')
    log('Booted from file')
    page.locator('#settings').click()
    page.locator('#low').click()
    page.locator('#shake').click()
    page.locator('#prefsContent .primary').click()
    page.locator('#help').click()
    page.keyboard.press('Escape')
    page.locator('#start').click()
    phase('playing')
    for key in ['a','d','ArrowLeft','ArrowRight']:
        page.keyboard.down(key)
        assert page.locator('.keys kbd.down').count()==1
        page.wait_for_timeout(125)
        page.keyboard.up(key)
    log('Launched, moved each flipper with both bindings')
    page.keyboard.press('Escape')
    phase('paused')
    score=read('#score')
    page.wait_for_timeout(640)
    assert score==read('#score')
    page.locator('#pauseContent .primary').click()
    phase('playing')
    log('Paused and resumed')
    page.wait_for_function("Number(document.querySelector('#score').innerText)>0",polling=125)
    log('Target hit, first positive score',read('#score'))
    page.wait_for_function("document.querySelector('#chain').innerText!==''",polling=100)
    snapshot('play')
    for remaining in [2,1,0]:
        phase('ready' if remaining else 'gameover')
        assert page.locator('#balls .spent').count()==3-remaining
        assert read('#chain')==''
        log('Natural drain',remaining,'balls, score',read('#score'))
        if remaining:
            page.keyboard.press('Space')
            phase('playing')
    log('Game over',read('#finalScore'),'combo',read('#finalCombo'),'destroyed',read('#finalBroken'),'rewards',read('#finalSpecial'))
    assert int(read('#finalCombo'))>=2
    assert int(read('#finalScore').replace(',',''))==int(read('#score'))
    snapshot('end')
    page.locator('#endContent [data-do=restart]').click()
    phase('playing')
    assert page.locator('#balls .spent').count()==0
    page.keyboard.press('r')
    phase('playing')
    page.evaluate("window.dispatchEvent(new Event('blur'))")
    phase('paused')
    page.locator('#pauseContent [data-do=menu]').click()
    phase('menu')
    page.set_viewport_size(dict(width=390,height=844))
    page.wait_for_timeout(330)
    snapshot('mobile')
    page.locator('#start').tap()
    phase('playing')
    cdp=page.context.new_cdp_session(page)
    touches=[]
    for i in [0,1]:
        box=page.locator('[data-side="'+str(i)+'"]').bounding_box()
        touches.append(dict(x=box['x']+box['width']/2,y=box['y']+box['height']/2,id=i))
        cdp.send('Input.dispatchTouchEvent',dict(type='touchStart',touchPoints=touches))
    page.wait_for_timeout(150)
    assert page.locator('#touchpad .down').count()==2
    cdp.send('Input.dispatchTouchEvent',dict(type='touchEnd',touchPoints=[]))
    assert page.locator('#touchpad .down').count()==0
    page.locator('#compactPause').tap()
    phase('paused')
    page.locator('#pauseContent .primary').tap()
    phase('playing')
    snapshot('touch')
    phase('ready')
    page.locator('#shoot').tap()
    phase('playing')
    log('Restart, blur, multi-touch paddles, mobile pause, resume and launch passed')
    assert not errors,errors
    browser.close()
