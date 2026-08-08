import asyncio, os
from playwright.async_api import async_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT='/home/claude/screenshots'
async def main():
    async with async_playwright() as pw:
        b=await pw.chromium.launch()
        # normal reshoots
        for name,w,h in [('index',1280,900),('index',360,780),('find-support',1280,900)]:
            pg=await b.new_page(viewport={'width':w,'height':h})
            for pat in ['**://fonts.googleapis.com/*','**://fonts.gstatic.com/*','**://script.google.com/*']:
                await pg.route(pat, lambda r: r.abort())
            await pg.goto(f'file://{ROOT}/{name}.html', wait_until='load')
            await pg.wait_for_timeout(2200)
            await pg.screenshot(path=f'{OUT}/{name}-{w}.png', full_page=True)
            await pg.close()
        # no-JS run
        ctx=await b.new_context(java_script_enabled=False, viewport={'width':1280,'height':900})
        for name in ['index','resource-finder','get-help']:
            pg=await ctx.new_page()
            await pg.goto(f'file://{ROOT}/{name}.html', wait_until='load')
            await pg.screenshot(path=f'{OUT}/nojs-{name}.png', full_page=True)
            await pg.close()
        await ctx.close()
        # reduced-motion run
        ctx=await b.new_context(reduced_motion='reduce', viewport={'width':1280,'height':900})
        pg=await ctx.new_page()
        await pg.goto(f'file://{ROOT}/index.html', wait_until='load')
        await pg.wait_for_timeout(600)
        await pg.screenshot(path=f'{OUT}/rm-index.png', full_page=True)
        await ctx.close()
        await b.close()
    print('verify2 done')
asyncio.run(main())
