"""Compare two local production builds. Requires Python Playwright and installed Chrome."""
import argparse
import json
import math
from pathlib import Path
from statistics import median

from playwright.sync_api import sync_playwright


PROBE = """(() => {
  window.draws = 0;
  window.submitted = 0;
  for (const name of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) {
    const proto = WebGL2RenderingContext.prototype;
    const draw = proto[name];
    proto[name] = function(...args) {
      window.draws++;
      window.submitted += (name.includes('Elements') ? args[1] : args[2]) *
        (name.includes('Instanced') ? args.at(-1) : 1);
      return draw.apply(this, args);
    };
  }
})()"""

SCROLL = r"""async ([reverse, duration]) => {
  const canvas = document.querySelector('.v4-canvas canvas');
  const max = document.documentElement.scrollHeight - innerHeight;
  const bounds = [...document.querySelectorAll('[data-chapter]')].map(el =>
    [el.dataset.chapter, scrollY + el.getBoundingClientRect().top]);
  const clock = document.getElementById('v4-clock');
  const rows = [];
  return new Promise(resolve => {
    let first, previous, prevDraws, prevSubmitted;
    function tick(now) {
      if (first === undefined) first = now;
      const progress = Math.min(1, (now - first) / duration);
      if (previous !== undefined) {
        const chapter = bounds.filter(([, y]) => y <= scrollY + innerHeight / 2).at(-1)[0];
        rows.push([+(now - previous).toFixed(2), chapter, draws - prevDraws,
          submitted - prevSubmitted, canvas.width, canvas.height, Number(clock.textContent.match(/\d+/)[0])]);
      }
      previous = now; prevDraws = draws; prevSubmitted = submitted;
      scrollTo({top: max * (reverse ? 1 - progress : progress), behavior: 'instant'});
      if (progress < 1) requestAnimationFrame(tick); else resolve(rows);
    }
    requestAnimationFrame(tick);
  });
}"""


def measure(browser, url, args):
    context = browser.new_context(viewport={"width": args.width, "height": args.height},
                                  device_scale_factor=1, reduced_motion="no-preference")
    try:
        context.add_init_script(PROBE)
        page = context.new_page()
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto(url, wait_until="networkidle")
        page.wait_for_function("window.draws > 0")
        page.wait_for_timeout(4300)
        info = page.evaluate("""() => {
          const c = document.querySelector('.v4-canvas canvas'), gl = c.getContext('webgl2');
          const ext = gl.getExtension('WEBGL_debug_renderer_info');
          return {renderer: ext && gl.getParameter(ext.UNMASKED_RENDERER_WEBGL),
            buffer: [c.width,c.height], msaa: gl.getContextAttributes().antialias,
            dpr: devicePixelRatio, visibility: document.visibilityState, browser: navigator.userAgent};
        }""")
        result = {"info": info, "errors": errors}
        for reverse, direction in [(False, "down"), (True, "up")]:
            rows = page.evaluate(SCROLL, [reverse, args.seconds * 1000])
            if any(row[4:6] != [args.width, args.height] for row in rows):
                raise ValueError("Drawing buffer changed size during the comparison")
            flight_clock = [row[6] for row in rows if row[1] == "dronecore"]
            if max(flight_clock) - min(flight_clock) < 80:
                raise ValueError(f"The recorded mission did not advance during the {direction} sweep")
            result[direction] = rows
            page.wait_for_timeout(1600)
        count = page.evaluate("draws")
        page.wait_for_timeout(1400)
        result["idle_draws"] = page.evaluate("draws") - count
        return result
    finally:
        context.close()


def percentiles(rows):
    times = sorted(row[0] for row in rows)
    return [median(times), times[math.ceil(len(times) * .95) - 1],
            times[math.ceil(len(times) * .99) - 1], sum(t > 33 for t in times)]


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("baseline")
    cli.add_argument("candidate")
    cli.add_argument("--width", type=int, default=1280)
    cli.add_argument("--height", type=int, default=720)
    cli.add_argument("--seconds", type=int, default=9)
    cli.add_argument("--pairs", type=int, default=3)
    cli.add_argument("--out", type=Path, default=Path(".v4-shots"))
    args = cli.parse_args()
    args.out.mkdir(exist_ok=True, parents=True)
    versions = [("baseline", args.baseline), ("candidate", args.candidate)]
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome", headless=True, args=[
            "--enable-gpu", "--disable-background-timer-throttling", "--disable-renderer-backgrounding",
            "--disable-backgrounding-occluded-windows"])
        reference = None
        for pair in range(1, args.pairs + 1):
            for name, url in versions if pair % 2 else reversed(versions):
                result = measure(browser, url, args)
                info = result["info"]
                if reference is None:
                    reference = info
                if info != reference or info["visibility"] != "visible":
                    raise ValueError(f"Rendering conditions changed: {info}")
                dest = args.out / f"{name}-{args.width}x{args.height}-{pair}.json"
                dest.write_text(json.dumps(result), encoding="utf-8")
                print(dest.name, {d: percentiles(result[d]) for d in ("down", "up")}, flush=True)
        browser.close()


if __name__ == "__main__":
    main()
