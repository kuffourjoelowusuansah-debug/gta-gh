"""Shop signs in the languages of the wider Earth: python3 -I make_signs.py <fonts folder> <textures folder>"""
import sys, numpy as np
from PIL import Image, ImageDraw, ImageFont
fonts, out = sys.argv[1:3]
def font(f, s, w):
    t = ImageFont.truetype(f'{fonts}/{f}.ttf', s)
    try: t.set_variation_by_axes([w] if len(t.get_variation_axes()) == 1 else [w, 85])
    except Exception: pass
    return t
B = [('123a6b', 'ffffff'), ('0b4a35', 'f4e3b5'), ('7a1f2b', 'f4e3b5'), ('1a1a1a', 'f2efe6'), ('f1efe8', '16324f'), ('ecc21b', '1a1a1a'), ('2f4a5c', 'ffffff'), ('5b2a6e', 'f7d6ea'), ('fbe9c6', '8a3b12'), ('0f3d3e', 'e9d8a6'), ('b3432b', 'ffffff'), ('e8f3f5', '0d6e8a'), ('1756a9', 'ffffff'), ('2f4a26', 'f3ead2'), ('d9d4c7', 'a3161f'), ('20262c', '7fd1f7')]
FONT = {'ru': 'notosans', 'el': 'notosans', 'zh': 'notosanssc', 'ko': 'notosanskr', 'th': 'notosansthai', 'hi': 'notosansdeva', 'tr': 'notosans'}
SIGNS = {
 'de': 'Bäckerei Vogel|Brot und Kuchen;Gasthof zur Linde|Warme Küche;Apotheke am Markt|Täglich geöffnet;Buchhandlung Roth|Neu und alt;Metzgerei Huber|Hausgemachte Wurst;Café Morgenrot|Kaffee, Torten;Blumen Schneider|Sträuße und Pflanzen;Uhren Keller|Reparaturen;Fahrrad Weiss|Verkauf und Werkstatt;Schuhhaus Braun|Seit 1908;Eis am Platz|Zwanzig Sorten;Hotel Krone|Zimmer frei;Optik Sommer|Brillen;Friseur Lang|Damen, Herren;Spielzeug Fuchs|Holz und Puppen;Weinstube Adler|Offene Weine',
 'it': 'Trattoria da Nino|Cucina casalinga;Panificio Rossi|Pane fresco ogni ora;Farmacia San Marco|Aperta tutti i giorni;Gelateria Azzurra|Gelato artigianale;Libreria del Corso|Libri nuovi e usati;Bar Centrale|Caffè, panini;Fiori di Campo|Mazzi e piante;Salumeria Bruno|Formaggi e vini;Calzature Moretti|Dal 1924;Pizzeria Stella|Forno a legna;Ottica Bella Vista|Occhiali;Gioielleria Oro|Anelli, orologi;Ferramenta Conti|Chiavi e attrezzi;Moda Elena|Donna e uomo;Albergo del Sole|Camere;Parrucchiere Luca|Taglio e colore',
 'es': 'Panadería La Espiga|Pan recién hecho;Café del Centro|Desayunos;Farmacia San José|Abierto todos los días;Zapatería Romero|Reparación al momento;Frutas Don Pepe|De la temporada;Librería El Faro|Libros y papelería;Restaurante La Plaza|Menú del día;Flores Amapola|Ramos y plantas;Ferretería Central|Todo para la casa;Hotel Las Palmas|Habitaciones;Peluquería Rosa|Corte y color;Joyería Luna|Relojes y anillos;Heladería Polar|Veinte sabores;Carnicería El Toro|Carnes frescas;Taller Hermanos Vega|Motos y bicis;Modas Isabel|Ropa para todos',
 'ru': 'Хлебный дом|Свежий хлеб;Кафе Снежинка|Кофе и пироги;Аптека|Каждый день;Книги|Новые и старые;Цветы|Букеты;Продукты|Молоко, хлеб, сыр;Обувь|Ремонт и продажа;Часы|Ремонт;Пекарня Колос|Горячие пироги;Рыба и море|Свежий улов;Оптика|Очки;Салон Елена|Стрижки;Гостиница Север|Есть номера;Столовая|Обеды;Мастерская|Ключи;Мебель|Для дома',
 'el': 'Φούρνος|Ψωμί;Ταβέρνα Ο Ήλιος|Σπιτικό φαγητό;Φαρμακείο|Κάθε μέρα;Καφενείο|Καφές;Βιβλία|Νέα και παλιά;Ψάρια|Φρέσκα;Λουλούδια|Μπουκέτα;Παγωτό|Είκοσι γεύσεις;Παπούτσια|Από το 1950;Κοσμήματα|Ασήμι;Φρούτα|Της εποχής;Ξενοδοχείο Κύμα|Δωμάτια;Κομμωτήριο|Για όλους;Εργαλεία|Για το σπίτι;Γλυκά|Μπακλαβάς;Αγορά|Τρόφιμα',
 'tr': 'Ekmek Fırını|Taze ekmek;Çay Bahçesi|Çay, kahve;Güneş Eczanesi|Her gün açık;Kebap Ustası|Odun ateşinde;Kitapçı|Yeni ve eski;Baklava Sarayı|Tatlılar;Halı Evi|El dokuması;Manav|Taze meyve sebze;Balıkçı|Günlük balık;Altın Pazarı|Yüzük, saat;Berber Ali|Saç, sakal;Çiçekçi|Buketler;Otel Deniz|Oda var;Ayakkabı|Tamir ve satış;Bakkal|Mahalle dükkânı;Terzi|Dikiş ve tadilat',
 'hi': 'चाय की दुकान|Hot tea all day;मिठाई भंडार|Sweets;शर्मा मेडिकल|Pharmacy;किताब घर|Books;साड़ी महल|Silk and cotton;फल और सब्ज़ी|Fresh today;मोबाइल सेंटर|Phones, repairs;भोजनालय|Pure vegetarian;सोना चाँदी|Jewellers;दर्ज़ी|Tailor;साइकिल|Sales and repairs;होटल गंगा|Rooms;मसाले|Spices;बर्तन|Steel and brass;नाई|Haircuts;फूल माला|Flowers',
 'zh': '兰州面馆|Noodles;新华书屋|Books;同和药房|Pharmacy;老北京小吃|Snacks;茶庄|Tea;水果店|Fresh fruit;手机维修|Phones;大众饭店|Restaurant;花店|Flowers;五金店|Hardware;金银首饰|Jewellery;包子铺|Steamed buns;理发店|Haircuts;鞋店|Shoes;便利店|Open 24 hours;火锅城|Hot pot',
 'ko': '한강 분식|Snacks;서울 약국|Pharmacy;책방|Books;김밥 나라|Gimbap;커피 하루|Coffee;꽃집|Flowers;미용실|Hair;국수집|Noodles;노래방|Karaoke;치킨 호프|Fried chicken;안경점|Glasses;빵집|Bakery;문구점|Stationery;전자 상가|Electronics;고기집|Barbecue;편의점|Open 24 hours',
 'th': 'ร้านกาแฟ|Coffee;ก๋วยเตี๋ยว|Noodles;ร้านขายยา|Pharmacy;ผลไม้สด|Fresh fruit;ร้านหนังสือ|Books;นวดแผนไทย|Massage;ทอง|Gold;ซ่อมมือถือ|Phones;อาหารตามสั่ง|Restaurant;ดอกไม้|Flowers;ร้านตัดผม|Haircuts;ผ้าไหม|Silk;โรงแรม|Rooms;ขนมหวาน|Sweets;รองเท้า|Shoes;จักรยานยนต์|Motorbikes',
 'sea': 'Warung Melati|Nasi, mie, soto;Kedai Kopi Lama|Kopi, teh;Apotek Sehat|Buka setiap hari;Toko Buku|Baru dan bekas;Pasar Buah|Segar hari ini;Lucky Mobile|Phones, repairs;Bengkel Jaya|Motor;Roti Bahagia|Fresh bread;Batik Indah|Kain dan baju;Sate House|Grilled to order;Hotel Mutiara|Rooms;Salon Cantik|Rambut;Emas Murni|Gold;Island Dive|Trips every day;Mini Market|Open late;Bunga Mawar|Flowers',
 'af': 'Sunrise Bakery|Bread and buns;Good Hope Chemist|Open every day;City Fashions|Dresses, suits;Unity Hardware|Cement, nails, paint;Star Phones|Airtime, repairs;Mama Joy Kitchen|Hot meals;Blessed Barber|Cuts and shaves;Lake View Hotel|Rooms;Victory Tailors|Made to fit;Green Valley Seeds|For the farm;Smile Photo Studio|Passport photos;Corner Shop|Milk, rice, soap;Pride Furniture|Beds and chairs;New Life Books|School and office;Express Tyres|Fitted here;Safari Grill|Meat and maize',
 'us': 'Main Street Diner|Breakfast all day;Miller Hardware|Keys made here;Sunset Motel|Vacancy;Joes Garage|Tires, brakes, oil;First National|Bank;Corner Drugs|Prescriptions;Betty Lou Bakery|Pies;Hometown Books|New and used;Lucky Star Bar|Cold beer;Ranch Supply|Feed and boots;Family Dollar Barn|Everything cheap;Pizza Palace|Slices and pies;Sams Barber Shop|Walk in;Quilts & Things|Handmade;River Outfitters|Fishing, camping;Coin Laundry|Open late'}
