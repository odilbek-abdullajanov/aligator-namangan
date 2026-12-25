const units = (a) => sum(a.flatMap((o) => o.lines.map((l) => l.qty)));
let receipt = admin ? crypto.randomUUID() : null,
  basket = [],
  method = "cash",
  busy = false,
  period = "all",
  notice = "";
const payLabel = (k) =>
  t(
    {
      cash: "Naqd|Наличные",
      card: "Terminal|Терминал",
      mixed: "Aralash|Смешанная",
      payme: "Payme",
      click: "Click",
    }[k] || "Naqd|Наличные",
  );
const qtyLabel = "dona|шт.";
let department = -1,
  discount = 0,
  cashIn = "",
  cardIn = "",
  cashier = localStorage.operatorName || "",
  lastSale,
  autoPrint = localStorage.autoPrint === "1";
let heldSales = JSON.parse(sessionStorage.savedCarts || "[]");
function registerPage() {
  $("#list").innerHTML = `<div class="posHead"><h3>${t("Kassa|Касса")}</h3>
 <input maxlength="40" id="cashier" aria-label="Cashier" placeholder="${t("Kassir ismi|Имя кассира")}" value="${esc(cashier)}" oninput="localStorage.operatorName=cashier=this.value">
 ${btn(t("Kunlik savdo|Продажи за день"), "dailySales()")}
 ${btn(t("Cheklar|Чеки"), "salesHistory()")}
 ${btn(t("Saqlangan|Отложенные") + " (" + heldSales.length + ")", "heldList()")}</div>
 <div class="pos"><div class="stockPane">
 <input type="search" id="scan" autocomplete="off" placeholder="${t("Mahsulot nomi yoki shtrix-kod|Название или штрихкод")}   ·   F2" oninput="renderRegister()" onkeydown="scanCode(event)">
 <div id="dept"></div><div id="items"></div></div>
 <div class="ticket"><div class="ticketHead"><h3>${t("Joriy savdo|Текущая продажа")}</h3>${btn(t("Saqlash|Отложить"), "park()")}${btn("×", "clearCart()", "", "Clear")}</div>
 <div id="notice"></div><div id="basket"></div>
 <div class="pricePair"><label>${t("Chegirma, so‘m|Скидка, сум")}<input id="discount" type="number" min="0" step="1" placeholder="0" value="${discount || ""}" oninput="discount=+this.value;totals()"></label>
 <label>${t("To‘lov|Оплата")}<select id="tender" onchange="method=this.value;cashIn=cardIn='';totals()">${["cash", "card", "mixed"].map((k) => '<option value="' + k + '">' + payLabel(k) + "</option>").join("")}</select></label></div>
 <div class="pricePair"><label id="cashBox">${t("Olingan naqd|Получено наличными")}<input id="cashIn" type="number" min="0" oninput="cashIn=this.value;totals()"></label>
 <label id="cardBox">${t("Terminal summasi|Сумма по карте")}<input id="cardIn" type="number" min="0" oninput="cardIn=this.value;totals()"></label></div>
 <div id="breakdown"></div><button class="primary" id="sell" onclick="sell()"></button>
 <label class="auto"><input type="checkbox" ${autoPrint ? "checked" : ""} onchange="autoPrint=this.checked;localStorage.autoPrint=+autoPrint">${t("Savdodan so‘ng chop etish|Печать после продажи")}</label>
 </div></div>`;
  $("#tender").value = method;
  $("#cashIn").value = cashIn;
  $("#cardIn").value = cardIn;
  renderRegister();
}
function calc() {
  const total = posTotal() - discount,
    card = method === "card" ? total : method === "mixed" ? Number(cardIn) : 0,
    cash = total - card,
    received = method === "card" ? 0 : cashIn === "" ? cash : Number(cashIn);
  return { total, card, cash, received, change: received - cash };
}
const pair = (k, v) =>
  '<div class="pair"><div>' + k + "</div><strong>" + v + "</strong></div>";
