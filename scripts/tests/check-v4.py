"""Focused regressions for the immersive homepage. Run against a local production build."""
import argparse

from playwright.sync_api import expect, sync_playwright


def check(url):
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome", args=["--enable-gpu"])
        page = browser.new_page(viewport={"width": 375, "height": 667},
                                has_touch=True, is_mobile=True, reduced_motion="reduce")
        page.add_init_script("""
          window.auditDraws = 0;
          for (const name of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']) {
            const proto = WebGL2RenderingContext.prototype;
            const draw = proto[name];
            proto[name] = function(...args) { window.auditDraws++; return draw.apply(this, args); };
          }
        """)
        page.goto(url.rstrip("/") + "/#cadastraai", wait_until="networkidle")
        root = page.locator("html")
        options = page.get_by_role("button", name="View options")
        expect(root).to_have_attribute("data-v4-motion", "reduced")
        page.wait_for_function("auditDraws > 0")
        page.emulate_media(reduced_motion="no-preference")
        expect(root).to_have_attribute("data-v4-motion", "full")
        options.click()
        page.get_by_role("radio", name="Reduced Motion").check()
        page.keyboard.press("Escape")
        expect(root).to_have_attribute("data-v4-motion", "reduced")

        def seek(fraction):
            page.locator("#cadastraai").evaluate("""(el, fraction) =>
              window.scrollTo({top: el.getBoundingClientRect().top + scrollY + el.offsetHeight * fraction,
                               behavior: 'instant'})""", fraction)

        seek(0.25)
        page.wait_for_timeout(1400)
        count = page.evaluate("auditDraws")
        seek(0.4)
        page.wait_for_timeout(350)
        assert page.evaluate("auditDraws") == count, "Reduced Motion drew within a settled chapter"
        gap = page.locator("#cadastraai").evaluate("""el =>
          el.querySelector('.v4-caption').getBoundingClientRect().top -
          el.querySelector('.v4-copy').getBoundingClientRect().bottom""")
        assert gap > 0, "CadastraAI copy and caption intersect"

        options.click()
        page.get_by_role("button", name="Light version").click()
        expect(page.locator(".v4-canvas canvas")).to_have_count(0)
        page.reload(wait_until="networkidle")
        expect(root).to_have_attribute("data-v4", "still")
        expect(page.locator("#cadastraai .v4-caption")).to_be_visible()
        options.click()
        page.get_by_role("button", name="3D version").click()
        expect(page.locator(".v4-canvas canvas")).to_be_visible()
        expect(root).to_have_attribute("data-v4-motion", "reduced")
        page.get_by_role("radio", name="Full Motion").check()
        page.emulate_media(reduced_motion="reduce")
        expect(root).to_have_attribute("data-v4-motion", "full")
        browser.close()


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("url")
    check(cli.parse_args().url)
    print("Motion, Light persistence and mobile caption checks passed")
