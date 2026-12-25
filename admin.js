let tab = 0,
  query = "",
  filter = -1;
const statuses = [
    "Yangi|Новый",
    "Tasdiqlangan|Подтверждён",
    "Tayyor|Готов",
    "Topshirildi|Выдан",
    "Bekor qilingan|Отменён",
  ],
  tabs = [
    "Buyurtmalar|Заказы",
    "Ombor|Склад",
    "Kam qoldi|Заканчивается",
    "Yangi kolleksiya|Новая коллекция",
    "Kassa|Касса",
    "Hisobot|Отчёт",
  ];
async function reload() {
  await refresh();
  dashboard();
}
async function login(e) {
  e.preventDefault();
  await api("login", { key: e.target.pass.value });
  reload();
}
function dashboard() {
  main.className = orders && tab === 4 ? "admin register" : "admin";
  main.innerHTML =
    "<header>" +
    brand +
    lang() +
    (orders
      ? btn(
          t("Chiqish|Выйти"),
          "api(\'logout\',{}).then(()=>location.reload())",
        )
      : "") +
    "</header>";
  if (!orders) {
    main.innerHTML +=
      '<form class="login" onsubmit="login(event)"><h2>' +
      t("Sotuvchi|Продавец") +
      '</h2><input type="password" name="pass" placeholder="' +
      t("Parol|Пароль") +
      '" required><button class="primary">' +
      t("Kirish|Войти") +
      "</button></form>";
    return;
  }
  let sold = orders.filter((o) => o.status === 3);
  main.innerHTML += `<section><div class="bar"><h2>${t("Kassa va ombor · Demo|Управление · Демо")}</h2>${btn(t("Yangilash|Обновить") + " ↻", "reload()")}</div><div class="metrics">${[
    ["Yangi buyurtmalar|Новые заказы", orders.filter((o) => !o.status).length],
    ["Sotilgan · dona|Продано · шт.", units(sold)],
    ["Tushum|Выручка", money(sum(sold.map((o) => o.total)))],
    [
      "Sotuvda · dona|Доступно · шт.",
      sum(products.flatMap((p) => Object.values(p.stock))),
    ],
  ]
    .map(([l, n]) => "<div>" + t(l) + "<h3>" + n + "</h3></div>")
    .join(
      "",
    )}</div><nav>${tabs.map((s, i) => btn(t(s), "tab=" + i + ";query='';dashboard()", tab === i ? "selected" : "")).join("")}</nav><div class="bar tools"><input type="search" value="${esc(query)}" placeholder="${t("Qidirish|Поиск")}" oninput="query=this.value;list()">${tab ? btn(t("+ Mahsulot|+ Товар"), "edit(products.length)", "primary") : '<select onchange="filter=+this.value;list()">' + [all, ...statuses].map((s, i) => '<option value="' + (i - 1) + '" ' + (filter === i - 1 ? "selected" : "") + ">" + t(s) + "</option>").join("") + "</select>"}</div><div id="list"></div></section>`;
  if (tab === 4 || tab === 5) {
    $(".tools").remove();
    if (tab === 4) registerPage();
    else reportPage();
    return;
  }
  if (tab === 3) {
    $(".tools").remove();
    draft = structuredClone(gallery);
    drawGallery();
    return;
  }
  list();
}
function list() {
  let a = tab
    ? products.filter(
        (p) => tab === 1 || Object.values(p.stock).some((v) => v <= 2),
      )
    : orders.filter(
        (o) => o.channel !== "store" && (filter === -1 || o.status === filter),
      );
  $("#list").innerHTML =
    a
      .filter((x) =>
        JSON.stringify(x).toLowerCase().includes(query.toLowerCase()),
      )
      .map((x) =>
        tab
          ? `<div class="row">${pic(x)}<strong>${esc(t(x.n))}</strong><div>${Object.entries(
              x.stock,
            )
              .map(
                ([k, v]) =>
                  '<span class="' +
                  (v <= 2 ? "low" : "") +
                  '">' +
                  k +
                  " × " +
                  v +
                  "</span>",
              )
              .join(
                " ",
              )}</div>${money(x.price)}${btn(t("Tahrirlash|Изменить"), "edit(" + x.id + ")", "selected")}</div>`
          : `<div class="row"><div><strong>#${x.id} · ${esc(x.name)}</strong><br><a href="tel:${x.phone}">${x.phone}</a><br>${new Date(x.date).toLocaleString("ru")}<br><strong>${x.delivery ? t("Yetkazish|Доставка") : t("Olib ketish|Самовывоз")}</strong>${x.delivery ? "<br>" + esc(x.address) : ""}</div><div>${x.lines.map((l) => esc(t(l.n)) + " · " + l.size + " × " + l.qty).join("<br>")}</div><div>${money(x.total)}<br>${x.online ? (x.payment === "click" ? "Click" : "Payme") + (x.paid ? " ✓" : " …") : t("Olishda to‘lash|При получении")}</div><b>${t(statuses[x.status])}</b>${x.status === 3 ? receiptButton(x) : ""}${x.status < 3 ? (!x.online || x.paid ? btn(t(statuses[x.status + 1]) + " →", "statusTo(" + x.id + "," + (x.status + 1) + ")", "selected") : "") + (!x.tx ? btn(t("Bekor qilish|Отменить"), "statusTo(" + x.id + ",4)") : "") : ""}</div>`,
      )
      .join("") || "<center>" + t(empty) + "</center>";
}
async function statusTo(id, status) {
  if (status >= 3 && !confirm(t(statuses[status]) + "?")) return;
  await api("status", { id: String(id), status });
  reload();
}
function edit(id) {
  let p = products[id] || {
    n: "|",
    price: "",
    cat: 0,
    stock: { M: 0, L: 0, XL: 0 },
  };
  modal(
    `<h3>${t("Mahsulot|Товар")}</h3><form onsubmit="saveProduct(event,${id})">UZ<input name="uz" required value="${esc(p.n.split("|")[0])}">RU<input name="ru" required value="${esc(p.n.split("|")[1])}"><select name="cat">${cats.map((c, i) => '<option value="' + i + '" ' + (p.cat === i ? "selected" : "") + ">" + t(c) + "</option>").join("")}</select>${t("Narx|Цена")}<input type="number" min="1" required name="price" value="${p.price}"><fieldset><legend>${t("O‘lcham va erkin qoldiq|Размеры и свободный остаток")}</legend><div id="quantities">${Object.entries(
      p.stock,
    )
      .map(([k, v]) => stockLine(k, v, !!p.img, id))
      .join(
        "",
      )}</div>${btn(t("+ O‘lcham qo‘shish|+ Добавить размер"), "appendSize()")}</fieldset>PNG / WebP · 2 MB<input name="photo" type="file" accept="image/png,image/webp" ${p.img ? "" : "required"}><button class="primary">${t("Saqlash|Сохранить")}</button></form>`,
  );
}
async function saveProduct(e, id) {
  e.preventDefault();
  let f = e.target,
    img = f.photo.files[0],
    file;
  const entries = [...f.querySelectorAll(".quantity")].map((r) => [
    r.children[0].value.toUpperCase(),
    +r.children[1].value,
  ]);
  if (
    new Set(entries.map((a) => a[0])).size !== entries.length ||
    !entries.length
  )
    return alert(
      t("Har bir o‘lchamni bir marta kiriting|Укажите каждый размер один раз"),
    );
  if (img) {
    if (img.size > 2097152) return alert("Max 2 MB");
    file = await new Promise((resolve) => {
      let reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.readAsDataURL(img);
    });
  }
  await api("product", {
    id,
    n: f.uz.value + "|" + f.ru.value,
    cat: +f.cat.value,
    price: +f.price.value,
    stock: Object.fromEntries(entries),
    codes: Object.fromEntries(
      [...f.querySelectorAll(".quantity")]
        .map((r) => [
          r.firstElementChild.value.toUpperCase(),
          r.querySelector(".barcode").value.toUpperCase(),
        ])
        .filter((a) => a[1]),
    ),
    old: JSON.stringify(products[id]?.stock),
    file,
  });
  panel.close();
  reload();
}

