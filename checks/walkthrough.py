"""Click through the built demo in Chromium (Qt WebEngine) and save a log and screenshots in docs/walkthrough.

Run by BROWSER=1 ./test.sh. Elements are found by their visible text or label and clicked with real DOM events.
"""
import functools
import http.server
import json
import os
import sys
import threading
import time
from pathlib import Path

os.environ.setdefault('QT_QPA_PLATFORM', 'offscreen')
os.environ.setdefault('QTWEBENGINE_DISABLE_SANDBOX', '1')
os.environ['QTWEBENGINE_CHROMIUM_FLAGS'] = os.environ.get('QTWEBENGINE_CHROMIUM_FLAGS', '') + ' --disable-gpu --single-process'
from PySide6.QtCore import QEventLoop, QTimer, QUrl  # noqa: E402
from PySide6.QtWebEngineCore import QWebEnginePage, QWebEngineProfile, qWebEngineChromiumVersion  # noqa: E402
from PySide6.QtWebEngineWidgets import QWebEngineView  # noqa: E402
from PySide6.QtWidgets import QApplication  # noqa: E402

OUT = Path('docs/walkthrough')
PORT = int(os.environ.get('TEST_PORT', '10229'))
FIND = '''(name)=>{const all=[...(document.querySelector('dialog')||document).querySelectorAll('button')];
const label=b=>(b.getAttribute('aria-label')||b.textContent).trim();
return all.find(b=>label(b)===name)||all.find(b=>label(b).startsWith(name))}'''


class Page(QWebEnginePage):
    errors = []

    def javaScriptConsoleMessage(self, level, message, line, source):
        if level == QWebEnginePage.JavaScriptConsoleMessageLevel.ErrorMessageLevel:
            self.errors.append(message)


def pause(ms):
    loop = QEventLoop()
    QTimer.singleShot(ms, loop.quit)
    loop.exec()


class Walk:
    def __init__(self, profile, width, height):
        self.log = []
        self.view = QWebEngineView()
        self.page = Page(profile, self.view)
        self.view.setPage(self.page)
        self.view.resize(width, height)
        self.view.show()
        self.view.load(QUrl(f'http://localhost:{PORT}/'))
        self.wait('Strip simulator')

    def js(self, code):
        loop, box = QEventLoop(), []
        self.page.runJavaScript(code, 0, lambda v: (box.append(v), loop.quit()))
        QTimer.singleShot(5000, loop.quit)
        loop.exec()
        return box[0] if box else None

    def say(self, line):
        self.log.append(line)
        print(line, flush=True)

    def wait(self, text, seconds=30):
        end = time.time() + seconds
        while time.time() < end:
            if self.js(f'document.body.innerText.includes({json.dumps(text)})'):
                self.say(f'  sees   {text}')
                return
            pause(100)
        raise AssertionError(f'never saw: {text}\n' + str(self.js('document.body.innerText')))

    def press(self, name):
        end = time.time() + 15
        while time.time() < end:
            if self.js(f'(()=>{{const b=({FIND})({json.dumps(name)});if(!b||b.disabled)return false;b.click();return true}})()'):
                self.say(f'  press  {name}')
                return
            pause(100)
        raise AssertionError(f'no button: {name}')

    def set(self, label, value):
        ok = self.js(f'''(()=>{{const e=document.querySelector('[aria-label={json.dumps(label)}]');if(!e)return false;
          Object.getOwnPropertyDescriptor(Object.getPrototypeOf(e),'value').set.call(e,{json.dumps(value)});
          e.dispatchEvent(new Event(e.tagName==='SELECT'?'change':'input',{{bubbles:true}}));return true}})()''')
        assert ok, f'no control: {label}'
        self.say(f'  set    {label} = {value}')

    def shot(self, name, top='header'):
        self.js(f"document.querySelector({json.dumps(top)})?.scrollIntoView({{block:'start',behavior:'instant'}})")
        pause(900)
        assert self.view.grab().save(str(OUT / f'{name}.png'))
        self.say(f'  saved  {name}.png')


def walk(w, tag, phone):
    main = '.workspace-main'
    w.wait('Every pocket')
    w.press('Cut after column 2 at pocket 2')
    w.wait('2 pieces')
    w.shot(f'{tag}-1-cut')
    w.press('Try every piece')
    w.wait('148 of 265')
    w.shot(f'{tag}-2-every-piece')
    w.press('Fewest stamps')
    w.wait('5 stamps needed')
    w.wait('Checked all 265 pieces')
    w.press('Show proof')
    w.wait('Hide proof')
    w.shot(f'{tag}-3-five-stamps', main if phone else 'header')
    w.set('Print shift across', '6')
    w.wait('20 of 265 pieces lose a detail')
    w.press('Show Repeating print')
    w.wait('Over all shifts')
    w.press('Worst shift')
    w.wait('3 of 265 pieces lose a detail')
    w.shot(f'{tag}-4-repeating-print', main if phone else 'header')
    w.set('Sample strip', '2x5x22x12')
    w.press('Split the label')
    w.wait('Does not fit')
    w.press('Show 2.0 mm letters')
    w.wait('lines at 2.0 mm letters')
    w.wait('Checked all 265 pieces')
    w.shot(f'{tag}-5-split-label', main if phone else 'header')
    for _ in range(3):
        w.press('Increase minimum')
    w.wait('5 tablets')
    w.press('Show 2.6 mm letters')
    w.wait('Expiry runs across pockets. Checked all')
    w.shot(f'{tag}-6-across-pockets', main if phone else 'header')
    # Read the PDF the page hands to the browser. A build sandbox may not allow saving the download itself.
    w.js('''window.pdf='';const make=URL.createObjectURL;URL.createObjectURL=b=>{b.text().then(t=>window.pdf=t);return make.call(URL,b)}''')
    w.press('Export')
    w.press('Download PDF')
    for _ in range(100):
        if w.js('window.pdf'):
            break
        pause(100)
    assert w.js("window.pdf.startsWith('%PDF')&&window.pdf.includes('%%EOF')")
    w.say('  checks the page produced a complete PDF')
    overflow = w.js('document.documentElement.scrollWidth-innerWidth')
    assert overflow <= 0, f'page is {overflow}px too wide'
    w.say('  checks no sideways scrolling')


def main():
    OUT.mkdir(parents=True, exist_ok=True)

    class Quiet(http.server.SimpleHTTPRequestHandler):
        extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.wasm': 'application/wasm', '.js': 'text/javascript'}

        def log_message(self, *_):
            pass
    server = http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(Quiet, directory='dist'))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    app = QApplication(sys.argv)
    log = [f'Cut Strip walk-through, Chromium {qWebEngineChromiumVersion()} (Qt WebEngine), {time.strftime("%Y-%m-%d %H:%M")}']
    profile = QWebEngineProfile()  # Single-process Chromium allows only one.
    for tag, width, height in [('desktop', 1280, 1000), ('phone', 390, 844)]:
        w = Walk(profile, width, height)
        w.say(f'{tag}: {width} x {height}')
        walk(w, tag, tag == 'phone')
        log += w.log
        w.view.close()
        w.view.setPage(None)
        w.page.deleteLater()
        pause(200)
    server.shutdown()
    assert not Page.errors, Page.errors
    log.append('PASSED, no console errors')
    print(log[-1])
    (OUT / 'log.txt').write_text('\n'.join(log) + '\n')
    app.quit()


main()
