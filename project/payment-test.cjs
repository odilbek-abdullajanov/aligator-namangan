const assert = require("node:assert/strict");
const proc = require("child_process").fork("server.cjs", {
  env: {
    ...process.env,
    DB: ":memory:",
    PORT: 4392,
    ADMIN_PASSWORD: "test",
    PAYME_ID: "test",
    PAYME_KEY: "local",
    CLICK_MERCHANT_ID: "123",
    CLICK_SERVICE_ID: "42",
    CLICK_SECRET_KEY: "local",
  },
});
const call = async (path, body) =>
  (
    await fetch("http://127.0.0.1:4392/api/" + path, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization:
          "Basic " + Buffer.from("Paycom:local").toString("base64"),
      },
      body: JSON.stringify(body),
    })
  ).json();
setTimeout(async () => {
  try {
    const o = await call("order", {
      name: "Test",
      phone: "+998000000000",
      lines: [{ id: 0, size: "M", qty: 1 }],
      online: true,
      total: 1350000,
    });
    assert.ok(o.url.startsWith("https://checkout.paycom.uz/"));
    const params = {
      account: { order_id: o.id },
      amount: 135000000,
      id: "123456789012345678901234",
      time: Date.now(),
      reason: 5,
    };
    const rpc = (method, p = params) =>
      call("payme", { id: 1, method, params: p });
    assert.equal(
      (await rpc("CheckPerformTransaction", { ...params, amount: 1 })).error
        .code,
      -31001,
    );
    assert.equal((await rpc("CheckPerformTransaction")).result.allow, true);
    for (const [method, state] of [
      ["CreateTransaction", 1],
      ["CreateTransaction", 1],
      ["PerformTransaction", 2],
      ["CheckTransaction", 2],
      ["CancelTransaction", -2],
      ["CancelTransaction", -2],
    ])
      assert.equal((await rpc(method)).result.state, state);
    const order = await call("order", {
      name: "Test",
      phone: "+998000000000",
      lines: [{ id: 0, size: "M", qty: 1 }],
      payment: "click",
      total: 1350000,
    });
    assert.ok(order.url.startsWith("https://my.click.uz/"));
    const request = async (action, wrong = false) => {
      const q = {
        action,
        click_trans_id: "70",
        merchant_trans_id: order.id,
        amount: "1350000.00",
        sign_time: "2026-12-25 12:34:56",
        error: "0",
        service_id: "42",
      };
      if (action) q.merchant_prepare_id = order.id;
      q.sign_string = require("crypto")
        .createHash("md5")
        .update(
          "7042local" +
            order.id +
            (action ? order.id : "") +
            q.amount +
            action +
            q.sign_time,
        )
        .digest("hex");
      if (wrong) q.sign_string = "0".repeat(32);
      return (
        await fetch("http://127.0.0.1:4392/api/click", {
          method: "POST",
          body: new URLSearchParams(q),
        })
      ).json();
    };
    assert.equal((await request(0, true)).error, -1);
    assert.equal((await request(1)).error, -6);
    assert.equal((await request(0)).error, 0);
    assert.equal((await request(1)).error, 0);
    assert.equal((await request(1)).error, -4);
    console.log("Local payment simulation passed");
  } finally {
    proc.kill();
  }
}, 700);
