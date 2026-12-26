const $ = (s) => document.querySelector(s),
  main = $("main"),
  admin = location.pathname.replace(/\/$/,"") === "/admin";
let revision, barcodes, detailId;
let ru = +(localStorage.lang || 0),
  products,
  gallery,
  clickReady,
  orders,
  pay,
  slide = 0,
  cat = -1,
  look = [0, 3, 6],
  bag = JSON.parse(localStorage.bag || "[]"),
  likes = JSON.parse(localStorage.likes || "[]"),
  sizes = {},
  tone = 0;
const t = (s) => s.split("|")[ru] || s.split("|")[0],
  money = (x) => x.toLocaleString("ru-RU") + t(" so‘m| сум"),
  sum = (a) => a.reduce((s, x) => s + x, 0),
  esc = (s) =>
    String(s)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll('"', "&quot;");
const icons = {
  search: "M18 18l5 5 M20 11a9 9 0 1 1-18 0 9 9 0 1 1 18 0",
  heart: "M12 21 3 12C-3 4 7-1 12 6 17-1 27 4 21 12Z",
  bag: "M4 7h16l1 15H3Z M8 9V6a4 4 0 1 1 8 0v3",
  right: "M2 12h20m-7-7 7 7-7 7",
  left: "M22 12H2m7-7-7 7 7 7",
  menu: "M2 8h20M2 16h20",
  down: "M5 9l7 7 7-7",
};
const icon = (i, on = false) =>
  '<svg width="22" height="22" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.5" fill="' +
  (on ? "currentColor" : "none") +
  '"><path d="' +
  icons[i] +
  '"/></svg>';
const btn = (v, action, c = "", label = "") =>
  `<button type="button" class="${c}" onclick="${action}" ${label ? 'aria-label="' + label + '"' : ""}>${v}</button>`;
const pic = (p) => `<img src="${p.img.startsWith('data:')?p.img:'/images/'+p.img}" alt="${esc(t(p.n))}">`,
  cats = ["Ustki kiyim|Верх", "Shimlar|Брюки", "Oyoq kiyim|Обувь"],
  all = "Barchasi|Все",
  cartTitle = "Savat|Корзина",
  buy = "Savatga qo‘shish|В корзину",
  total = "Jami|Итого",
  empty = "Hozircha bo‘sh|Пока пусто";

async function api(path,b){
 const url='/api/'+path, json=x=>x
 function check(ok){if(!ok)throw Error('Invalid')}
 const read=()=>JSON.parse(localStorage.showcase||'null')
 const save=s=>{s.revision=Date.now();localStorage.showcase=JSON.stringify(s)}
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

 const s=read()
 if(path==='revision')return s.revision
 if(path==='data')return {...s,barcodes:s.barcodes||{},pay:false,clickReady:false}
 if(path==='logout'){location.href='/';return true}
 function stock(s, o, d) {
  for (let l of o.lines) {
    let p = s.products[l.id];
    check((p.stock[l.size] += d * l.qty) >= 0);
  }
}

 try{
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
        
 return {id:o.id}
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
          img=file;
        }
        check(img);
        s.products[id] = { id, n, price, cat, stock: q, img };
      } else check(false);
      save(s);
      
 return true
 }catch(e){alert(t('Qoldiq, narx yoki brauzer xotirasini tekshiring.|Проверьте остаток, цену или память браузера.'));throw e}
}
async function refresh() {
  ({ products, orders, pay, gallery, clickReady, revision, barcodes } =
    await api("data"));
}
const brand = '<a href="/" class="brand">ALIGATOR</a>',
  lang = () =>
    btn(
      t("UZ|RU") + icon("down"),
      "localStorage.lang=1-ru;location.reload()",
      "lang",
    ),
  links = () =>
    ["Do‘kon|Магазин", "Obraz yaratish|Создать образ", "Aloqa|Контакты"]
      .map(
        (s, i) =>
          `<a href="${["/shop", "/#studio", "#contact"][i]}" onclick="panel.close()">${t(s)}</a>`,
      )
      .join("");