function totals() {
  const { total, card, cash, received, change } = calc();
  const valid =
    total > 0 &&
    [discount, card, cash, received, change].every(
      (x) => Number.isSafeInteger(x) && x >= 0,
    ) &&
    (method !== "mixed" || (card > 0 && cash > 0));
  $("#cashBox").hidden = method === "card";
  $("#cardBox").hidden = method !== "mixed";
  $("#cashIn").value = cashIn;
  $("#cardIn").value = cardIn;
  $("#cashIn").placeholder = money(Math.max(0, cash));
  $("#breakdown").innerHTML =
    pair(sum(basket.map((l) => l.qty)) + " " + t(qtyLabel), money(posTotal())) +
    (method === "mixed" ? pair(t("Naqd qismi|Наличными"), money(cash)) : "") +
    (method !== "card"
      ? pair(t("Qaytim|Сдача"), money(Math.max(change, 0)))
      : "") +
    (basket.length && !valid
      ? "<b>" + t("Summalarni tekshiring|Проверьте суммы") + "</b>"
      : "");
  $("#sell").disabled =
    busy || !valid || basket.some((l) => products[l.id].stock[l.size] < l.qty);
  $("#sell").textContent =
    t("Sotish|Продать") + " · " + money(Math.max(0, total));
}
function clearState() {
  basket = [];
  discount = 0;
  cashIn = cardIn = "";
  method = "cash";
  receipt = crypto.randomUUID();
  notice = "";
}
function clearCart() {
  if (!busy && confirm(t("Savat tozalansinmi?|Очистить корзину?"))) {
    clearState();
    registerPage();
  }
}
function park() {
  if (busy || !basket.length) return;
  heldSales.push({ basket, discount });
  sessionStorage.savedCarts = JSON.stringify(heldSales);
  clearState();
  registerPage();
}
function heldList() {
  modal(
    "<h3>" +
      t("Saqlangan savatlar|Отложенные чеки") +
      "</h3><p>" +
      t(
        "Savat saqlanganda mahsulot band qilinmaydi.|Отложенный чек не резервирует товар.",
      ) +
      "</p>" +
      (heldSales
        .map((h, i) =>
          btn(
            h.basket
              .map(
                (l) => esc(t(products[l.id].n)) + " " + l.size + " × " + l.qty,
              )
              .join(", "),
            "resumeCart(" + i + ")",
            "historyLine",
          ),
        )
        .join("") || t(empty)),
  );
}
function resumeCart(i) {
  if (basket.length) park();
  const item = heldSales.splice(i, 1)[0];
  sessionStorage.savedCarts = JSON.stringify(heldSales);
  clearState();
  basket = item.basket;
  discount = item.discount;
  panel.close();
  registerPage();
}
function scanCode(e) {
  if (e.key !== "Enter" || busy) return;
  e.preventDefault();
  const x = barcodes[e.target.value.trim().toUpperCase()];
  if (!x) {
    notice = t(
      "Kod topilmadi. Omborda o‘lchamga kod biriktiring.|Код не найден. Привяжите его к размеру на складе.",
    );
    renderRegister();
    return;
  }
  e.target.value = "";
  pick(x.id, x.size, 1);
}
function pick(id, size, delta) {
  if (busy) return;
  const line = basket.find((l) => l.id === id && l.size === size);
  const qty = (line?.qty || 0) + delta;
  if (delta > 0 && qty > products[id].stock[size])
    notice = t("Bu o‘lcham qolmagan|Размер закончился");
  else {
    notice = "";
    lastSale = undefined;
    if (line) line.qty = qty;
    else basket.push({ id, size, qty });
    basket = basket.filter((l) => l.qty > 0);
    receipt = crypto.randomUUID();
  }
  renderRegister();
}
const posTotal = () => sum(basket.map((l) => products[l.id].price * l.qty));
function renderRegister() {
  if (!$("#scan")) return;
  $("#dept").innerHTML = [all, ...cats]
    .map((k, i) =>
      btn(
        t(k),
        "department=" + (i - 1) + ";renderRegister()",
        department === i - 1 ? "selected" : "",
      ),
    )
    .join("");
  const term = $("#scan").value.trim().toLowerCase();
  $("#items").innerHTML =
    products
      .filter((p) => term || department < 0 || p.cat === department)
      .filter(
        (p) =>
          p.n.toLowerCase().includes(term) ||
          barcodes[term.toUpperCase()]?.id === p.id,
      )
      .map(
        (p) =>
          `<div class="sku">${pic(p)}<div><strong>${esc(t(p.n))}</strong> ${money(p.price)}<div>${Object.entries(
            p.stock,
          )
            .map(([k, v]) => {
              const free =
                v -
                (basket.find((l) => l.id === p.id && l.size === k)?.qty || 0);
              return `<button ${free <= 0 ? "disabled" : ""} onclick="pick(${p.id},'${k}',1)">${k} <small>${Math.max(0, free)} ${t("dona|шт.")}</small></button>`;
            })
            .join("")}</div></div></div>`,
      )
      .join("") || t("Topilmadi|Не найдено");
  let invalid = false;
  $("#basket").innerHTML =
    basket
      .map((l) => {
        const p = products[l.id],
          bad = p.stock[l.size] < l.qty;
        invalid ||= bad;
        return `<div class="saleLine">${pic(p)}<div><strong>${esc(t(p.n))} · ${l.size}</strong><div>${btn("−", `pick(${p.id},'${l.size}',-1)`)}${l.qty}${btn("+", `pick(${p.id},'${l.size}',1)`)} ${money(p.price * l.qty)}</div></div>${bad ? "<b>" + t("Yetarli qoldiq yo‘q|Недостаточно товара") + "</b>" : ""}</div>`;
      })
      .join("") || "<p>" + t(empty) + "</p>";
  totals();
  $("#notice").innerHTML =
    esc(notice) +
    (lastSale && orders.some((x) => x.id === lastSale && x.status === 3)
      ? receiptButton({ id: lastSale })
      : "");
}
async function sell() {
  if (busy || !basket.length || $("#sell").disabled) return;
  const { total, card, received, change } = calc();
  if (
    !confirm(
      t("To‘lov olindimi?|Оплата получена?") +
        " " +
        money(total) +
        " · " +
        payLabel(method),
    )
  )
    return;
  busy = true;
  renderRegister();
  try {
    const result = await api("pos", {
      receipt,
      payment: method,
      lines: basket,
      total,
      discount,
      card,
      received,
      cashier,
    });
    lastSale = result.id;
    clearState();
    notice =
      t("Sotildi|Продано") +
      " · #" +
      lastSale +
      (change ? " · " + t("Qaytim |Сдача ") + money(change) : "");
  } finally {
    busy = false;
    await reload();
  }
  if (autoPrint) showReceipt(lastSale, true);
  else $("#scan")?.focus({ preventScroll: true });
}
const day = (d) =>
  new Date(d).toLocaleDateString("sv-SE", { timeZone: "Asia/Tashkent" });
