const { chromium } = require("playwright"),
  s = require("sharp");
let proc = require("child_process").fork("server.cjs", {
  env: { ...process.env, DB: ":memory:", PORT: 4391, ADMIN_PASSWORD: "test" },
});
(async () => {
  let b = await chromium.launch({ channel: "chrome" });
  try {
    let p = await b.newPage({ viewport: { width: 1440, height: 900 } });
    p.setDefaultTimeout(3500);
    p.on("pageerror", console.error);
    p.on("dialog", (d) => {
      console.log(d.message());
      d.accept();
    });
    let root = "http://127.0.0.1:4391";
    await p.goto(root);
    await p.waitForSelector(".card");
    await p.waitForTimeout(800);
    await s(await p.screenshot())
      .resize(800)
      .png()
      .toFile("desktop.png");
    await p.setViewportSize({ width: 390, height: 844 });
    await s(await p.screenshot())
      .resize(280)
      .png()
      .toFile("mobile.png");
    await p.goto(root + "/shop");
    await p.click(".card");
    await p.click("dialog .primary");
    await p.click("dialog .primary");
    await p.check("[value=delivery]");
    await p.fill("textarea", "Namangan 123");
    await p.fill("[name=customer]", "Test");
    await p.fill("[name=phone]", "+998000000000");
    await p.click("form button.primary");
    await p.waitForSelector("text=#10001");
    await p.goto(root + "/admin");
    await p.fill("[name=pass]", "test");
    await p.click("form button.primary");
    await p.waitForSelector("#list .row:has-text('Namangan 123')");
    console.log(await p.innerText("#list"));
    await p.click("#list .row button:last-child");
    await p.waitForSelector('#list b:has-text("Bekor qilingan")');
    await p.click("nav button:nth-child(2)");
    console.log(await p.innerText("#list .row:first-child"));
    await p.click("#list button");
    await p.click("fieldset > button");
    await p.fill(".quantity:last-child input:first-child", "XS");
    await p.fill(".quantity:last-child input[type=number]", "7");
    await p.click("form button.primary");
    await p.waitForSelector("dialog", { state: "hidden" });
    await p.waitForSelector("text=XS × 7");
    await p.click("nav button:nth-child(4)");
    await p.click(".editor button[aria-label=Next]");
    await p.fill(".editor input[type=color]", "#221122");
    await p.click(".galleryTools .primary");
    await p.waitForSelector('output:has-text("Saqlandi")');
    await p.goto(root);
    await p.waitForSelector('article[style*="#221122"]');
    await p.locator("#contact").scrollIntoViewIfNeeded();
    await p.waitForTimeout(1000);
    await p.locator("#contact").screenshot({ path: "footer.png" });
    await p.goto(root + "/shop");
    await p.waitForSelector(".card");
    await s(await p.screenshot())
      .resize(320)
      .png()
      .toFile("market.png");
    await p.selectOption("#fit", "XS");
    await p.waitForSelector('.card:has-text("XS")');
    await p.setViewportSize({ width: 1360, height: 850 });
    await p.goto(root + "/#studio");
    await p.waitForTimeout(1500);
    await s(await p.screenshot())
      .resize(760)
      .png()
      .toFile("studio.png");
    const fixed = await p.locator("#slot1 img").elementHandle();
    await p.click(".model div:first-child button:last-child");
    if (!(await fixed.evaluate((el) => el.isConnected)))
      throw Error("Other item re-rendered");
    await p.click("#piece1 input");
    await p.click("#piece2 input");
    await p.waitForSelector('#subtotal button:has-text("(1)")');
    await p.emulateMedia({ reducedMotion: "reduce" });
    await s(await p.screenshot({ fullPage: true }))
      .resize(480)
      .png()
      .toFile("full.png");
    await p.click(".kit button.primary");
    console.log(await p.innerText("dialog"));
  } finally {
    await b.close();
    proc.kill();
  }
})();