function modal(html) {
  detailId = undefined;
  panel.innerHTML = btn("×", "panel.close()", "close", "Close") + html;
  if (!panel.open) panel.showModal();
  panel.scrollTop = 0;
}
panel.onclick = (e) => {
  if (e.target === panel && e.clientX < panel.getBoundingClientRect().left)
    panel.close();
};
function header() {
  $("header").innerHTML =
    btn(icon("menu"), "modal(links())", "mobile", "Menu") +
    brand +
    "<nav>" +
    links() +
    "</nav><aside>" +
    lang() +
    btn(icon("search"), "search()", "", t("Qidirish|Поиск")) +
    btn(
      icon("heart", likes.length),
      "favorites()",
      "",
      t("Sevimlilar|Избранное"),
    ) +
    btn(
      icon("bag") + "<sup>" + sum(bag.map((l) => l.qty)) + "</sup>",
      "cart()",
      "",
      t(cartTitle),
    ) +
    "</aside>";
}
const shop = location.pathname.startsWith("/shop");
function store() {
  main.className = shop ? "shop" : "landing";
  const home = `<div id="campaign"><section id="hero"><header></header><div id="banner"></div></section></div>
 <div class="quickShop" hidden><a href="/shop">${icon("bag")}${t("Do‘konga o‘tish|В магазин")}</a><a href="#" aria-label="${t("Yuqoriga qaytish|Наверх")}">${icon("down")}</a></div>
 <section id="collection"><div class="bar"><h2>${t("Yangi kolleksiya|Новая коллекция")}</h2><a href="/shop">${t("Do‘konga o‘tish|В магазин")} ${icon("right")}</a></div><div class="grid"></div></section>
 <section id="studio"></section>`;
  const market = `<header></header><section id="catalog"><div class="bar"><h2>${t("Do‘kon|Магазин")}</h2><nav></nav></div>
 <div class="filters"><input id="term" type="search" oninput="catalog(cat)" placeholder="${t("Mahsulot qidirish|Найти товар")}"><select id="fit" onchange="catalog(cat)"><option value="">${t("Barcha o‘lchamlar|Все размеры")}</option>${[...new Set(products.flatMap((p) => Object.keys(p.stock)))].map((k) => "<option>" + k + "</option>").join("")}</select><select id="sortBy" onchange="catalog(cat)"><option value="0">${t("Yangi mahsulotlar|Сначала новые")}</option><option value="1">${t("Avval arzon|Сначала дешевле")}</option><option value="-1">${t("Avval qimmat|Сначала дороже")}</option></select><span id="count"></span></div><div class="grid"></div></section>`;
  main.innerHTML =
    (shop ? market : home) +
    `<footer id="contact"><div class="footTop">${brand}<a href="#" aria-label="Top">↑</a></div>
    <div class="footGrid"><div><small>${t("DO‘KON|МАГАЗИН")}</small>${t("Namangan, Do‘stlik chorrahasi|Наманган, перекрёсток Дустлик")}<br>${t("Tasniym oshxonasi yonida|Рядом с кафе Tasniym")}</div>
    <div><small>${t("ISH VAQTI|ЧАСЫ РАБОТЫ")}</small>${t("Har kuni|Ежедневно")}<br>09:00 — 23:50</div>
    <div><small>${t("ALOQA|КОНТАКТЫ")}</small><a href="tel:+998950500555">+998 95 050 05 55</a><br><a href="tel:+998991447272">+998 99 144 72 72</a></div>
    <div><small>${t("IJTIMOIY TARMOQLAR|СОЦСЕТИ")}</small><a href="https://instagram.com/aligator_namangan">Instagram ↗</a><br><a href="https://t.me/aligator_namangan">Telegram ↗</a></div></div></footer>`;
  header();
  if (!shop) setupCampaign();
  catalog(-1);
  studio();
  if (!shop) {
    const observer = new IntersectionObserver(
      (items) =>
        items.forEach(({ target, isIntersecting }) => {
          if (isIntersecting) {
            target.classList.add("entered");
            observer.unobserve(target);
          }
        }),
      { threshold: 0.12 },
    );
    document
      .querySelectorAll("#collection article,#studio")
      .forEach((el) => observer.observe(el));
    document.documentElement.classList.add("motion");
  }
  if (location.hash)
    document.getElementById(location.hash.slice(1))?.scrollIntoView();
}
const colors = ["#593522", "#1f344b", "#e8d7ba"];
const looks = ["shokolad|шоколад", "to‘q ko‘k|индиго", "qaymoq|крем"];
function setupCampaign() {
  const track = $("#campaign"),
    hero = $("#hero"),
    dock = $(".quickShop");
  $("#banner").innerHTML =
    `${looks.map((name, i) => `<img class="display" src="/images/h${i}.webp" alt="${t(name)}" fetchpriority="${i ? "auto" : "high"}">`).join("")}
 <div class="copy"><small>ALIGATOR DEMO &nbsp; / &nbsp; ${t("YANGI KOLLEKSIYA|НОВАЯ КОЛЛЕКЦИЯ")}</small>
 <h1>${t("Boshdan<br>oyoq<br>|С головы<br>до пят<br>")}<span></span></h1>
 <a class="primary" href="/shop">${icon("bag")}${t("Do‘konga o‘tish|В магазин")}${icon("right")}</a></div>
 <div class="swatches">${swatches(0, "banner")}</div>
 <div class="pager">${btn(icon("left"), "banner(slide-1)", "", t("Oldingi|Назад"))}<b></b><i></i>03 ${btn(icon("right"), "banner(slide+1)", "", t("Keyingi|Далее"))}</div>
 <a class="skipLooks" href="#collection" aria-label="${t("Kolleksiyaga o‘tish|К коллекции")}">${icon("down")}</a>`;
  paintLook(0);
  function sync() {
    const box = track.getBoundingClientRect(),
      distance = box.height - hero.offsetHeight;
    if (distance > 1) {
      const progress = Math.max(0, Math.min(1, -box.top / distance));
      const index = Math.min(2, Math.floor(progress * 3));
      if (index !== slide) paintLook(index);
    }
    dock.hidden = $("#banner .primary").getBoundingClientRect().bottom > 0;
  }
  window.addEventListener("scroll", sync, { passive: true });
  window.addEventListener("resize", sync);
  window.addEventListener("pageshow", sync);
  sync();
}
function paintLook(i) {
  slide = i;
  $("#hero").className = "s" + i;
  document.querySelectorAll("#banner .display").forEach((img, n) => {
    img.classList.toggle("current", i === n);
    img.setAttribute("aria-hidden", i !== n);
  });
  const word = $("#banner h1 span");
  word.textContent = t(looks[i]);
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
    word.animate(
      [
        { opacity: 0, transform: "translateY(8px)" },
        { opacity: 1, transform: "none" },
      ],
      { duration: 360, easing: "ease-out" },
    );
  $("#banner .pager b").textContent = "0" + (i + 1);
  $("#banner .pager i").style.setProperty("--x", i * 100 + "%");
  document.querySelectorAll("#banner .swatches button").forEach((button, n) => {
    button.classList.toggle("active", i === n);
    button.setAttribute("aria-pressed", i === n);
    button.setAttribute("aria-label", t(looks[n]));
  });
}
function banner(i) {
  const index = (i + 3) % 3;
  const box = $("#campaign").getBoundingClientRect();
  const range = box.height - $("#hero").offsetHeight;
  if (range > 1 && index !== slide) {
    window.scrollTo({
      top: index === 0 ? 0 : scrollY + box.top + (range * (index + 0.45)) / 3,
      behavior: "instant",
    });
  }
  paintLook(index);
}
const swatches = (v, fn) =>
  colors
    .map((c, i) =>
      btn(
        '<i style="background:' + c + '"></i>',
        fn + "(" + i + ")",
        v === i ? "active" : "",
        "0" + (i + 1),
      ),
    )
    .join("");
