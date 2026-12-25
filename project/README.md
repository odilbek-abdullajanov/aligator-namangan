# Aligator Namangan

Node.js 24 bilan ushbu papkada `npm start` orqali ishga tushiring. http://127.0.0.1:4390 bosh sahifa, /shop do‘kon va /admin. Server faqat shu kompyuterdan ochiladi. ADMIN_PASSWORD belgilanmasa, har ishga tushganda yangi parol admin-password.txt fayliga yoziladi. Uni ulashmang.

SQLite bazasi shop.db. Zaxira uchun serverni to‘xtatib, bazani va public/images katalogini nusxalang. Mahsulot tahririda har bir o‘lcham yoniga sonini yozing. Sotuvda yo‘q o‘lchamga 0 qo‘ying. Mahsulot rasmlari AI bilan yaratilgan. Narxlar uchun https://t.me/aligator_namangan/382 va 383–385 postlaridagi toifalar asos qilib olindi. Har bir model narxi, o‘lchami va ombordagi sonini savdodan oldin tekshiring. Tushum topshirilgan buyurtmalardan hisoblanadi.

## Payme

PAYME_ID va PAYME_KEY berilganda Payme tugmasi ochiladi. Merchant API yo‘li /api/payme, hisob maydoni order_id. Checkout haqiqiy to‘lov manziliga yo‘naltiradi. Merchant kabineti, HTTPS, provayder sandbox tekshiruvi, tranzaksiya muddati va fiskal talablarni yakunlamasdan ommaviy savdoga chiqarmang. Hozircha yakunlanmagan to‘lov rezervi avtomatik yechilmaydi. Tashqi serverda buyurtma spamiga qarshi cheklovlar va mustaqil admin sessiyalarini ham qo‘shish kerak.

`npm ci` va `npm test` uchun Chrome kerak. Testlar alohida xotira bazasidan foydalanadi. payment-test.cjs tashqi to‘lov yubormaydi.

## Click va yetkazish

Click uchun server muhitida CLICK_SERVICE_ID, CLICK_MERCHANT_ID, CLICK_SECRET_KEY va ixtiyoriy PUBLIC_URL (oxirida / belgisisiz HTTPS manzil) sozlanadi. Prepare va Complete manzili bir xil /api/click. Buyurtma raqami transaction_param sifatida yuboriladi. Kalitlar brauzerga yoki repozitoriyga yozilmaydi. Testlardan keyin provayder tekshiruvi va HTTPS talab etiladi. Onlayn to‘lovda faqat kiyimlar narxi olinadi. Yetkazish narxi sotuvchi bilan alohida kelishiladi.

Admin paneldagi Yangi kolleksiya bo‘limida har bir kartochka uchun rang, tartib va mahsulotni sozlab, Saqlash tugmasini bosing. Kamida bitta kartochka qolishi kerak.

## Do‘kon va sayt uchun umumiy qoldiq

1. Omborda har bir o‘lchamning sotuvga erkin sonini kiriting. Band donani erkin songa qo‘shmang. Har bir o‘lchamga alohida shtrix-kod biriktirish mumkin.
2. Do‘kondagi savdoni Kassada yozing. O‘lchamni bosing yoki qidiruv maydonida kodni skanerlab Enter bosing. Pul olingach naqd yoki terminalni tanlab savdoni tasdiqlang. Kassa terminaldan pul yechmaydi va fiskal chek chiqarmaydi.
3. Saytdan kelgan buyurtmani faqat Buyurtmalar orqali topshiring. Kassada takror kiritmang. Band dona avvaldan erkin qoldiqdan ayrilgan. Bekor qilinganda qaytadi.
4. Hisobotdagi Bugun filtri Toshkent vaqti bo‘yicha savdolarni tanlaydi. Qoldiq har doim joriy. Eski savdolarda topshirish sanasi yozilmagan bo‘lsa, buyurtma yaratilgan sana ishlatiladi.
5. Faol oynalar o‘zgarishlarni har 4 soniyada tekshiradi. Tashqi kassa dasturi mustaqil ishlasa, undagi savdo bu yerga avtomatik kelmaydi.

## Savdo cheki va kassa

Kassa bo‘limida F2 tugmasi orqali kod qidiruviga o‘ting yoki mahsulot o‘lchamini tanlang. Kassir nomi shu brauzerda eslab qolinadi. Saqlangan savatlar faqat shu oynada saqlanadi va tovarni band qilmaydi. Chegirma so‘mda kiritiladi. Aralash to‘lovda terminalga tushgan summani kiriting. Naqd maydonini bo‘sh qoldirsangiz, aniq summa olingan deb hisoblanadi.

To‘lovni olgach sotuvni tasdiqlang. Chek tugmasi orqali to‘liq chekni yoki tanlangan mahsulot qatorini chop eting. Printer sozlamasida ham 58 yoki 80 mm qog‘ozni tanlang, masshtabni 100% qiling va brauzer sarlavhalarini o‘chiring. Avtomatik chop etish savdodan keyin brauzerning bosma oynasini ochadi. Cheklar bo‘limidan qayta bosish qoldiqni o‘zgartirmaydi. Terminal alohida ishlaydi. Chek fiskal tizimga yuborilmaydi.
