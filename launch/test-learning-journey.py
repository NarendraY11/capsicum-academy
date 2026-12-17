"""Public-package learning journeys: synthetic guests and no outbound writes."""
import functools
import http.server
import json
import os
import pathlib
import threading

from playwright.sync_api import sync_playwright

PUBLIC = pathlib.Path(__file__).resolve().parents[1] / 'release-online' / 'public'


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def run(browser, origin, width, theme):
    context = browser.new_context(viewport={'width': width, 'height': 844},
                                  color_scheme=theme, reduced_motion='reduce',
                                  has_touch=width < 500, is_mobile=width < 500,
                                  service_workers='block')
    writes, errors = [], []

    def allow(route):
        req = route.request
        if req.url == origin + '/api/public-account' and req.post_data_json == {'action': 'refresh'}:
            return route.fulfill(status=503, content_type='application/json',
                                 body='{"error":"Public launch disabled"}')
        if req.method not in {'GET', 'HEAD'}:
            writes.append(req.method)
            return route.abort()
        if req.url.startswith(origin + '/'):
            return route.continue_()
        return route.abort()

    context.route('**/*', allow)
    page = context.new_page()
    page.on('pageerror', lambda exc: errors.append(str(exc)))
    exam = page.locator('#cap517exam')
    chooser = page.locator('#cap517language')
    variant = page.locator('#cap517mode')
    note = page.locator('#cap517note')
    jump = page.locator('#cap517CheckJump')
    result = page.locator('#cap517Result')

    def signature():
        return exam.locator('fieldset').evaluate_all('''fields => fields.map(q=>({
          id:q.dataset.questionId,
          order:[...q.querySelectorAll('input')].map(x=>x.dataset.canonical),
          checked:q.querySelector('input:checked')?.dataset.canonical
        }))''')

    def click_submit():
        exam.locator('button[onclick="cap517Submit()"]').click()

    try:
        url = origin + '/'
        page.goto(url, wait_until='domcontentloaded')
        page.wait_for_function("document.documentElement.dataset.capLaunch==='ready' && !document.querySelector('#academyAccountButton').disabled")
        page.evaluate("cap517OpenChapter('0-0')") if page.locator('#cap517chapter').count() else page.get_by_role('button', name='Understand the basics', exact=False).click()
        assert page.locator('#cap517chapter').input_value() == '0-0'
        assert page.locator('#cap517lesson .cap517chapter > h3').evaluate('x=>document.activeElement===x')
        assert page.locator('.cap517-journey-actions').locator('#cap517language').count() == 1
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+2')
        assert jump.bounding_box()['height'] >= 44
        assert 0 <= jump.bounding_box()['y'] <= 760
        note.fill('SYNTHETIC draft / अभ्यास')
        page.locator('#cap517read').check()
        chooser.select_option('hi')
        page.locator('button[onclick="cap517SaveLearning()"]').click()
        assert 'Not saved to an account' in page.locator('#cap517learnOut').inner_text() or 'खाते में सहेजा नहीं' in page.locator('#cap517learnOut').inner_text()
        assert page.evaluate('!CAP_SYNTH_STORAGE.ready && !CAP517_MATH.metrics(state.v5?.university517??{}).read')
        assert page.locator('#cap517lesson .uxc3-limits').count() == 1

        # First do the head-of-chapter short check with an intentionally wrong answer.
        jump.click()
        page.wait_for_function("document.activeElement?.matches('#cap517exam fieldset')")
        click_submit()
        assert page.locator('#cap517exam input[aria-invalid=true]').first.evaluate('x=>document.activeElement===x')
        exam.locator('fieldset').first.locator('input[data-canonical="1"]').check()
        click_submit()
        assert '0 / 1' in result.inner_text()
        assert result.evaluate('x=>document.activeElement===x')
        assert exam.locator('.cap517-feedback').count() == 1
        assert exam.locator('#cap517examOut').inner_text()
        assert exam.locator('#cap517SaveResult').count() == 0
        assert page.evaluate('!CAP517_MATH.metrics(state.v5?.university517??{}).assessed')
        exam.locator('button[onclick="cap517ReviewChapter()"]').click()
        assert page.locator('#cap517lesson h3').first.evaluate('x=>document.activeElement===x')
        exam.locator('button[onclick="cap517Start()"]').click()
        exam.locator('fieldset').first.locator('input[data-canonical="0"]').check()
        click_submit()
        assert '1 / 1' in result.inner_text()

        # Explicit paper choice stays separate from any display language.
        variant.select_option('en')
        assert chooser.input_value() == 'hi'
        assert 'English-only' in page.locator('#cap517practiceIntro').inner_text() or 'केवल अंग्रेज़ी' in page.locator('#cap517practiceIntro').inner_text()
        jump.click()
        assert exam.locator('fieldset').count() >= 2
        original = exam.locator('fieldset:has(.cap517-original)').first
        assert original.locator('legend span[lang=en]').count() == 1
        assert original.locator('label span[lang=en]').count() == 4
        exam.locator('fieldset').last.locator('input[data-canonical="2"]').check()
        before = signature()
        chooser.select_option('en')
        assert before == signature() and variant.input_value() == 'en'
        page.evaluate("cap517PresentationLanguage('hi')")
        assert chooser.input_value() == 'hi' and before == signature()
        page.evaluate("cap517PresentationLanguage('en')")
        assert chooser.input_value() == 'en' and before == signature()
        assert note.input_value() == 'SYNTHETIC draft / अभ्यास' and page.locator('#cap517read').is_checked()

        variant.select_option('bi')
        assert '1 / 1' in result.inner_text()
        variant.select_option('en')
        assert before == signature()
        page.locator('#cap517chapter').select_option('0-1')
        assert not signature() and note.input_value() == ''
        page.locator('#cap517chapter').select_option('0-0')
        assert before == signature() and note.input_value() == 'SYNTHETIC draft / अभ्यास'
        assert not errors and not writes, (errors, writes)
        print(json.dumps({'width': width, 'theme': theme, 'guestFeedback': True,
                          'extendedQuestions': len(before), 'crossLocaleDraft': True,
                          'unexpectedWrites': len(writes)}), flush=True)
    finally:
        context.close()


if __name__ == '__main__':
    assert (PUBLIC / 'index.html').is_file()
    server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(PUBLIC)))
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    try:
        with sync_playwright() as pw:
            options = {'executable_path': os.environ['CAP_TEST_CHROMIUM']} if os.getenv('CAP_TEST_CHROMIUM') else {}
            browser = pw.chromium.launch(**options)
            for w, theme in ((320, 'dark'), (360, 'light'), (390, 'light'), (768, 'dark'), (1536, 'light')):
                run(browser, 'http://127.0.0.1:' + str(server.server_port), w, theme)
            browser.close()
    finally:
        server.shutdown()
        server.server_close()
        thread.join()