const fav = (p) =>
  btn(
    icon("heart", likes.includes(p.id)),
    "like(" + p.id + ",this)",
    "fav",
    t("Saqlash|Сохранить"),
  );
function like(id, b) {
  likes = likes.includes(id) ? likes.filter((x) => x !== id) : [...likes, id];
  localStorage.likes = JSON.stringify(likes);
  b.innerHTML = icon("heart", likes.includes(id));
  header();
  catalog(cat);
  if (b.closest("#saved")) favorites();
}
function tileStyle(color) {
  const [r, g, b] = color
    .slice(1)
    .match(/../g)
    .map((n) => parseInt(n, 16));
  return (
    "background:" +
    color +
    ";color:" +
    (0.299 * r + 0.587 * g + 0.114 * b > 145 ? "#211913" : "#fff") +
    ";"
  );
}
function catalog(c) {
  cat = c;
  if (shop)
    $("#catalog nav").innerHTML = [all, ...cats]
      .map((x, i) =>
        btn(t(x), "catalog(" + (i - 1) + ")", i - 1 === cat ? "selected" : ""),
      )
      .join("");
  let data;
  if (shop) {
    const k = $("#fit").value,
      term = $("#term").value.trim().toLowerCase(),
      sort = +$("#sortBy").value;
    data = products
      .filter(
        (p) =>
          (cat < 0 || p.cat === cat) &&
          (!k || p.stock[k]) &&
          p.n.toLowerCase().includes(term),
      )
      .sort((a, b) => (sort ? (a.price - b.price) * sort : b.id - a.id));
    $("#count").textContent = data.length + t(" ta mahsulot| товаров");
  } else data = gallery.map(({ id }) => products[id]);
  $(".grid").innerHTML =
    data
      .map(
        (p, i) =>
          `<article style="${shop ? "" : tileStyle(gallery[i].color)}--delay:${(i % 3) * 0.08}s" class="c${p.id % 9} ${!shop && document.documentElement.classList.contains("motion") ? "entered" : ""}">${btn(
            pic(p) +
              "<span>" +
              esc(t(p.n)) +
              "<br>" +
              money(p.price) +
              (shop
                ? "<em>" +
                  (Object.keys(p.stock)
                    .filter((k) => p.stock[k])
                    .join(" · ") || t("Tugagan|Нет в наличии")) +
                  "</em>"
                : "") +
              "</span>",
            "detail(" + p.id + ")",
            "card",
          )}${fav(p)}</article>`,
      )
      .join("") || "<p>" + t("Mahsulot topilmadi|Ничего не найдено") + "</p>";
}
function rows(a) {
  return (
    a
      .map(
        (p) =>
          '<div class="row">' +
          btn(
            pic(p) + esc(t(p.n)) + " · " + money(p.price),
            "detail(" + p.id + ")",
            "line",
          ) +
          fav(p) +
          "</div>",
      )
      .join("") || t(empty)
  );
}
function favorites() {
  modal(
    "<h3>" +
      t("Sevimlilar|Избранное") +
      '</h3><div id="saved">' +
      rows(products.filter((p) => likes.includes(p.id))) +
      "</div>",
  );
}
function search() {
  modal(
    "<h3>" +
      t("Qidirish|Поиск") +
      '</h3><input type="search" oninput="results.innerHTML=rows(products.filter(p=>p.n.toLowerCase().includes(this.value.toLowerCase())))"><div id="results">' +
      rows(products) +
      "</div>",
  );
  $("dialog input[type=search]").focus();
}
function size(p) {
  return sizes[p.id] ?? Object.keys(p.stock).find((k) => p.stock[k]);
}
function select(p) {
  return (
    '<select aria-label="' +
    t("O‘lcham|Размер") +
    '" onchange="sizes[' +
    p.id +
    ']=this.value;syncBuy()">' +
    Object.entries(p.stock)
      .map(
        ([k, v]) =>
          `<option value="${k}" ${size(p) === k ? "selected" : ""} ${v ? "" : "disabled"}>${k}${v === 0 ? t(" · tugagan| · нет") : v === 1 ? t(" · oxirgi| · последний") : ""}</option>`,
      )
      .join("") +
    "</select>"
  );
}
function detail(id, live = false) {
  let p = products[id];
  if (!live && shop && $("#fit").value && p.stock[$("#fit").value])
    sizes[id] = $("#fit").value;
  if (!live && !p.stock[sizes[id]])
    sizes[id] = Object.keys(p.stock).find((k) => p.stock[k]);
  modal(
    '<div class="preview c' +
      (id % 9) +
      '">' +
      pic(p) +
      "</div><h3>" +
      esc(t(p.n)) +
      "</h3>" +
      money(p.price) +
      "<p>" +
      t("O‘lcham|Размер") +
      " " +
      select(p) +
      "</p>" +
      btn(
        p.stock[size(p)] ? t(buy) : t("Tugagan|Нет в наличии"),
        "add([" + id + "])",
        "primary",
      ),
  );
  detailId = id;
  syncBuy();
}
const included = [true, true, true];
function studio() {
  if (shop) return;
  $("#studio").innerHTML =
    `<div class="model s${tone}">${look.map((_, i) => `<div>${btn(icon("left"), "swap(" + i + ",-1)", "", "Previous")}<figure id="slot${i}"></figure>${btn(icon("right"), "swap(" + i + ",1)", "", "Next")}</div>`).join("")}</div><div class="kit"><h2>${t("Obrazingizni yig‘ing|Соберите образ")}</h2><p>${t("Faqat kerakli kiyimlarni belgilang. Har birini alohida almashtirishingiz mumkin.|Отметьте нужные вещи. Каждую можно менять отдельно.")}</p><div class="swatches">${swatches(tone, "setTone")}</div>${look.map((_, i) => '<div class="row" id="piece' + i + '"></div>').join("")}<div id="subtotal"></div><a class="more" href="/shop">${t("Barcha mahsulotlar|Все товары")} →</a></div>`;
  look.forEach((id, i) => {
    if (products[id]?.cat !== i)
      look[i] = products.find((p) => p.cat === i)?.id;
    piece(i);
  });
}
function piece(i) {
  let p = products[look[i]];
  if (!p) {
    $("#piece" + i).hidden = true;
    return;
  }
  $("#slot" + i).innerHTML = included[i]
    ? pic(p)
    : btn("+ " + t(cats[i]), "togglePiece(" + i + ")");
  $("#piece" + i).innerHTML =
    `<label><input type="checkbox" ${included[i] ? "checked" : ""} onchange="togglePiece(${i})">${esc(t(p.n))}</label>${included[i] ? select(p) : ""}<span>${money(p.price)}</span>${btn(icon("bag"), "add([" + p.id + "])", "single", t("Alohida savatga qo‘shish|Добавить отдельно"))}`;
  updateTotal();
}
function syncStudio() {
  if (shop || admin) return;
  let ready = true;
  look.forEach((id, i) => {
    const p = products[id];
    if (!p) return;
    const available = !!p.stock[size(p)];
    const single = $("#piece" + i + " .single");
    if (single) single.disabled = !available;
    if (included[i] && !available) ready = false;
  });
  const action = $("#subtotal button");
  if (action) action.disabled = !ready;
}
function updateTotal() {
  let ids = look.filter((id, i) => included[i] && products[id]);
  $("#subtotal").innerHTML =
    "<h3>" +
    money(sum(ids.map((id) => products[id].price))) +
    "</h3>" +
    (ids.length
      ? btn(
          t(buy) + " (" + ids.length + ")",
          "add([" + ids.join(",") + "])",
          "primary",
        )
      : "");
  syncStudio();
}
function togglePiece(i) {
  included[i] = !included[i];
  piece(i);
}
function setTone(i) {
  tone = i;
  $(".model").className = "model s" + tone;
  $(".kit .swatches").innerHTML = swatches(tone, "setTone");
}
function swap(i, d) {
  let a = products.filter((p) => p.cat === i).map((p) => p.id);
  if (!a.length) return;
  look[i] = a[(a.indexOf(look[i]) + d + a.length) % a.length];
  included[i] = true;
  piece(i);
}
function add(ids) {
  let next = structuredClone(bag);
  for (let id of ids) {
    let p = products[id],
      k = size(p),
      l = next.find((x) => x.id === id && x.size === k);
    if (!k || !p.stock[k] || (l?.qty || 0) >= p.stock[k])
      return alert(t("Qoldiq yetarli emas|Недостаточно товара"));
    if (l) l.qty++;
    else next.push({ id, size: k, qty: 1 });
  }
  bag = next;
  cart();
}
function change(i, d) {
  let l = bag[i];
  if (d > 0 && l.qty >= products[l.id].stock[l.size]) return;
  l.qty += d;
  if (!l.qty) bag.splice(i, 1);
  cart();
}
const unavailable = (l) =>
  !products[l.id]?.stock[l.size] || products[l.id].stock[l.size] < l.qty;
