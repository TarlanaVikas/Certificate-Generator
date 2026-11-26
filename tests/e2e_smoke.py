"""End-to-end smoke test for Certificate Generator (Playwright, Chromium).

Covers validation, single PDF export, bulk ZIP export, CSV edge cases, history search and preview,
verification (valid, tampered, ID lookup) and persistence of theme and draft.
Pass a URL as the first argument to test a hosted copy; otherwise the local index.html is used.
"""
import asyncio, zipfile, io, re, json, os, tempfile, pathlib
from playwright.async_api import async_playwright
import sys
T=tempfile.gettempdir()
URL=sys.argv[1] if len(sys.argv)>1 else (pathlib.Path(__file__).resolve().parent.parent/'index.html').as_uri()
res=[]
def check(name, cond, extra=''):
    res.append((name, bool(cond))); print(('PASS' if cond else 'FAIL'), name, extra)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        ctx = await b.new_context(viewport={'width':1440,'height':900}, accept_downloads=True)
        pg = await ctx.new_page()
        logs=[]
        pg.on('console', lambda m: logs.append(f'{m.type}: {m.text}') if m.type in ('error','warning') else None)
        pg.on('pageerror', lambda e: logs.append('PAGEERROR '+str(e)))
        await pg.goto(URL); await pg.wait_for_timeout(800)

        # validation
        await pg.click('#dlOne'); await pg.wait_for_timeout(500)
        check('validation shows errors', await pg.locator('.field.has-error').count()==2)
        check('no modal opened when invalid', await pg.locator('.progress-modal').count()==0)

        # fill single
        await pg.fill('#f_single_name','José Álvarez-Montgomery')
        await pg.fill('#f_single_event','Advanced Typography and Layout Workshop')
        await pg.click('#tab_issuer'); await pg.fill('#f_issuer_org','Northgate Academy')
        await pg.fill('#f_issuer_sigName','Helena Okafor'); await pg.fill('#f_issuer_sigRole','Program Director')
        await pg.wait_for_timeout(400)
        await pg.screenshot(path=T+'/e_issuer.png')
        # logo upload (generate a png)
        from PIL import Image
        im=Image.new('RGBA',(400,160),(0,0,0,0)); 
        from PIL import ImageDraw
        d=ImageDraw.Draw(im); d.rounded_rectangle((10,10,390,150),30,fill=(47,111,90,255)); d.ellipse((150,40,250,120),fill=(255,255,255,255))
        im.save(T+'/logo.png')
        await pg.set_input_files('input[data-img="issuer.logo"]',T+'/logo.png'); await pg.wait_for_timeout(500)
        check('logo applied in preview', await pg.locator('#previewFrame img.c-logo').count()==1)

        # download single
        async with pg.expect_download(timeout=60000) as dl:
            await pg.click('#dlOne')
        d = await dl.value
        path = await d.path()
        data = open(path,'rb').read()
        check('single PDF downloaded', data[:5]==b'%PDF-', f'{len(data)//1024} KB, name={d.suggested_filename}')
        await pg.wait_for_selector('#pmDone', timeout=10000)
        check('success state shown', 'ready' in (await pg.inner_text('.progress-modal h2')).lower())
        open(T+'/single.pdf','wb').write(data)
        await pg.click('#pmDone'); await pg.wait_for_timeout(400)
        check('history badge = 1', (await pg.inner_text('#historyCount')).strip()=='1')

        # design tab
        await pg.click('#tab_design'); await pg.wait_for_timeout(700)
        await pg.screenshot(path=T+'/e_design.png')
        await pg.click('[data-tpl="noir"]'); await pg.wait_for_timeout(700)
        check('noir template applied', await pg.locator('#previewFrame .cert.t-noir').count()==1)
        await pg.click('[data-accent="#2f6f5a"]'); await pg.click('[data-set="design.fontset"][data-value="editorial"]'); await pg.wait_for_timeout(500)
        await pg.screenshot(path=T+'/e_noir.png')

        # bulk
        await pg.click('[data-set="mode"][data-value="bulk"]'); await pg.wait_for_timeout(400)
        # error: bad csv
        open(T+'/bad.csv','w').write('foo,bar\n1,2\n')
        await pg.set_input_files('#csvInput',T+'/bad.csv'); await pg.wait_for_timeout(400)
        check('csv missing column error', 'Missing required column' in await pg.inner_text('#csvError'))
        # original-format csv with duplicate row
        open(T+'/orig.csv','w').write('name,date_of_event,event_name,event_type\nJohn Doe,15-03-2024,Java Certification,Training\nJane Smith,15-03-2024,APEX Dev,Training\nBob Johnson,20-03-2024,Java Certification,Conference\nBob Johnson,20-03-2024,Java Certification,Conference\n,20-03-2024,No Name Row,Conference\n')
        await pg.set_input_files('#csvInput',T+'/orig.csv'); await pg.wait_for_selector('#rowsBody tr'); await pg.wait_for_timeout(600)
        check('5 rows imported', await pg.locator('#rowsBody tr').count()==5)
        summ = await pg.inner_text('#rowSummary')
        check('summary flags dup + bad', 'duplicate' in summ and 'fixing' in summ, summ[:80].replace('\n',' '))
        await pg.screenshot(path=T+'/e_bulk.png')
        await pg.click('#removeDups'); await pg.wait_for_timeout(300)
        check('duplicates removed -> 4 rows', await pg.locator('#rowsBody tr').count()==4)
        # fix bad row by editing
        await pg.locator('#rowsBody tr').nth(3).locator('[data-f="name"]').fill('Fixed Person'); await pg.wait_for_timeout(200)
        check('all ready after fix', 'fixing' not in await pg.inner_text('#rowSummary'))
        await pg.click('#nextRow'); await pg.wait_for_timeout(300)
        check('pager wraps from last row', '1 / 4' in await pg.inner_text('#pagerPos'))
        async with pg.expect_download(timeout=120000) as dl:
            await pg.click('#dlAll')
        d = await dl.value; zp = await d.path()
        z = zipfile.ZipFile(zp); names=z.namelist()
        check('zip has 4 pdfs + manifest', len([n for n in names if n.endswith('.pdf')])==4 and 'certificates.csv' in names, str(names))
        check('zip pdfs are valid', all(z.read(n)[:5]==b'%PDF-' for n in names if n.endswith('.pdf')))
        print(z.read('certificates.csv').decode()[:400])
        await pg.wait_for_selector('#pmDone', timeout=10000); await pg.click('#pmDone'); await pg.wait_for_timeout(300)
        check('history badge = 5', (await pg.inner_text('#historyCount')).strip()=='5')

        # history
        await pg.click('.nav-link[data-route="history"]'); await pg.wait_for_selector('.hcard'); await pg.wait_for_timeout(1200)
        check('5 history cards', await pg.locator('.hcard').count()==5)
        await pg.screenshot(path=T+'/e_history.png')
        await pg.fill('#hSearch','fixed'); await pg.wait_for_timeout(500)
        check('search filters to 1', await pg.locator('.hcard').count()==1)
        await pg.fill('#hSearch',''); await pg.wait_for_timeout(400)
        await pg.locator('[data-preview]').first.click(); await pg.wait_for_selector('#pvFrame .cert'); await pg.wait_for_timeout(800)
        await pg.screenshot(path=T+'/e_modal.png')
        # grab verify link from modal "Verify" anchor
        href = await pg.locator('[data-act="verify"]').get_attribute('href')
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(400)
        check('esc closes modal', await pg.locator('.modal').count()==0)

        # verify valid
        payload = href.split('c=')[1]
        await pg.goto(URL+'#/verify?c='+payload); await pg.reload(); await pg.wait_for_selector('.result'); await pg.wait_for_timeout(1500)
        check('verify ok', 'verified' in (await pg.inner_text('.result h2')).lower())
        await pg.screenshot(path=T+'/e_verify_ok.png')
        # tamper
        import base64
        raw = json.loads(base64.urlsafe_b64decode(payload + '='*(-len(payload)%4)))
        raw['n']='Mallory'
        t = base64.urlsafe_b64encode(json.dumps(raw,separators=(',',':')).encode()).decode().rstrip('=')
        await pg.goto(URL+'#/verify?c='+t); await pg.reload(); await pg.wait_for_selector('.result'); await pg.wait_for_timeout(500)
        check('tampered detected', 'do not match' in (await pg.inner_text('.result h2')).lower())
        # id lookup
        await pg.goto(URL+'#/verify'); await pg.reload()
        rid = await pg.evaluate("CG.store.history()[0].id")
        await pg.fill('#verifyInput', rid.lower()); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(400)
        check('id lookup found', 'found' in (await pg.inner_text('.result h2')).lower())
        await pg.fill('#verifyInput','CG-ZZZZ-ZZZZ'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(300)
        check('unknown id -> no record', 'no record' in (await pg.inner_text('.result h2')).lower())

        # persistence
        await pg.goto(URL+'#/studio'); await pg.reload(); await pg.wait_for_timeout(800)
        check('theme persisted dark', await pg.evaluate("document.documentElement.dataset.theme")=='dark')
        check('draft persisted (design noir)', await pg.locator('#previewFrame .cert.t-noir').count()==1)
        check('mode persisted', await pg.locator('[data-set="mode"][data-value="bulk"][aria-pressed="true"]').count()==1)
        print('\nCONSOLE:', '\n'.join(logs) or 'clean')
        await b.close()
    print(f"\n{sum(1 for _,ok in res if ok)}/{len(res)} passed")
asyncio.run(main())
