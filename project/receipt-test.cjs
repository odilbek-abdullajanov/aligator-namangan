const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  sharp = require("sharp");
const proc = require("node:child_process").fork("server.cjs", {
  env: { ...process.env, DB: ":memory:", PORT: 4394, ADMIN_PASSWORD: "test" },
});
(async () => {
  require("node:fs").mkdirSync("build", { recursive: true });
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const p = await browser.newPage({ viewport: { width: 1430, height: 940 } });
    p.setDefaultTimeout(5000);
    p.on("dialog", (d) => d.accept());
    p.on("pageerror", console.error);
    await p.goto("http://127.0.0.1:4394/admin");
    await p.fill("[name=pass]", "test");
    await p.click(".login button");
    await p.click("nav button:nth-child(5)");
    await p.fill("#cashier", "Demo");
    await p.locator(".sku button").first().click();
    await p.locator(".sku").nth(1).locator("button").first().click();
    await p.fill("#discount", "100000");
    await p.selectOption("#tender", "mixed");
    await p.fill("#cardIn", "1200000");
    await p.fill("#cashIn", "600000");
    assert.match(await p.innerText("#breakdown"), /100.000/);
    await sharp(await p.screenshot())
      .resize(860)
      .png()
      .toFile("pos.png");
    await p.click("#sell");
    await p.click("#notice button");
    await p.waitForSelector("#slip img");
    await p.locator("#slip img").evaluate((i) => i.decode());
    for (const paper of ["80", "58"]) {
      await p.selectOption("#paper", paper);
      assert.equal(await p.locator(".slipItem").count(), 2);
      assert.match(await p.innerText("#slip"), /1.700.000/);
      await p.emulateMedia({ media: "print" });
      await p.locator("#slip").screenshot({ path: "receipt" + paper + ".png" });
      await p.pdf({
        path: "build/sample" + paper + ".pdf",
        width: paper + "mm",
        height: "180mm",
        printBackground: true,
      });
      await p.emulateMedia({ media: "screen" });
    }
    await p.selectOption("#part", "1");
    assert.equal(await p.locator(".slipItem").count(), 1);
    await p.keyboard.press("Escape");
    await p.setViewportSize({ width: 390, height: 844 });
    assert.ok(await p.evaluate(() => document.body.scrollWidth <= innerWidth));
    await p.click(".posHead button:nth-of-type(2)");
    await p.click(".historyLine");
    await p.waitForSelector("#slip");
    console.log(
      "Receipt, payment split, change, item selection and reprint OK",
    );
  } finally {
    await browser.close();
    proc.kill();
  }
})();
