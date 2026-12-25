const http = require("node:http"),
  fs = require("node:fs"),
  crypto = require("node:crypto"),
  { DatabaseSync } = require("node:sqlite");
process.chdir(__dirname);
const db = new DatabaseSync(process.env.DB || "shop.db"),
  env = process.env;
db.exec("CREATE TABLE IF NOT EXISTS shop(id INTEGER PRIMARY KEY,data TEXT)");
const read = () =>
  JSON.parse(
    db.prepare("SELECT data FROM shop WHERE id=1").get()?.data || "null",
  );
let revision = Date.now();
const save = (s) => {
  db.prepare("INSERT OR REPLACE INTO shop VALUES(1,?)").run(JSON.stringify(s));
  revision++;
};
if (!read())
  save({
    orders: [],
    tx: {},
    products: [
      "Zamsh kurtka|Замшевая куртка",
      "Trikotaj sviter|Вязаный свитер",
      "Polo|Поло",
      "Klassik shim|Классические брюки",
      "Chino shim|Чиносы",
      "Jinsi shim|Джинсы",
      "Zamsh lofer|Замшевые лоферы",
      "Krossovka|Кроссовки",
      "Derbi|Дерби",
    ].map((n, id) => ({
      id,
      n,
      cat: Math.floor(id / 3),
      img: id + ".webp",
      price: [1350, 450, 400, 550, 550, 550, 1550, 1350, 1550][id] * 1000,
      stock: Object.fromEntries(
        (id < 3 ? "M L XL XXL" : id < 6 ? "46 48 50 52 54" : "40 41 42 43 44")
          .split(" ")
          .map((k) => [k, 3]),
      ),
    })),
  });
const state = read();
if (!state.expanded) {
  const names = [
    "Yashil kurtka|Стёганая куртка",
    "Bordo sviter|Бордовый джемпер",
    "Oq ko‘ylak|Белая рубашка",
    "Zamsh bomber|Бомбер из замши",
    "Qora vodolazka|Чёрная водолазка",
    "Havorang ko‘ylak|Голубая рубашка",
    "Moviy jinsi|Светлые джинсы",
    "Kulrang shim|Серые брюки",
    "Zaytun chino|Оливковые чиносы",
  ];
  names.forEach((n, i) =>
    state.products.push({
      id: state.products.length,
      n,
      img: "new" + i + ".webp",
      cat: i < 6 ? 0 : 1,
      price: [1350, 450, 400, 1350, 450, 400, 550, 550, 550][i] * 1000,
      stock: Object.fromEntries(
        (i < 6 ? "S M L XL XXL" : "46 48 50 52 54")
          .split(" ")
          .map((k, j) => [k, 1 + ((i + j) % 5)]),
      ),
    }),
  );
  state.expanded = true;
  save(state);
}
if (!state.gallery) {
  state.gallery = [9, 1, 10, 3, 6, 14, 15, 0, 7].map((id, i) => ({
    id,
    color: [
      "#d9c3ac",
      "#a8b7c3",
      "#a8b7c3",
      "#947564",
      "#a8b7c3",
      "#b7b6a7",
      "#a8b7c3",
      "#d9c3ac",
      "#cbb9a1",
    ][i],
  }));
  save(state);
}
const clickReady = !!(
  env.CLICK_SERVICE_ID &&
  env.CLICK_MERCHANT_ID &&
  env.CLICK_SECRET_KEY
);
function clickPayment(s, p) {
  const {
    click_trans_id: id,
    service_id: service,
    merchant_trans_id: ref,
    merchant_prepare_id: prepare,
    amount,
    action,
    sign_time: time,
    sign_string: sign,
  } = p;
  const complete = action === "1";
  function reply(error, error_note) {
    return {
      click_trans_id: id,
      merchant_trans_id: ref,
      [complete ? "merchant_confirm_id" : "merchant_prepare_id"]: error
        ? null
        : Number(ref),
      error,
      error_note,
    };
  }
  if (
    !clickReady ||
    service !== env.CLICK_SERVICE_ID ||
    !/^\d+$/.test(id) ||
    !/^\d+$/.test(ref) ||
    !time ||
    !/^\d+(?:\.\d{1,2})?$/.test(amount) ||
    !/^-[0-9]+$|^0$/.test(p.error)
  )
    return reply(-8, "Bad request");
  if (!complete && action !== "0") return reply(-3, "Invalid action");
  const digest = crypto
    .createHash("md5")
    .update(
      [
        id,
        service,
        env.CLICK_SECRET_KEY,
        ref,
        complete ? prepare : "",
        amount,
        action,
        time,
      ].join(""),
    )
    .digest();
  if (
    !/^[a-f0-9]{32}$/i.test(sign) ||
    !crypto.timingSafeEqual(digest, Buffer.from(sign, "hex"))
  )
    return reply(-1, "Invalid signature");
  const o = s.orders.find((x) => x.id === ref && x.payment === "click");
  if (!o) return reply(-5, "Order not found");
  if (Number(amount) !== o.total) return reply(-2, "Incorrect amount");
  if (o.status === 4) return reply(-9, "Cancelled");
  if (o.paid) return reply(-4, "Already paid");
  const tx = "click-" + id;
  if (s.orders.some((x) => x !== o && x.tx === tx) || (o.tx && o.tx !== tx))
    return reply(-6, "Transaction conflict");
  if (!complete) {
    if (p.error !== "0") return reply(-8, "Invalid request");
    o.tx = tx;
  } else {
    if (prepare !== ref || o.tx !== tx) return reply(-6, "Not prepared");
    if (Number(p.error) < 0) {
      o.status = 4;
      stock(s, o, 1);
      save(s);
      return reply(-9, "Cancelled");
    }
    o.paid = true;
    o.status = 1;
  }
  save(s);
  return reply(0, "Success");
}
const key = env.ADMIN_PASSWORD || crypto.randomBytes(12).toString("hex"),
  token = crypto.randomUUID();
