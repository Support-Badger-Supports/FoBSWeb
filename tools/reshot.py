import asyncio, os
from playwright.async_api import async_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT='/home/claude/screenshots'
JOBS=[('what-we-sustain',1280,900),('get-help',360,780),('updates',768,1024),('about',1280,900),('partner',1280,900),('find-support',1280,900),('index',1280,900),('resource-finder',1280,900),('get-involved',1280,900),('housing-hub',1280,900)]
async def main():
    async with async_playwright() as pw:
        b=await pw.chromium.launch()
        for name,w,h in JOBS:
            pg=await b.new_page(viewport={'width':w,'height':h})
            for pat in ['**://fonts.googleapis.com/*','**://fonts.gstatic.com/*','**://script.google.com/*']:
                await pg.route(pat, lambda r: r.abort())
            await pg.goto(f'file://{ROOT}/{name}.html', wait_until='load')
            await pg.wait_for_timeout(2200)
            await pg.screenshot(path=f'{OUT}/{name}-{w}.png', full_page=True)
            await pg.close()
        await b.close()
    print('reshots done')
asyncio.run(main())
