const units = (a) => sum(a.flatMap((o) => o.lines.map((l) => l.qty)));
let receipt = admin ? crypto.randomUUID() : null,
  basket = [],
  method = "cash",
  busy = false,
  period = "all",
  notice = "";
function registerPage() {
  $("#list").innerHTML =
    `<div class="pos"><div><h3>${t("Do‘kon savdosi|Продажа в магазине")}</h3>
 <input type="search" id="scan" autocomplete="off" placeholder="${t("Nomi yoki shtrix-kod|Название или штрихкод")}" oninput="renderRegister()" onkeydown="scanCode(event)">
 <p>${t("O‘lchamni bosing yoki kodni skanerlang. Sayt buyurtmasini «Buyurtmalar»dan topshiring.|Нажмите размер или сканируйте код. Заказы сайта выдавайте во вкладке «Заказы».")}</p><div id="items"></div></div>
 <div class="ticket"><h3>${t("Joriy savdo|Текущая продажа")}</h3><div id="basket"></div>
 <select id="tender" onchange="method=this.value"><option value="cash">${t("Naqd|Наличные")}</option><option value="card">${t("Terminal|Терминал")}</option></select>
 <button class="primary" id="sell" onclick="sell()"></button><output id="notice"></output></div></div>`;
  $("#tender").value = method;
  renderRegister();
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
  const term = $("#scan").value.trim().toLowerCase();
  $("#items").innerHTML =
    products
      .filter(
        (p) =>
          p.n.toLowerCase().includes(term) ||
          barcodes[term.toUpperCase()]?.id === p.id,
      )
      .map(
        (p) =>
          `<div class="sku">${pic(p)}<div><strong>${esc(t(p.n))}</strong> · ${money(p.price)}<div>${Object.entries(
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
        return `<div class="saleLine"><strong>${esc(t(p.n))} · ${l.size}</strong><div>${btn("−", `pick(${p.id},'${l.size}',-1)`)}${l.qty}${btn("+", `pick(${p.id},'${l.size}',1)`)} ${money(p.price * l.qty)}</div>${bad ? "<b>" + t("Yetarli qoldiq yo‘q|Недостаточно товара") + "</b>" : ""}</div>`;
      })
      .join("") || "<p>" + t(empty) + "</p>";
  $("#sell").disabled = busy || invalid || !basket.length;
  $("#sell").textContent = t("Sotish|Продать") + " · " + money(posTotal());
  $("#notice").textContent = notice;
}
async function sell() {
  if (
    busy ||
    !basket.length ||
    !confirm(t("To‘lov olindimi?|Оплата получена?") + " " + money(posTotal()))
  )
    return;
  busy = true;
  renderRegister();
  try {
    const result = await api("pos", {
      receipt,
      payment: method,
      lines: basket,
      total: posTotal(),
    });
    basket = [];
    receipt = crypto.randomUUID();
    notice = t("Sotildi|Продано") + " · #" + result.id;
  } finally {
    busy = false;
    await reload();
  }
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
         `<div class="row"><div>#${o.id} · ${new Date(o.date).toLocaleString("ru", { timeZone: "Asia/Tashkent" })}<br>${o.lines.map((l) => esc(t(l.n)) + " · " + l.size + " × " + l.qty).join("<br>")}</div>${money(o.total)} · ${t(o.payment === "card" ? "Terminal|Терминал" : "Naqd|Наличные")}${o.status === 4 ? t(statuses[4]) : btn(t("Bekor qilish|Отменить"), "voidSale('" + o.id + "')")}</div>`,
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