wear = np.asarray(Image.open(f'{out}/noise.png').convert('RGB'), float) / 255
for c, s in SIGNS.items():
    o = Image.new('RGB', (2048, 2048))
    for i, e in enumerate(s.split(';')):
        t, u = e.split('|'); bg, fg = B[(i * 5 + sum(map(ord, c))) % 16]; f0 = FONT.get(c, 'sofia')
        im = Image.new('RGB', (1024, 256), '#' + bg); d = ImageDraw.Draw(im); z = 150 if f0 == 'sofia' else 118
        while d.textlength(t, font(f0, z, 800)) > 900: z -= 4
        x, al = (56, 'l') if i % 3 != 1 else (512, 'm')
        d.text((x, 98), t, fill='#' + fg, font=font(f0, z, 800), anchor=al + 'm'); d.text((x, 208), u, fill='#' + fg, font=font('notosans' if c in ('ru', 'el', 'tr') else 'overpass', 40, 700), anchor=al + 'm')
        if i % 4 == 0: d.rectangle([12, 12, 1011, 243], outline='#' + fg, width=5)
        q = np.tile(wear, (1, 2, 1))[(i * 60) % 250:(i * 60) % 250 + 256]; a = np.asarray(im, float) / 255 * (0.88 + 0.18 * q[..., :1])
        o.paste(Image.fromarray((np.clip(a, 0, 1) * 255).astype('u1')), (i % 2 * 1024, i // 2 * 256))
    o.resize((1024, 2048), Image.LANCZOS).save(f'{out}/signs_{c}.png')