function stockLine(k, v, locked, id) {
  const code =
    Object.keys(barcodes || {}).find(
      (c) => barcodes[c].id === id && barcodes[c].size === k,
    ) || "";
  return `<div class="quantity"><input aria-label="${t("O‘lcham|Размер")}" required maxlength="8" pattern="[a-zA-Z0-9\\x2D]{1,8}" placeholder="XL" value="${k}" ${locked ? "readonly" : ""}><input aria-label="${t("Qoldiq|Остаток")}" type="number" required min="0" max="99999" value="${v}"><span>${t("dona|шт.")}</span>${locked ? "" : btn("×", "this.parentElement.remove()", "", "Remove")}<input class="barcode" placeholder="${t("Shtrix-kod (ixtiyoriy)|Штрихкод (необязательно)")}" pattern="[A-Za-z0-9\\x2D]{3,40}" value="${code}"></div>`;
}
function appendSize() {
  $("#quantities").insertAdjacentHTML("beforeend", stockLine("", 0, false));
  $("#quantities").lastElementChild.firstChild.focus();
}

let draft = [];
function drawGallery(saved = false) {
  const options = products.filter((p) => !draft.some((x) => x.id === p.id));
  $("#list").innerHTML = `<div class="galleryTools"><h3>${t(tabs[3])}</h3>
 ${options.length ? '<select id="choose">' + options.map((p) => '<option value="' + p.id + '">' + esc(t(p.n)) + "</option>").join("") + "</select>" + btn(t("+ Qo‘shish|+ Добавить"), "insertTile()") : ""}
 ${draft.length ? btn(t("Saqlash|Сохранить"), "saveGallery()", "primary") : ""}
 <output>${saved ? t("Saqlandi ✓|Сохранено ✓") : ""}</output></div>
 <p>${t("Kiyimni tanlang, rangli katakni bosib fonini o‘zgartiring. Tartibni strelkalar bilan belgilang.|Выберите товар. Нажмите на цвет, чтобы сменить фон. Стрелки меняют порядок.")}</p>
 <div class="editor">${draft
   .map(
     (
       { id, color },
       i,
     ) => `<div><div class="sample" style="${tileStyle(color)}">${pic(products[id])}<b>${i + 1} · ${esc(t(products[id].n))}</b></div>
 <div class="tileTools"><label>${t("Fon|Фон")}<input type="color" value="${color}" oninput="recolor(this,${i})"></label>
 ${i ? btn("←", "moveTile(" + i + ",-1)", "", "Previous") : ""}${i < draft.length - 1 ? btn("→", "moveTile(" + i + ",1)", "", "Next") : ""}
 ${btn("×", "draft.splice(" + i + ",1);drawGallery()", "", "Remove")}</div></div>`,
   )
   .join("")}</div>`;
}
function insertTile() {
  draft.push({ id: +$("#choose").value, color: "#ddd6c9" });
  drawGallery();
  $(".editor>div:last-child").scrollIntoView({ block: "center" });
}
function recolor(el, i) {
  draft[i].color = el.value;
  el.closest(".tileTools").previousElementSibling.style.cssText = tileStyle(
    el.value,
  );
  $("output").textContent = "";
}
function moveTile(i, d) {
  [draft[i], draft[i + d]] = [draft[i + d], draft[i]];
  drawGallery();
}
async function saveGallery() {
  await api("gallery", { items: draft });
  gallery = structuredClone(draft);
  drawGallery(true);
}
