"""Run from repo root: python3 tests/battle_capture.py OUTPUT [THREE_PACKAGE]
Needs Python Playwright and Chromium. Optional unpacked three@0.187.0 for offline use.
Compare identical browser builds. Fixed simulation samples measure draw calls, never FPS.
"""
import json
from pathlib import Path
import shutil
import sys
from playwright.sync_api import sync_playwright

root = Path.cwd()
out = Path(sys.argv[1])
out.mkdir(parents=True, exist_ok=True)
three = Path(sys.argv[2]) if len(sys.argv) > 2 else None
origin = 'http://game.local/'
cdn = 'https://cdn.jsdelivr.net/npm/three@0.187.0/'


def replace(src, old, new):
    if src.count(old) != 1:
        raise RuntimeError('Update capture hook: ' + old)
    return src.replace(old, new)


def serve(route):
    url = route.request.url.split('?')[0]
    if url.startswith(cdn):
        if three is None:
            return route.continue_()
        return route.fulfill(path=three / url[len(cdn):], headers={'Access-Control-Allow-Origin': '*'})
    if not url.startswith(origin):
        return route.abort()
    name = url[len(origin):] or 'index.html'
    path = (root / name).resolve()
    if not path.is_relative_to(root) or not path.is_file():
        return route.fulfill(status=404)
    if name not in ('src/main.js', 'src/view/view.js', 'src/view/scene.js'):
        return route.fulfill(path=path)
    src = path.read_text()
    # Hooks are confined to the browser response. Keep the real input and renderer.
    if name == 'src/main.js':
        src = replace(src, '(Math.random() * 2 ** 31) | 0', '42')
        src = replace(src, 'requestAnimationFrame(loop);\n}', '''
          window.advance = n => {
            for (let i = 0; i < n; i++) {
              step(world, view.worldMove(input.move()), FIX);
              view.handle(drainEvents(world));
              window.drawSample = i === n - 1;
              view.frame(FIX);
            }
            return {moving: world.player.moving, swing: world.player.swing};
          };
        }''')
    elif name == 'src/view/scene.js':
        src = replace(src, 'let n = 0;', 'window.seed42(); let n = 0;')
    else:
        src = replace(src, 'renderer.render(scene, cam);', '''
          if (!window.drawSample) return;
          renderer.render(scene, cam);
          const sole = joint => +joint.localToWorld(new THREE.Vector3(0, -58, 0)).y.toFixed(4);
          window.sample = {revision: THREE.REVISION, calls: renderer.info.render.calls,
            feet: [sole(player.joints.ankleR), sole(player.joints.ankleL)],
            ratio: renderer.getPixelRatio(), error: renderer.getContext().getError()};
        ''')
    return route.fulfill(body=src, content_type='application/javascript')


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=shutil.which('chromium'),
                                 args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    page = browser.new_page(viewport={'width': 844, 'height': 390}, has_touch=True)
    errors = []
    page.on('pageerror', lambda exc: errors.append(str(exc)))
    page.on('response', lambda r: errors.append(r.url) if r.status >= 400 and
            not r.url.endswith('/assets/hero/sprites.json') else None)
    page.route('**/*', serve)
    page.add_init_script('''let seed; window.seed42 = () => seed = 42; window.seed42();
      Math.random = () => (seed = seed * 16807 % 2147483647) / 2147483647;''')
    page.goto(origin + '?hero=a', wait_until='networkidle')
    page.wait_for_function("""async () => {
      const m = await import('/src/view/monster-models.js');
      return Object.keys(m.MONSTERS).every(m.monsterReady);
    }""", timeout=12000)
    page.evaluate('window.seed42()')
    page.tap('#start', timeout=8000)
    data = {}
    page.evaluate('advance(3)')
    page.keyboard.down('w')
    page.evaluate('advance(45)')
    page.keyboard.up('w')
    for label, ticks, key in [('idle', 85, None), ('run', 24, 'w'), ('slash', 7, None)]:
        if key:
            page.keyboard.down(key)
        if label == 'slash':
            page.tap('#bA')
        state = page.evaluate('n => advance(n)', ticks)
        if key:
            page.keyboard.up(key)
        data[label] = page.evaluate('sample')
        if (state['moving'] != (label == 'run') or (state['swing'] > 0) != (label == 'slash')
                or data[label]['error'] or data[label]['revision'] != '187' or errors):
            raise RuntimeError((label, state, data, errors))
        page.screenshot(path=out / (label + '.png'))
    print(json.dumps(data))
    (out / 'samples.json').write_text(json.dumps(data, indent=2))
    browser.close()