const amount = () => sum(bag.map((l) => products[l.id].price * l.qty));
function cart() {
  localStorage.bag = JSON.stringify(bag);
  header();
  modal(
    "<h3>" +
      t(cartTitle) +
      "</h3>" +
      (bag.length
        ? bag
            .map((l, i) => {
              let p = products[l.id];
              return (
                '<div class="row">' +
                pic(p) +
                "<div>" +
                esc(t(p.n)) +
                " · " +
                l.size +
                "<br>" +
                money(p.price * l.qty) +
                (unavailable(l)
                  ? "<br><b>" +
                    t("Qoldiq yetarli emas|Недостаточно товара") +
                    "</b>"
                  : "") +
                "</div>" +
                btn("−", "change(" + i + ",-1)") +
                l.qty +
                btn("+", "change(" + i + ",1)") +
                "</div>"
              );
            })
            .join("") +
          "<h3>" +
          t(total) +
          " · " +
          money(amount()) +
          "</h3>" +
          btn(t("Buyurtma berish|Оформить заказ"), "checkout()", "primary")
        : t(empty)),
  );
  if (bag.length) {
    $("dialog .primary").disabled = bag.some(unavailable);
    document.querySelectorAll("dialog .row").forEach((row, i) => {
      const l = bag[i];
      row.lastElementChild.disabled = l.qty >= products[l.id].stock[l.size];
    });
  }
}
function checkout() {
  modal(
    `<h3>${t("Demo buyurtma|Демо-заказ")}</h3><p>${t("Sinov rejimi. Haqiqiy ma’lumot kiritmang.|Демо. Не вводите личные данные.")}</p><form onsubmit="place(event)"><label>${t("Ismingiz|Имя")}<input required name="customer" value="Demo" maxlength="80"></label><label>${t("Telefon|Телефон")}<input required name="phone" type="tel" value="+998000000000" pattern="[+]998[0-9]{9}"></label><fieldset class="shipping"><legend>${t("Buyurtmani olish|Способ получения")}</legend>
<label><input type="radio" name="fulfillment" value="pickup" checked onchange="shipping(false)">${t("Do‘kondan olib ketish|Самовывоз")}</label>
<label><input type="radio" name="fulfillment" value="delivery" onchange="shipping(true)">${t("Kuryer orqali yetkazish|Доставка курьером")}</label>
<div id="pickupInfo">${t("Namangan, Do‘stlik chorrahasi|Наманган, перекрёсток Дустлик")} · 09:00–23:50</div>
<div id="deliveryInfo" hidden><label>${t("Shahar, ko‘cha, uy va mo‘ljal|Город, улица, дом и ориентир")}<textarea name="address" minlength="5" maxlength="260" rows="3"></textarea></label>${t("Yetkazish haqi jami summaga kirmaydi. Sotuvchi narx va vaqtni telefon orqali kelishadi.|Доставка оплачивается отдельно. Продавец согласует стоимость и время по телефону.")}</div></fieldset>
<label>${t("To‘lov usuli|Способ оплаты")}<select name="payment"><option value="cash">${t("Olishda to‘lash|Оплата при получении")}</option>${pay ? '<option value="payme">Payme</option>' : ""}${clickReady ? '<option value="click">Click</option>' : ""}</select></label><button class="primary">${t("Tasdiqlash|Подтвердить")} · ${money(amount())}</button></form>`,
  );
}
function shipping(delivery) {
  $("#deliveryInfo").hidden = !delivery;
  $("#pickupInfo").hidden = delivery;
  $("textarea[name=address]").required = delivery;
}
async function place(e) {
  e.preventDefault();
  let f = e.target;
  e.submitter.disabled = true;
  try {
    let r = await api("order", {
      lines: bag,
      total: amount(),
      name: f.customer.value,
      phone: f.phone.value,
      payment: f.payment.value,
      delivery: f.elements.fulfillment.value === "delivery",
      address: f.address.value,
      ru,
    });
    bag = [];
    cart();
    modal(
      "<h3>" +
        t("Demo buyurtma|Демо-заказ") +
        " #" +
        r.id +
        "</h3>" +
        (r.url
          ? '<a class="primary" href="' +
            r.url +
            '">' +
            (f.payment.value === "click" ? "Click" : "Payme") +
            " ↗</a>"
          : t("Sinov buyurtmasi faqat shu brauzerda saqlandi.|Тестовый заказ сохранён только в этом браузере.")),
    );
    await refresh();
    sizes = {};
    catalog(cat);
    studio();
  } finally {
    e.submitter.disabled = false;
  }
}
document.documentElement.lang = ru ? "ru" : "uz";
window.addEventListener("DOMContentLoaded", () =>
  refresh().then(() => (admin ? dashboard() : store())),
);

