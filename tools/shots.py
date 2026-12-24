import asyncio, os, sys, json
from playwright.async_api import async_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = '/home/claude/screenshots'
os.makedirs(OUT, exist_ok=True)
PAGES = ['index','find-support','what-we-sustain','housing-hub','resource-finder','get-involved','partner','governance','about','get-help','updates','privacy','privacy-badger-supports','terms','accessibility','404']
WIDTHS = [(360,780),(768,1024),(1280,900)]

async def main():
    errors = {}
    async with async_playwright() as pw:
        b = await pw.chromium.launch()
        for name in PAGES:
            for w,h in WIDTHS:
                pg = await b.new_page(viewport={'width':w,'height':h})
                errs = []
                pg.on('pageerror', lambda e: errs.append(str(e)))
                pg.on('console', lambda m: errs.append(m.text) if m.type=='error' else None)
                await pg.route('**://script.google.com/*', lambda r: r.abort())
                # The pre-launch gate covers every page with a password overlay.
                # Without this stub the whole suite screenshots the overlay, not
                # the site — which is exactly what it did until 25 July 2026.
                await pg.route('**/assets/gate.js', lambda r: asyncio.ensure_future(
                    r.fulfill(status=200, content_type='application/javascript', body='/*stubbed for screenshots*/')))
                await pg.goto(f'file://{ROOT}/{name}.html', wait_until='load')
                await pg.wait_for_timeout(2200)  # reveal safety-net fires at 2s
                await pg.screenshot(path=f'{OUT}/{name}-{w}.png', full_page=True)
                real = [e for e in errs if 'script.google' not in e and 'net::ERR' not in e
                        and 'content.json' not in e and 'file:' not in e]
                if real: errors.setdefault(name, []).extend(real)
                await pg.close()
        await b.close()
    print(json.dumps(errors, indent=1) if errors else 'NO CONSOLE ERRORS (beyond sandbox-blocked fonts/sheet fetches)')

asyncio.run(main())
