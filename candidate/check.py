import functools, http.server, os, threading
from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import Select, WebDriverWait
from selenium.webdriver.common.keys import Keys
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(http.server.SimpleHTTPRequestHandler,directory=os.environ['RUNNER_TEMP']+'/site'))
threading.Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}'
with webdriver.Safari() as d:
    print(d.capabilities,flush=True)
    assert d.capabilities['browserName'].lower()=='safari'
    wait=WebDriverWait(d,20)
    def element(css):
        return wait.until(lambda _: next((v for v in d.find_elements(By.CSS_SELECTOR,css) if v.is_displayed()),False))
    for width in (1440,680):
        d.set_window_size(width,900)
        d.get(base)
        element('main h1')
        search=element('header [role=combobox]')
        search.send_keys('Python')
        element('[role=option]')
        search.send_keys(Keys.ESCAPE)
        d.get(base+'/module-python-basic/')
        element('main h1')
        d.execute_script("history.pushState(null,'','/module-python-basic/lessons/lesson-1-1'); window.dispatchEvent(new PopStateEvent('popstate'))")
        element('.reader-paper')
        assert d.execute_script('return document.documentElement.scrollWidth <= innerWidth + 1')
        rate=element('[aria-label="朗读倍速"]')
        assert rate.rect['height']>=44
        Select(rate).select_by_value('1.25')
        assert rate.get_attribute('value')=='1.25'
        note=element('.note-toggle')
        if note.get_attribute('aria-expanded')=='false': note.click()
        editor=element('textarea[aria-label="个人学习笔记"]')
        if width==680: assert editor.get_property('value')=='Safari QA'
        if editor.get_property('value'):
            d.find_element(By.XPATH,"//button[normalize-space()='清空笔记']").click()
        wait.until(lambda _: editor.get_property('value')=='')
        editor.send_keys('Safari QA')
        assert editor.get_property('value')=='Safari QA',repr(editor.get_property('value'))
        print('Verified portal search, lesson controls and note entry at viewport', d.execute_script('return innerWidth'),flush=True)
