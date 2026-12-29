const { chromium } = require("playwright");
(async () => {
  const fs = require("node:fs"),
    path = require("node:path");
  const root = path.resolve(__dirname, "../dist");
  const server = require("node:http")
    .createServer((req, res) => {
      let name = new URL(req.url, "http://localhost").pathname;
      if (["/", "/admin", "/shop"].includes(name)) name = "/index.html";
      const file = path.resolve(root, "." + name);
      if (
        !file.startsWith(root + path.sep) ||
        !fs.existsSync(file) ||
        !fs.statSync(file).isFile()
      ) {
        res.writeHead(404).end();
        return;
      }
      res.setHeader(
        "Content-Type",
        {
          ".html": "text/html",
          ".js": "text/javascript",
          ".css": "text/css",
          ".webp": "image/webp",
          ".woff2": "font/woff2",
        }[path.extname(file)] || "application/octet-stream",
      );
      fs.createReadStream(file).pipe(res);
    })
    .listen(4439, "127.0.0.1");
  const b = await chromium.launch({ channel: "chrome" });
  try {
    const p = await b.newPage({ reducedMotion: "reduce" });
    const sharp = require("sharp"),
      issues = new Set();
    p.on("pageerror", (e) => issues.add(e.message));
    const url = process.argv[2] || "http://127.0.0.1:4439";
    const widths = [
      320, 375, 430, 600, 760, 768, 820, 1024, 1280, 1440, 1920, 2560,
    ];
    async function check(view) {
      for (const width of widths) {
        await p.setViewportSize({
          width,
          height:
            width <= 430 ? 800 : width < 900 ? 1024 : width < 1500 ? 768 : 1080,
        });
        const err = await p.evaluate(() => {
          const errors = [];
          const q = (s) => document.querySelector(s);
          const box = (s) => q(s).getBoundingClientRect();
          if (document.body.scrollWidth > innerWidth + 1)
            errors.push("body " + document.body.scrollWidth);
          for (let x of document.querySelectorAll(
            "header, .kit, .row, .sku, .ticket, .pos, .metrics, .filters, .bar, dialog[open], #list, .admin nav, .galleryTools, .footGrid, .stockPane, .register #items, .quantity, .shop article, .model",
          )) {
            if (x.clientWidth && x.scrollWidth > x.clientWidth + 2)
              errors.push(
                (x.className || x.tagName) +
                  "+" +
                  (x.scrollWidth - x.clientWidth),
              );
          }
          if (q("#studio") && innerWidth > 760) {
            let a = box("#studio"),
              f = box(".model");
            if (
              Math.abs(a.top - f.top) > 1 ||
              Math.abs(a.bottom - f.bottom) > 1
            )
              errors.push("studio inset " + Math.round(f.top - a.top));
          }
          if (q("#hero")) {
            let c = box(".copy"),
              d = box(".display"),
              sw = box(".swatches");
            if (c.bottom > box("#hero").top + box("#hero").height * 0.95)
              errors.push("hero overflow");
            if (c.right > sw.left && c.bottom > sw.top && sw.bottom > c.top)
              errors.push("swatch overlap");
          }
          return [...new Set(errors)];
        });
        if (err.length) issues.add([view, width, ...err].join(" "));
        if (
          view === "home" &&
          process.env.SHOTS &&
          [320, 820, 1920].includes(width)
        ) {
          await sharp(await p.locator("#studio").screenshot())
            .resize({ width: Math.min(width, 820) })
            .png()
            .toFile("build/studio" + width + ".png");
          await p.evaluate(() => window.scrollTo(0, 0));
        }
        if (
          process.env.SHOTS &&
          [375, 760, 820, 1920].includes(width) &&
          ["home", "shop", "pos"].includes(view)
        ) {
          await sharp(await p.screenshot())
            .resize({ width: 400 })
            .png()
            .toFile("build/" + view + width + ".png");
        }
      }
    }
    const assert = require("node:assert/strict");
    await p.goto(url);
    assert.equal(await p.locator("#brandIntro").count(), 0);
    await p.emulateMedia({ reducedMotion: "no-preference" });
    for (const width of [375, 1440]) {
      await p.setViewportSize({ width, height: 820 });
      await p.goto(url, { waitUntil: "domcontentloaded" });
      const intro = p.locator("#brandIntro");
      await intro.waitFor({ state: "visible", timeout: 3000 });
      const frame = (ms) => intro.evaluate((el, time) => {
        for (const animation of el.getAnimations({ subtree: true })) {
          animation.pause();
          animation.currentTime = time;
        }
        return [el.querySelector("span"), el.querySelector("em")].map(node =>
          getComputedStyle(node).opacity
        );
      }, ms);
      assert.equal(await intro.evaluate(el => getComputedStyle(el).animationDuration), "3.5s");
      assert.deepEqual(await frame(630), ["1", "0"]);
      const rect = await intro.locator("span").boundingBox();
      assert.ok(rect.width < Math.min(width * 0.5, 350));
      assert.ok(Math.abs(rect.x + rect.width / 2 - width / 2) < 1);
      assert.deepEqual(await frame(1575), ["0", "0"]);
      assert.ok((await intro.locator("span").boundingBox()).y > rect.y);
      assert.deepEqual(await frame(2380), ["0", "1"]);
      const lineRect = await intro.locator("em").boundingBox();
      assert.ok(lineRect.width < width);
      assert.ok(Math.abs(lineRect.x + lineRect.width / 2 - width / 2) < 1);
      if (process.env.SHOTS)
        await sharp(await p.screenshot())
          .resize({ width: Math.min(width, 700) })
          .png()
          .toFile("build/intro" + width + ".png");
      await intro.evaluate(el => el.getAnimations({ subtree: true }).forEach(a => a.play()));
      await intro.waitFor({ state: "detached", timeout: 3000 });
      await p.waitForSelector("#banner .current");
    }
    await p.reload({ waitUntil: "domcontentloaded" });
    await p.keyboard.press("Escape");
    assert.equal(await p.locator("#brandIntro").count(), 0);
    await p.emulateMedia({ reducedMotion: "reduce" });
    for (const lang of [0, 1]) {
      await p.goto(url);
      await p.evaluate((l) => {
        localStorage.clear();
        localStorage.lang = l;
      }, lang);
      await p.goto(url);
      await p.waitForSelector("#studio .model");
      await p.evaluate(() => document.fonts.ready);
      await check("home");
      await p.evaluate(() => {
        swap(0, 1);
        swap(1, 1);
        swap(2, 1);
        togglePiece(1);
        banner(2);
      });
      await check("swapped");
      await p.goto(url + "/shop");
      await p.waitForSelector(".card");
      await check("shop");
      await p.evaluate(() => search());
      if (
        !(await p.evaluate(
          () =>
            document.activeElement === document.querySelector("dialog input"),
        ))
      )
        issues.add("search focus");
      await p.evaluate(() => detail(0));
      await check("detail");
      await p.evaluate(() => add([0, 3, 6]));
      await check("cart");
      await p.evaluate(() => checkout());
      await check("checkout");
      await p.goto(url + "/admin");
      await p.waitForSelector(".metrics");
      for (const [i, name] of [
        "orders",
        "stock",
        "low",
        "gallery",
        "pos",
        "report",
      ].entries()) {
        await p.evaluate((i) => {
          tab = i;
          dashboard();
        }, i);
        await check(name);
      }
      await p.evaluate(() => edit(0));
      await check("edit");
    }
    await p.emulateMedia({ reducedMotion: "no-preference" });
    await p.goto(url);
    await p.waitForSelector("#banner .current");
    await p.waitForSelector("#brandIntro", { state: "detached" });
    for (const [width, height] of [
      [793, 810],
      [390, 844],
      [1440, 900],
      [820, 420],
    ]) {
      await p.setViewportSize({ width, height });
      const overlap = await p.evaluate(() => {
        const a = document.querySelector(".pager").getBoundingClientRect(),
          b = document.querySelector(".skipLooks").getBoundingClientRect();
        return (
          a.left < b.right &&
          a.right > b.left &&
          a.top < b.bottom &&
          a.bottom > b.top
        );
      });
      if (overlap) issues.add("Pager overlap " + width);
      for (const step of [0, 1, 2, 1, 0]) {
        await p.evaluate(
          (i) =>
            window.scrollTo({
              top: i
                ? document.querySelector("#campaign").offsetTop +
                  innerHeight * 0.45 * i
                : 0,
              behavior: "instant",
            }),
          step,
        );
        await p.waitForSelector("#hero.s" + step);
      }
      if (height > 600) {
        await p.click("#banner .pager button:last-child");
        await p.waitForSelector("#hero.s1");
        await p.click(".skipLooks");
        await p.waitForSelector(".quickShop:not([hidden])");
        await p.waitForTimeout(850);
        await p.click(".quickShop a:last-child");
        await p.waitForFunction(() => scrollY === 0);
      }
    }
    await p.evaluate(() =>
      document.querySelector("#studio").scrollIntoView({ behavior: "instant" }),
    );
    await p.click(".quickShop a:first-child");
    await p.waitForURL("**/shop");
    console.log([...issues].join("\n") || "All layout checks passed");
    if (issues.size) process.exitCode = 1;
  } finally {
    await b.close();
    server.close();
  }
})();
