import asyncio, json, urllib.request
from playwright.async_api import async_playwright
def api(m,p,b=None):
    r=urllib.request.Request('http://127.0.0.1:4000/api'+p,data=json.dumps(b).encode() if b is not None else None,method=m,headers={'Content-Type':'application/json','X-Demo-Role':'editor'})
    return json.loads(urllib.request.urlopen(r).read())
async def main():
    api('POST','/_demo/reset',{})
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox','--no-proxy-server'])
        ctx = await b.new_context(timezone_id='Europe/Kyiv')
        ng = await ctx.new_page(); await ng.goto('http://127.0.0.1:4200/catalog/res-08'); await ng.wait_for_timeout(1200)
        a0 = await ng.locator('[data-testid=detail-available]').inner_text()
        r = await ctx.new_page(); await r.goto('http://127.0.0.1:5173/catalog/res-08/book'); await r.wait_for_timeout(1200)
        await r.get_by_label('Кількість (місце учасника)').fill('3'); await r.get_by_role('button', name='Перевірити').click(); await r.get_by_role('button', name='Підтвердити бронювання').click(); await r.wait_for_timeout(1200)
        a_stale = await ng.locator('[data-testid=detail-available]').inner_text()
        await ng.reload(); await ng.wait_for_timeout(1200)
        a1 = await ng.locator('[data-testid=detail-available]').inner_text()
        await r.goto('http://127.0.0.1:5173/catalog/res-08'); await r.wait_for_timeout(1000)
        await r.screenshot(path='/home/claude/shots/C02_react.png'); await ng.screenshot(path='/home/claude/shots/C02_angular.png')
        print(f'Angular до: {a0}; після бронювання в React без reload: {a_stale}; після F5: {a1}; API: {api("GET","/resources/res-08")["available"]}')
        await b.close()
asyncio.run(main())
