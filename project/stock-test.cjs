const assert = require("node:assert/strict"),
  { chromium } = require("playwright");
const proc = require("child_process").fork("server.cjs", {
  env: { ...process.env, PORT: 4393, DB: ":memory:", ADMIN_PASSWORD: "test" },
});
const base = "http://127.0.0.1:4393";
(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const p = await browser.newPage(),
      customer = await browser.newPage();
    p.setDefaultTimeout(5000);
    p.on("dialog", (d) => d.accept());
    p.on("pageerror", console.error);
    await p.goto(base + "/admin");
    await p.fill("[name=pass]", "test");
    await p.click(".login button");
    await p.click("nav button:nth-child(2)");
    await p
      .locator("#list .row")
      .filter({ hasText: "Yashil kurtka" })
      .locator("button")
      .click();
    await p.locator(".quantity .barcode").first().fill("123456");
    await p.click("dialog .primary");
    await p.waitForSelector("dialog", { state: "hidden" });
    await p.click("nav button:nth-child(5)");
    await customer.goto(base + "/shop");
    await customer
      .locator("article")
      .filter({ hasText: "Yashil kurtka" })
      .locator(".card")
      .click();
    await p.fill("#scan", "123456");
    await p.press("#scan", "Enter");
    await p.waitForSelector("#basket .saleLine");
    await p.click("#sell");
    await p.waitForSelector('#notice:has-text("Sotildi")');
    await customer.waitForFunction(
      () => document.querySelector("dialog select option").disabled,
      null,
      { timeout: 9000 },
    );
    const data = async () => (await p.request.get(base + "/api/data")).json();
    const post = async (path, data) =>
      p.request.post(base + "/api/" + path, { data });
    const count = async () => (await data()).products[9].stock.S;
    assert.equal(await count(), 0);
    const body = {
      lines: [{ id: 9, size: "S", qty: 1 }],
      payment: "cash",
      total: 1350000,
      name: "Test",
      phone: "+998000000000",
    };
    assert.equal((await post("order", body)).status(), 400);
    const sale = (await data()).orders[0];
    assert.equal(
      (await post("pos", { ...body, receipt: sale.receipt })).status(),
      200,
    );
    assert.equal((await data()).orders.length, 1);
    await p.click("nav button:nth-child(6)");
    const row = p.locator("tr").filter({ hasText: "Yashil kurtka · S" });
    assert.deepEqual(await row.locator("td").allTextContents(), [
      "Yashil kurtka · S",
      "0",
      "0",
      "1",
      "0",
      "1",
    ]);
    await p.click('#list .row button:has-text("Bekor qilish")');
    await p.waitForSelector('#list .row:has-text("Bekor qilingan")');
    assert.equal(await count(), 1);
    assert.equal((await post("void-sale", { id: sale.id })).status(), 400);
    const results = await Promise.all([
      post("order", body),
      post("pos", { ...body, receipt: crypto.randomUUID() }),
    ]);
    assert.deepEqual(results.map((x) => x.status()).sort(), [200, 400]);
    assert.equal(await count(), 0);
    const x = (await data()).orders[0];
    if (x.channel === "store") await post("void-sale", { id: x.id });
    else await post("status", { id: x.id, status: 4 });
    const { id } = await (await post("order", body)).json();
    for (let status of [1, 2, 3])
      assert.equal((await post("status", { id, status })).status(), 200);
    assert.equal(await count(), 0);
    await p.click(".admin .bar button");
    await p.waitForFunction(() =>
      document
        .querySelectorAll(".salesSummary h3")[1]
        .textContent.includes("350"),
    );
    assert.deepEqual(await row.locator("td").allTextContents(), [
      "Yashil kurtka · S",
      "0",
      "0",
      "0",
      "1",
      "1",
    ]);
    console.log(
      "Stock sync, barcode, duplicate sale, cancellation, last item race and reporting passed",
    );
  } finally {
    await browser.close();
    proc.kill();
  }
})();
