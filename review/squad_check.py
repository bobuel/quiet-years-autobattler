"""After npm run build, run python review/squad_check.py with Playwright and Chromium.

The route serves the built file in isolated browser contexts. No server, account,
real save or debug hooks in the production game are needed.
"""

import json
import re
from pathlib import Path
from shutil import which

from playwright.sync_api import expect, sync_playwright


HTML = Path(__file__).resolve().parents[1] / "docs" / "index.html"
ORIGIN = "http://localhost"
KEY = "the-quiet-years.squad.v1"
V16_SAVE = {
    "version": 1,
    "team": [6, 7, 8],
    "comboId": "storm-of-wings",
    "hired": list(range(6, 18)),
    "crests": [3] * 6,
    "members": {
        "wren": {"xp": 880, "weapon": 1, "rare": [2]},
        "silas": {"xp": 750, "order": "assist"},
        "nell": {"xp": 630, "armour": 2},
    },
}


def check(browser, phone):
    width, height = (390, 830) if phone else (1280, 800)
    local = [{"name": KEY, "value": json.dumps(V16_SAVE)}] if phone else []
    context = browser.new_context(
        viewport={"width": width, "height": height},
        has_touch=phone,
        is_mobile=phone,
        reduced_motion="reduce",
        device_scale_factor=0.5,
        storage_state={
            "cookies": [],
            "origins": [{"origin": ORIGIN, "localStorage": local}],
        },
    )
    page = context.new_page()
    page.set_default_timeout(45000)
    errors = []
    page.on("pageerror", lambda err: errors.append(str(err)))
    page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" else None)
    page.route("**/*", lambda r: r.fulfill(path=HTML, content_type="text/html"))
    # UI smoke checks only. Limit painting on software WebGL so input checks
    # don't queue behind an entire wave of combat draws on a busy machine.
    page.add_init_script("""
        const frame = window.requestAnimationFrame.bind(window);
        window.requestAnimationFrame = fn => frame(time => {
            setTimeout(() => fn(time), 700);
        });
        addEventListener('DOMContentLoaded', () => {
            const quality = document.getElementById('quality');
            quality.value = 'low';
            quality.dispatchEvent(new Event('change'));
        });
    """)

    home = page.locator("#squadHome")
    tags = home.locator(".tag strong")
    combo = home.locator('[data-do="combos"]')

    def press(selector):
        button = page.locator(selector)
        if phone:
            button.tap()
        else:
            button.click()

    def action(key):
        press(f'#squadHome [data-do="{key}"]')

    def saved():
        return page.evaluate("key => JSON.parse(localStorage.getItem(key))", KEY)

    page.goto(ORIGIN + "/index.html")
    page.evaluate("document.fonts.ready")
    expect(home).to_be_visible()
    print(f"Checking squad at {width}×{height}", flush=True)
    fighters = ["Arthur", "Rosie", "Nathan"]
    if phone:
        before = ["Wren", "Silas", "Nell"]
        fighters = ["Stag", "Silas", "Nell"]
        expect(tags).to_have_text(before)
        expect(combo).to_contain_text("Storm of Wings")
        initial = saved()
        action("merc 15")
        expect(tags).to_have_text(fighters)
        expect(combo).to_contain_text("Twin Fangs")
        assert saved() == initial, "preview wrote to storage"
        action("cancel")
        expect(tags).to_have_text(before)
        assert saved() == initial, "cancel wrote to storage"
        action("merc 15")
        action("confirm")
        assert saved()["team"] == [15, 7, 8]
        action("undo")
        expect(tags).to_have_text(before)
        expect(combo).to_contain_text("Storm of Wings")
        assert saved()["team"] == [6, 7, 8]
        action("merc 15")
        action("confirm")
        page.reload()
        expect(tags).to_have_text(fighters)
        expect(combo).to_contain_text("Twin Fangs")
        profile = saved()
        assert profile["hired"] == V16_SAVE["hired"]
        assert profile["crests"] == V16_SAVE["crests"]
        for name, attrs in V16_SAVE["members"].items():
            for field, value in attrs.items():
                assert profile["members"][name][field] == value, (name, field)
        action("leader")
        action("startAs 8")
    else:
        expect(tags).to_have_text(fighters)
        expect(combo).to_contain_text("Hold the Line")
        assert not saved()["hired"]
        action("merc 15")
        expect(page.locator(".missionDesk .deskInfo")).to_contain_text("Hartwood Keep")
        press('.missionDesk [data-act="back"]')
        expect(tags).to_have_text(fighters)
        # Experiment in Bravo, then return to an unchanged Alpha.
        action("plans")
        action("plan 1")
        action("slot 2")
        action("tab gear")
        action("equip 1")
        action("tab orders")
        action("order 1")
        assert saved()["members"]["nathan"]["weapon"] == 1
        assert saved()["members"]["nathan"]["order"] == "medic"
        action("combos")
        action("move 1")
        action("confirm")
        expect(tags).to_have_text(["Malik", "Priya", "Rei"])
        action("plans")
        action("plan 0")
        expect(tags).to_have_text(fighters)
        assert saved()["members"]["nathan"]["weapon"] == 0
        assert saved()["members"]["nathan"]["order"] == "auto"

    print("Squad checks passed. Starting combat.", flush=True)
    action("start")
    expect(home).to_be_hidden()
    expect(page.locator("#combo")).to_contain_text(
        "Twin Fangs" if phone else "Hold the Line"
    )
    auto = page.locator("#auto")
    expect(auto).to_have_attribute("aria-pressed", "false" if phone else "true")
    active = page.locator('#team button[aria-pressed="true"]')
    if phone:
        expect(active).to_have_attribute("aria-label", re.compile("^Nell,"))
    for fighter in fighters:
        press(f'#team button[aria-label^="{fighter},"]')
        expect(active).to_have_attribute("aria-label", re.compile(f"^{fighter},"))
        expect(page.locator("#fire")).to_be_visible()
    press("#auto")
    expect(auto).to_have_attribute("aria-pressed", "true")
    expect(page.locator("#fire")).to_be_hidden()
    press("#pause")
    expect(page.locator("#resume")).to_be_visible()
    press("#resume")
    expect(page.locator("#resume")).to_be_hidden()
    assert not errors, errors
    context.close()
    print(f"Passed {width}×{height} with {'returning' if phone else 'new'} squad", flush=True)


if __name__ == "__main__":
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(
            executable_path=which("chromium"), args=["--enable-unsafe-swiftshader"]
        )
        check(browser, phone=False)
        check(browser, phone=True)
        browser.close()