if (!env.ADMIN_PASSWORD) fs.writeFileSync("admin-password.txt", key);
const pay = !!(env.PAYME_ID && env.PAYME_KEY);
function check(v) {
  if (!v) throw Error();
}
function stock(s, o, d) {
  for (let l of o.lines) {
    let p = s.products[l.id];
    check((p.stock[l.size] += d * l.qty) >= 0);
  }
}
function merchant(s, { id, params: p, method }, auth) {
  let error = (code) => ({
    id,
    error: {
      code,
      message: {
        ru: "Ошибка операции",
        uz: "Amaliyotda xato",
        en: "Operation error",
      },
    },
  });
  if (
    !pay ||
    auth !==
      "Basic " + Buffer.from("Paycom:" + env.PAYME_KEY).toString("base64")
  )
    return error(-32504);
  let t = Object.hasOwn(s.tx, p.id) ? s.tx[p.id] : null,
    now = Date.now();
  let o = s.orders.find(
    (x) => x.id === String(t?.account.order_id ?? p.account?.order_id),
  );
  if (method === "GetStatement")
    return {
      id,
      result: {
        transactions: Object.values(s.tx).filter(
          (v) => v.time >= p.from && v.time <= p.to,
        ),
      },
    };
  if (["CreateTransaction", "CheckPerformTransaction"].includes(method)) {
    if (!o || !o.online || o.payment === "click") return error(-31050);
    if (p.amount !== o.total * 100) return error(-31001);
    if (t && t.account.order_id !== p.account.order_id) return error(-31008);
    if (!t && (o.status !== 0 || o.tx)) return error(-31008);
    if (method === "CheckPerformTransaction")
      return { id, result: { allow: true } };
    if (!t) {
      check(/^[a-f0-9]{24}$/i.test(p.id));
      o.tx = p.id;
      t = s.tx[p.id] = {
        id: p.id,
        time: p.time,
        amount: p.amount,
        account: p.account,
        create_time: now,
        perform_time: 0,
        cancel_time: 0,
        state: 1,
        transaction: o.id,
        reason: null,
      };
    }
  } else if (
    !["PerformTransaction", "CheckTransaction", "CancelTransaction"].includes(
      method,
    )
  )
    return error(-32601);
  if (!t) return error(-31003);
  if (method === "PerformTransaction") {
    if (t.state < 0) return error(-31008);
    if (t.state === 1) {
      t.state = 2;
      t.perform_time = now;
      o.paid = true;
      o.status = 1;
    }
  }
  if (method === "CancelTransaction" && t.state > 0) {
    if (o.status >= 2) return error(-31007);
    t.state = -t.state;
    t.reason = p.reason;
    t.cancel_time = now;
    o.paid = false;
    o.status = 4;
    stock(s, o, 1);
  }
  save(s);
  return { id, result: t };
}
let attempts = 0;
setInterval(() => (attempts = 0), 60000).unref();
http
  .createServer(async (req, res) => {
    let url = req.url.split("?")[0],
      admin = req.headers.cookie?.split("; ").includes("session=" + token);
    function json(x) {
      res.setHeader("Content-Type", "application/json");
      res.setHeader("Cache-Control", "no-store");
      res.end(JSON.stringify(x));
    }
    try {
      if (!url.startsWith("/api/")) {
        let f =
          "public" +
          (url === "/" ||
          url === "/admin" ||
          url === "/shop" ||
          url === "/shop/"
            ? "/index.html"
            : url);
        if (
          !/^public\/(images\/)?[\w-]+\.(woff2|html|js|css|webp|png)$/.test(
            f,
          ) ||
          !fs.existsSync(f)
        ) {
          res.writeHead(404).end();
          return;
        }
        res.setHeader(
          "Content-Type",
          {
            js: "text/javascript",
            css: "text/css",
            html: "text/html",
            webp: "image/webp",
            png: "image/png",
            woff2: "font/woff2",
          }[f.split(".").pop()],
        );
        return fs.createReadStream(f).pipe(res);
      }
      if (url === "/api/revision") return json(revision);
      if (url === "/api/data") {
        let s = read();
        return json({
          products: s.products,
          revision,
          barcodes: admin ? s.barcodes || {} : undefined,
          pay,
          clickReady,
          gallery: s.gallery,
          orders: admin ? s.orders : undefined,
        });
      }
      check(
        req.method === "POST" &&
          (req.headers["content-type"]?.startsWith("application/json") ||
            (url === "/api/click" &&
              req.headers["content-type"]?.startsWith(
                "application/x-www-form-urlencoded",
              ))),
      );
      let raw = "";
      req.setEncoding("utf8");
      for await (let chunk of req) {
        raw += chunk;
        check(raw.length < 3500000);
      }
      if (url === "/api/click")
        return json(
          clickPayment(read(), Object.fromEntries(new URLSearchParams(raw))),
        );
      let b = JSON.parse(raw),
        s = read();
      if (url === "/api/payme")
        return json(merchant(s, b, req.headers.authorization));
      if (url === "/api/order" || url === "/api/pos") {
        const pos = url === "/api/pos";
        if (pos) {
          check(
            admin &&
              typeof b.receipt === "string" &&
              /^[0-9a-f-]{36}$/.test(b.receipt) &&
              ["cash", "card", "mixed"].includes(b.payment),
          );
          const existing = s.orders.find((o) => o.receipt === b.receipt);
          if (existing) return json({ id: existing.id });
        }
        check(
          pos ||
            (/^\+998\d{9}$/.test(b.phone) &&
              typeof b.name === "string" &&
              b.name.trim() &&
              b.name.length <= 80),
        );
        check(
          Array.isArray(b.lines) && b.lines.length > 0 && b.lines.length <= 50,
        );
        let lines = b.lines.map(({ id, size, qty }) => {
          let p = s.products[id];
          check(
            Number.isInteger(id) &&
              Number.isInteger(qty) &&
              qty > 0 &&
              qty <= 99999 &&
              Object.hasOwn(p.stock, size) &&
              typeof size === "string",
          );
          return { id, size, qty, n: p.n, price: p.price };
        });
        const payment = b.payment ?? (b.online ? "payme" : "cash");
        check(
          pos ||
            payment === "cash" ||
            (payment === "payme" && pay) ||
            (payment === "click" && clickReady),
        );
        const delivery = !pos && b.delivery === true;
        if (delivery)
          check(
            typeof b.address === "string" &&
              b.address.trim().length >= 5 &&
              b.address.length <= 260,
          );
        let o = {
          id: String(10001 + s.orders.length),
          channel: pos ? "store" : "web",
          receipt: pos ? b.receipt : undefined,
          name: pos ? "" : b.name,
          phone: pos ? "" : b.phone,
          lines,
          total: lines.reduce((a, l) => a + l.qty * l.price, 0),
          status: pos ? 3 : 0,
          paid: pos,
          soldAt: pos ? Date.now() : undefined,
          date: Date.now(),
          online: !pos && payment !== "cash",
          payment,
          delivery,
          address: delivery ? b.address.trim() : "",
        };
        if (pos) {
          o.subtotal = o.total;
          o.discount = b.discount ?? 0;
          check(
            Number.isSafeInteger(o.discount) &&
              o.discount >= 0 &&
              o.discount < o.total,
          );
          o.total -= o.discount;
          o.card =
            payment === "card" ? o.total : payment === "cash" ? 0 : b.card;
          check(
            Number.isSafeInteger(o.card) &&
              (payment !== "mixed" || (o.card > 0 && o.card < o.total)),
          );
          o.cash = o.total - o.card;
          o.received = b.received ?? o.cash;
          check(
            Number.isSafeInteger(o.received) &&
              o.received >= o.cash &&
              (o.cash > 0 || o.received === 0),
          );
          o.change = o.received - o.cash;
          o.cashier = String(b.cashier || "")
            .trim()
            .slice(0, 40);
        }
        check(o.total === b.total);
        stock(s, o, -1);
        s.orders.unshift(o);
        save(s);
        return json({
          id: o.id,
          url:
            payment === "click"
              ? "https://my.click.uz/services/pay/?" +
                new URLSearchParams({
                  service_id: env.CLICK_SERVICE_ID,
                  merchant_id: env.CLICK_MERCHANT_ID,
                  amount: String(o.total),
                  transaction_param: o.id,
                  ...(env.PUBLIC_URL
                    ? { return_url: env.PUBLIC_URL + "/shop" }
                    : {}),
                })
              : o.online
                ? "https://checkout.paycom.uz/" +
                  Buffer.from(
                    "m=" +
                      env.PAYME_ID +
                      ";ac.order_id=" +
                      o.id +
                      ";a=" +
                      o.total * 100 +
                      ";l=" +
                      (b.ru ? "ru" : "uz"),
                  ).toString("base64")
                : null,
        });
      }
      if (url === "/api/login") {
        check(++attempts <= 15 && b.key === key);
        res.setHeader(
          "Set-Cookie",
          "session=" + token + "; HttpOnly; SameSite=Strict; Path=/",
        );
        return json(true);
      }
      check(admin);
      if (url === "/api/logout") {
        res.setHeader("Set-Cookie", "session=; Max-Age=0; Path=/");
        return json(true);
      }
      if (url === "/api/void-sale") {
        const o = s.orders.find((x) => x.id === b.id);
        check(o?.channel === "store" && o.status === 3);
        o.status = 4;
        o.voidAt = Date.now();
        o.paid = false;
        stock(s, o, 1);
      } else if (url === "/api/gallery") {
        check(
          Array.isArray(b.items) &&
            b.items.length > 0 &&
            b.items.length <= s.products.length &&
            new Set(b.items.map((a) => a.id)).size === b.items.length,
        );
        s.gallery = b.items.map(({ id, color }) => {
          check(
            Number.isInteger(id) &&
              s.products[id] &&
              /^#[a-f0-9]{6}$/i.test(color),
          );
          return { id, color };
        });
      } else if (url === "/api/status") {
        let o = s.orders.find((x) => x.id === b.id);
        check(
          o.status < 3 &&
            ((b.status === 4 && !o.tx) ||
              (b.status === o.status + 1 && (!o.online || o.paid))),
        );
        o.status = b.status;
        if (o.status === 3) o.soldAt = Date.now();
        if (o.status === 4) stock(s, o, 1);
      } else if (url === "/api/product") {
        let { id, n, price, cat, stock: q, file } = b,
          p = s.products[id];
        check(
          id === (p?.id ?? s.products.length) &&
            /^[^|<>]{1,60}\|[^|<>]{1,60}$/.test(n) &&
            [0, 1, 2].includes(cat) &&
            Number.isSafeInteger(price) &&
            price > 0 &&
            price < 1e9 &&
            Object.keys(q).length &&
            Object.entries(q).every(
              ([k, v]) =>
                /^[A-Z0-9-]{1,8}$/.test(k) &&
                Number.isInteger(v) &&
                v >= 0 &&
                v < 100000,
            ),
        );
        if (p)
          check(
            JSON.stringify(p.stock) === b.old &&
              Object.keys(p.stock).every((k) => Object.hasOwn(q, k)),
          );
        if (b.codes) {
          const codes = (s.barcodes ??= {});
          for (const [code, entry] of Object.entries(codes))
            if (entry.id === id) delete codes[code];
          for (const [size, code] of Object.entries(b.codes)) {
            check(
              Object.hasOwn(q, size) &&
                typeof code === "string" &&
                /^[A-Z0-9-]{3,40}$/.test(code) &&
                !Object.hasOwn(codes, code),
            );
            codes[code] = { id, size };
          }
        }
        let img = p?.img;
        if (file) {
          check(/^data:image\/(png|webp);base64,/.test(file));
          img = crypto.randomUUID() + "." + file.split("/")[1].split(";")[0];
          fs.writeFileSync(
            "public/images/" + img,
            Buffer.from(file.split(",")[1], "base64"),
          );
        }
        check(img);
        s.products[id] = { id, n, price, cat, stock: q, img };
      } else check(false);
      save(s);
      json(true);
    } catch {
      res.writeHead(400).end("{}");
    }
  })
  .listen(Number(env.PORT || 4390), "127.0.0.1");