function reportPage() {
  const store = t("Do‘kon|Магазин"),
    web = t("Sayt|Сайт"),
    held = t("Band|Резерв"),
    free = t("Erkin|Свободно");
  const active = orders.filter((o) => o.status < 3);
  const allSales = orders.filter(
    (o) =>
      o.status === 3 &&
      (period === "all" || day(o.soldAt || o.date) === day(Date.now())),
  );
  const offline = allSales.filter((o) => o.channel === "store"),
    online = allSales.filter((o) => o.channel !== "store");
  const itemStats = new Map();
  for (const [field, group] of [
    ["held", active],
    ["store", offline],
    ["web", online],
  ])
    for (const o of group)
      for (const l of o.lines) {
        const key = l.id + ":" + l.size,
          x = itemStats.get(key) || { held: 0, store: 0, web: 0 };
        x[field] += l.qty;
        itemStats.set(key, x);
      }
  const stock = sum(products.flatMap((p) => Object.values(p.stock)));
  $("#list").innerHTML =
    `<div class="galleryTools"><h3>${t("Sotuvlar|Продажи")}</h3>${["all", "today"].map((v, i) => btn(t(i ? "Bugun|Сегодня" : "Barcha vaqt|Всё время"), "period='" + v + "';reportPage()", period === v ? "selected" : "")).join("")}</div>
 <div class="salesSummary">${[
   [store, offline],
   [web, online],
   [t(total), allSales],
 ]
   .map(
     ([title, group]) =>
       `<div>${title}<h3>${money(sum(group.map((o) => o.total)))}</h3>${units(group)} ${t("dona|шт.")} · ${group.length} ${t("savdo|продаж")}</div>`,
   )
   .join("")}</div>
 <h3>${t("Hozirgi qoldiq|Текущие остатки")}</h3>
 <p>${free} <b>${stock}</b> · ${held} <b>${units(active)}</b> · ${t("Omborda jami|Всего на складе")} <b>${stock + units(active)}</b></p>
 <div class="scrollTable"><table><thead><tr>${[t("Mahsulot|Товар"), free, held, store + " ↓", web + " ↓", t("Sotildi|Продано")].map((k) => "<th>" + k + "</th>").join("")}</tr></thead><tbody>
 ${products
   .map((p) =>
     Object.entries(p.stock)
       .map(([k, v]) => {
         const x = itemStats.get(p.id + ":" + k) || {
           held: 0,
           store: 0,
           web: 0,
         };
         return `<tr><td>${esc(t(p.n))} · <strong>${k}</strong></td><td class="${v <= 2 ? "low" : ""}">${v}</td><td>${x.held}</td><td>${x.store}</td><td>${x.web}</td><td>${x.web + x.store}</td></tr>`;
       })
       .join(""),
   )
   .join("")}</tbody></table></div>
 <h3>${t("Kassa tarixi|История кассы")}</h3>
 ${
   orders
     .filter(
       (o) =>
         o.channel === "store" &&
         (period === "all" || day(o.date) === day(Date.now())),
     )
     .map(
       (o) =>
         `<div class="row"><div>#${o.id} · ${new Date(o.date).toLocaleString("ru", { timeZone: "Asia/Tashkent" })}<br>${o.lines.map((l) => esc(t(l.n)) + " · " + l.size + " × " + l.qty).join("<br>")}</div>${money(o.total)} · ${payLabel(o.payment)} ${o.status === 3 ? receiptButton(o) : ""}${o.status === 4 ? t(statuses[4]) : btn(t("Bekor qilish|Отменить"), "voidSale('" + o.id + "')")}</div>`,
     )
     .join("") || t(empty)
 }`;
}
async function voidSale(id) {
  if (
    !confirm(
      "#" +
        id +
        " " +
        t(
          "Savdo bekor qilinsinmi? Barcha kiyimlar omborga qaytadi. Pul alohida qaytariladi.|Отменить продажу? Все вещи вернутся на склад. Деньги возвращаются отдельно.",
        ),
    )
  )
    return;
  await api("void-sale", { id });
  reload();
}
function receiptButton(o) {
  return btn(t("Chek|Чек"), "showReceipt('" + o.id + "')", "slipBtn");
}
const timeStamp = (d) =>
  new Date(d).toLocaleString("ru-RU", {
    timeZone: "Asia/Tashkent",
    dateStyle: "short",
    timeStyle: "short",
  });
function salesHistory() {
  modal(
    "<h3>" +
      t("Cheklar|Чеки") +
      '</h3><input id="findSale" type="search" placeholder="' +
      t("Chek raqami, kassir yoki mahsulot|Номер, кассир или товар") +
      '" oninput="filterSales(this.value)"><div id="sales"></div>',
  );
  filterSales("");
}
function filterSales(term) {
  $("#sales").innerHTML =
    orders
      .filter(
        (o) =>
          o.status === 3 &&
          [o.id, o.cashier, ...o.lines.map((l) => l.n)]
            .join(" ")
            .toLowerCase()
            .includes(term.toLowerCase().replace("#", "")),
      )
      .map((o) =>
        btn(
          "<div><strong>#" +
            o.id +
            " · " +
            money(o.total) +
            "</strong><br>" +
            timeStamp(o.soldAt || o.date) +
            " · " +
            t(o.channel === "store" ? "Kassa|Касса" : "Sayt|Сайт") +
            "</div>",
          "showReceipt('" + o.id + "')",
          "historyLine",
        ),
      )
      .join("") || t(empty);
}
function dailySales() {
  const sales = orders.filter(
    (o) =>
      o.channel === "store" &&
      o.status === 3 &&
      day(o.date) === day(Date.now()),
  );
  const cash = sum(
      sales.map((o) => o.cash ?? (o.payment === "cash" ? o.total : 0)),
    ),
    net = sum(sales.map((o) => o.total));
  modal(
    "<h3>" +
      t("Bugungi kassa|Касса за сегодня") +
      "</h3>" +
      day(Date.now()) +
      " · Namangan<hr>" +
      pair(t("Cheklar|Чеки"), sales.length) +
      pair(t("Sotildi|Продано"), units(sales) + " " + t(qtyLabel)) +
      pair(
        t("Chegirmalar|Скидки"),
        money(sum(sales.map((o) => o.discount || 0))),
      ) +
      pair(payLabel("cash"), money(cash)) +
      pair(payLabel("card"), money(net - cash)) +
      "<hr>" +
      pair(t(total), money(net)) +
      btn(t("Cheklar|Чеки"), "salesHistory()", "primary"),
  );
}
function showReceipt(id, print = false) {
  const o = orders.find((x) => x.id === String(id) && x.status === 3);
  if (!o) return;
  const width = localStorage.paper === "58" ? 58 : 80;
  modal(`<h3>${t("Savdo cheki|Товарный чек")} #${id}</h3>
 <div class="receiptTools"><select id="paper" aria-label="mm" onchange="localStorage.paper=this.value;drawSlip('${id}')"><option value="80">80 mm</option><option value="58">58 mm</option></select>
 <select id="part" aria-label="Items" onchange="drawSlip('${id}')"><option value="-1">${t("Barcha mahsulotlar|Все товары")}</option>${o.lines.map((l, i) => '<option value="' + i + '">' + esc(t(l.n)) + " · " + l.size + "</option>").join("")}</select></div>
 <button id="printSale" class="primary" onclick="printSale()">${t("Chop etish|Печать")} · Ctrl+P</button><div id="slip"></div>`);
  $("#paper").value = width;
  drawSlip(id);
  if (print) printSale();
}
function drawSlip(id) {
  const o = orders.find((x) => x.id === String(id)),
    index = +$("#part").value,
    full = index < 0;
  const slip = $("#slip"),
    lines = full ? o.lines : [o.lines[index]];
  slip.dataset.paper = $("#paper").value;
  const gross = sum(lines.map((l) => l.qty * l.price));
  const prior = sum(o.lines.slice(0, index).map((l) => l.qty * l.price));
  const allocation = (n) =>
    Math.round((o.discount || 0) * (n / (o.subtotal || o.total)));
  const off = full
    ? o.discount || 0
    : allocation(prior + gross) - allocation(prior);
  const fmt = (x) => x.toLocaleString("ru-RU");
  slip.innerHTML = `<div class="stamp"><img src="/images/lion.webp" alt=""><div>ALIGATOR</div>Namangan · Do‘stlik<br>+998 95 050 05 55</div>
 <hr>${pair((full ? t("Chek|Чек") : t("Chekdan parcha|Часть чека")) + " #" + o.id, timeStamp(o.soldAt || o.date))}
 ${o.cashier ? pair(t("Kassir|Кассир"), esc(o.cashier)) : ""}
 <hr>${lines.map((l) => '<div class="slipItem"><b>' + esc(t(l.n)) + " · " + l.size + "</b>" + pair(l.qty + " × " + fmt(l.price), fmt(l.price * l.qty)) + "</div>").join("")}
 <hr>${off ? pair(t("Chegirma|Скидка"), "−" + fmt(off)) : ""}
 <div class="due">${pair(t("JAMI|ИТОГО"), money(gross - off))}</div>
 ${full ? (o.payment === "mixed" ? pair(payLabel("cash"), fmt(o.cash)) + pair(payLabel("card"), fmt(o.card)) : pair(t("To‘lov|Оплата"), payLabel(o.payment))) + (o.cash ? pair(t("Olindi|Получено"), fmt(o.received)) + pair(t("Qaytim|Сдача"), fmt(o.change)) : "") : ""}
 <hr><div class="stamp">${t("Xaridingiz uchun rahmat!|Спасибо за покупку!")}<br>${$(".demoNote") ? "DEMO · " : ""}${t("Fiskal chek emas|Нефискальный чек")}</div>`;
}
async function printSale() {
  const slip = $("#slip");
  if (!slip) return;
  await slip
    .querySelector("img")
    .decode()
    .catch(() => {});
  if (panel.open && slip.isConnected) window.print();
}
document.addEventListener("keydown", (e) => {
  if (!admin || !orders) return;
  if (
    panel.open &&
    $("#slip") &&
    (e.ctrlKey || e.metaKey) &&
    e.key.toLowerCase() === "p"
  ) {
    e.preventDefault();
    printSale();
  }
  if (!panel.open && tab === 4 && e.key === "F2") {
    e.preventDefault();
    $("#scan").focus();
  }
});
