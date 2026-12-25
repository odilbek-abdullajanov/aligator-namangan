# ALIGATOR Namangan

Erkaklar kiyimlari do‘konining o‘zbek va rus tillaridagi taqdimot nusxasi.

| Sahifa | Imkoniyatlar |
| --- | --- |
| `/` | Kolleksiya va mustaqil obraz yig‘ish |
| `/shop` | Qidiruv, o‘lchamlar, savat va sinov buyurtmasi |
| `/admin` | Katalog, galereya, buyurtmalar, kassa va ombor hisoboti |

## Netlify

GitHub’dan ushbu repozitoriyni ulang va main tarmog‘ini tanlang. Asosiy papkani bo‘sh qoldiring. netlify.toml sozlamalari Node.js 24 bilan `node project/static-build.cjs` buyrug‘ini ishga tushiradi va faqat `dist` papkasini nashr qiladi. Demo manbasi `project/` ichida. Ildizdagi avvalgi statik nusxa mahalliy ko‘rish uchun saqlangan.

## To‘liq loyiha

Node.js 24 bilan `cd project`, keyin `npm start` buyruqlarini bajaring. http://127.0.0.1:4390 manzilida Node.js va SQLite bilan ishlaydigan nusxa ochiladi. Server birinchi ishga tushganda namunaviy bazani yaratadi. Parol, to‘lov sozlamalari va ombor bo‘yicha [yo‘riqnoma](project/README.md).

Chrome o‘rnatilgan kompyuterda `project` ichida `npm ci`, `npm test` va `npm run test:demo` orqali tekshiring. Savdoni ishga tushirish uchun doimiy diskli alohida server va to‘lov provayderlari sozlamalari kerak.

## Demo chegaralari

Har bir brauzer o‘z ma’lumotlarini localStorage’da saqlaydi. Sinov buyurtmasini o‘sha brauzerda admin panelidan ko‘rish mumkin. Sayt haqiqiy buyurtma va to‘lov qabul qilmaydi. Shaxsiy ma’lumot kiritmang. Admin panel namoyish uchun ochiq. Mahsulot rasmlari AI yordamida yaratilgan, narx va qoldiqlar namunaviy.

Manrope shrifti SIL Open Font License 1.1 asosida ishlatilgan.