function syncBuy() {
  syncStudio();
  if (detailId === undefined || !panel.open) return;
  const p = products[detailId],
    b = $("dialog .primary");
  b.disabled = !p.stock[size(p)];
  b.textContent = b.disabled ? t("Tugagan|Нет в наличии") : t(buy);
}
let polling = false;
async function syncInventory() {
  if (
    polling ||
    document.hidden ||
    !products ||
    (admin && (!orders || tab === 3 || panel.open))
  )
    return;
  polling = true;
  try {
    if ((await api("revision")) === revision) return;
    const before = revision;
    const data = await api("data");
    if (before !== revision || (admin && (tab === 3 || panel.open))) return;
    ({ products, orders, pay, gallery, clickReady, revision, barcodes } = data);
    if (admin) {
      if (orders && tab === 4) {
        renderRegister();
        return;
      }
      const focus = document.activeElement.matches(".tools input")
        ? document.activeElement.selectionStart
        : null;
      dashboard();
      if (focus !== null && $(".tools input")) {
        $(".tools input").focus();
        $(".tools input").setSelectionRange(focus, focus);
      }
    } else {
      catalog(cat);
      if (!shop) studio();
      if (panel.open && $("dialog form [name=customer]")) {
        const button = $("dialog form button.primary");
        button.disabled = bag.some(unavailable);
        button.textContent = button.disabled
          ? t("Qoldiqni tekshiring|Проверьте остаток")
          : t("Tasdiqlash|Подтвердить") + " · " + money(amount());
        return;
      }
      if (panel.open && detailId !== undefined) detail(detailId, true);
      else if (panel.open && $("dialog .row") && !$("#saved") && !$("#results"))
        cart();
    }
  } catch (e) {
    console.warn(e);
  } finally {
    polling = false;
  }
}
setInterval(syncInventory, 4000);
document.addEventListener("visibilitychange", syncInventory);
