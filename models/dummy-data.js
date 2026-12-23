const bcrypt = require("bcrypt");
const db = require("../data/db");
const slugField = require("../helpers/slugfield");

const Role = require("./role");
const User = require("./user");
const Department = require("./department");
const Category = require("./category");
const Neighborhood = require("./neighborhood");
const Report = require("./report");
const ReportHistory = require("./report-history");
const Announcement = require("./announcement");
const Gallery = require("./gallery");
const Notification = require("./notification");
const Visitor = require("./visitor");

async function seedBaseData() {
    if ((await Role.count()) === 0) {
        await Role.bulkCreate([
            { name: "admin", title: "Yönetici" },
            { name: "staff", title: "Personel" },
            { name: "citizen", title: "Vatandaş" }
        ]);
    }

    if ((await Department.count()) === 0) {
        await Department.bulkCreate([
            {
                name: "Elektrik ve Aydınlatma Birimi",
                description: "Sokak aydınlatmaları, elektrik direkleri ve trafik yön levhaları ile ilgilenir."
            },
            {
                name: "Yol ve Altyapı Birimi",
                description: "Asfalt bakım, yol çukurları ve kaldırım onarım çalışmalarını yürütür."
            },
            {
                name: "Temizlik İşleri Birimi",
                description: "Atık toplama, konteyner bakımı ve cadde temizliği hizmetlerinden sorumludur."
            },
            {
                name: "Park ve Bahçeler Birimi",
                description: "Parklar, yeşil alanlar ve çocuk oyun alanlarının bakımını gerçekleştirir."
            },
            {
                name: "Su ve Kanalizasyon Birimi",
                description: "İçme suyu hattı arızaları ve kanalizasyon bakım işlemlerini yönetir."
            }
        ]);
    }

    const roles = await Role.findAll();
    const roleMap = {};
    for (const role of roles) {
        roleMap[role.name] = role.id;
    }

    const departments = await Department.findAll();
    const deptMap = {};
    for (const dept of departments) {
        deptMap[dept.name] = dept.id;
    }

    if ((await Category.count()) === 0) {
        const categories = [
            { name: "Sokak lambası", department: "Elektrik ve Aydınlatma Birimi", defaultPriority: "yuksek" },
            { name: "Trafik ve yön levhası", department: "Elektrik ve Aydınlatma Birimi", defaultPriority: "orta" },
            { name: "Yol çukuru", department: "Yol ve Altyapı Birimi", defaultPriority: "yuksek" },
            { name: "Kaldırım hasarı", department: "Yol ve Altyapı Birimi", defaultPriority: "orta" },
            { name: "Çöp toplama", department: "Temizlik İşleri Birimi", defaultPriority: "orta" },
            { name: "Park ve oyun alanı", department: "Park ve Bahçeler Birimi", defaultPriority: "dusuk" },
            { name: "Su arızası", department: "Su ve Kanalizasyon Birimi", defaultPriority: "yuksek" },
            { name: "Kanalizasyon taşması", department: "Su ve Kanalizasyon Birimi", defaultPriority: "yuksek" }
        ];

        await Category.bulkCreate(categories.map((cat) => ({
            name: cat.name,
            url: slugField(cat.name),
            defaultPriority: cat.defaultPriority,
            departmentId: deptMap[cat.department]
        })));
    }

    if ((await Neighborhood.count()) === 0) {
        await Neighborhood.bulkCreate([
            { name: "Cumhuriyet" },
            { name: "Atatürk" },
            { name: "Fatih" },
            { name: "Yenimahalle" },
            { name: "İstasyon" },
            { name: "Hisar" },
            { name: "Kuzeykent" },
            { name: "Esentepe" }
        ]);
    }

    if ((await User.count()) === 0) {
        const hashedPassword = await bcrypt.hash("123456", 10);

        await User.bulkCreate([
            {
                fullname: "Ahmet Yılmaz",
                email: "admin@citypulse.test",
                password: hashedPassword,
                phone: "05001112233",
                roleId: roleMap["admin"],
                departmentId: null
            },
            {
                fullname: "Murat Demir",
                email: "aydinlatma@citypulse.test",
                password: hashedPassword,
                phone: "05002223344",
                roleId: roleMap["staff"],
                departmentId: deptMap["Elektrik ve Aydınlatma Birimi"]
            },
            {
                fullname: "Selin Kaya",
                email: "yol@citypulse.test",
                password: hashedPassword,
                phone: "05003334455",
                roleId: roleMap["staff"],
                departmentId: deptMap["Yol ve Altyapı Birimi"]
            },
            {
                fullname: "Zeynep Arslan",
                email: "zeynep@citypulse.test",
                password: hashedPassword,
                phone: "05004445566",
                roleId: roleMap["citizen"],
                departmentId: null
            },
            {
                fullname: "Mehmet Öztürk",
                email: "mehmet@citypulse.test",
                password: hashedPassword,
                phone: "05005556677",
                roleId: roleMap["citizen"],
                departmentId: null
            },
            {
                fullname: "Ayşe Şahin",
                email: "ayse@citypulse.test",
                password: hashedPassword,
                phone: "05006667788",
                roleId: roleMap["citizen"],
                departmentId: null
            }
        ]);
    }

    if ((await Visitor.count()) === 0) {
        await Visitor.create({ id: 1, totalVisits: 142 });
    }
}

async function seedReports() {
    if ((await Report.count()) > 0) {
        return;
    }

    const categories = await Category.findAll();
    const catMap = {};
    for (const cat of categories) {
        catMap[cat.name] = cat;
    }

    const neighborhoods = await Neighborhood.findAll();
    const nhMap = {};
    for (const nh of neighborhoods) {
        nhMap[nh.name] = nh.id;
    }

    const users = await User.findAll();
    const userMap = {};
    for (const u of users) {
        userMap[u.email] = u;
    }

    const admin = userMap["admin@citypulse.test"];
    const staffLight = userMap["aydinlatma@citypulse.test"];
    const staffRoad = userMap["yol@citypulse.test"];
    const zeynep = userMap["zeynep@citypulse.test"];
    const mehmet = userMap["mehmet@citypulse.test"];
    const ayse = userMap["ayse@citypulse.test"];

    const now = Date.now();
    const hourMs = 60 * 60 * 1000;
    const dayMs = 24 * hourMs;

    const samples = [
        {
            title: "Okul önündeki sokak lambası yanmıyor",
            description: "Cumhuriyet İlkokulu girişinin hemen önündeki direk üç gündür hiç yanmıyor. Akşam saatlerinde öğrenciler ve veliler için görüş mesafesi çok düşüyor.",
            address: "Cumhuriyet Cad. No: 18",
            category: "Sokak lambası",
            neighborhood: "Cumhuriyet",
            status: "islemde",
            owner: zeynep,
            supporters: [mehmet, ayse],
            image: "seed/lamba-1.jpg",
            afterImage: null,
            daysAgo: 2,
            note: "Arıza tespit edildi, LED armatür değişimi için ekip sevk edildi.",
            actor: staffLight
        },
        {
            title: "Ara sokakta iki aydınlatma direği karanlık",
            description: "Lale Sokak boyunca yer alan 4 ve 5 numaralı direklerin lambaları akşamları sönük kalıyor. Güvenlik açısından kontrol edilmesini rica ediyoruz.",
            address: "Lale Sok. No: 7",
            category: "Sokak lambası",
            neighborhood: "Cumhuriyet",
            status: "beklemede",
            owner: mehmet,
            supporters: [ayse],
            image: "seed/lamba-1.jpg",
            afterImage: null,
            daysAgo: 1,
            note: null,
            actor: null
        },
        {
            title: "Kavşaktaki derin asfalt çukuru",
            description: "Atatürk Bulvarı üzerindeki kavşakta yağmur sonrası büyüyen geniş bir çukur oluştu. Araçlar ani manevra yapmak zorunda kalıyor.",
            address: "Atatürk Bulv. Kavşağı No: 44",
            category: "Yol çukuru",
            neighborhood: "Atatürk",
            status: "beklemede",
            owner: zeynep,
            supporters: [mehmet, ayse],
            image: "seed/cukur-1.jpg",
            afterImage: null,
            daysAgo: 1,
            note: null,
            actor: null
        },
        {
            title: "Otobüs durağı yanındaki yol bozulması",
            description: "Durak cebinde asfalt çökmüş durumda, yağışta su birikerek yayalara sıçrıyor. Acil yama çalışması bekliyoruz.",
            address: "Atatürk Cad. 2. Durak",
            category: "Yol çukuru",
            neighborhood: "Atatürk",
            status: "inceleniyor",
            owner: ayse,
            supporters: [zeynep],
            image: "seed/cukur-1.jpg",
            afterImage: null,
            daysAgo: 3,
            note: "Saha kontrol ekibi ölçüm almak üzere yönlendirildi.",
            actor: staffRoad
        },
        {
            title: "Konteynerler iki gündür boşaltılmadı",
            description: "Pazar yeri arkasındaki üç büyük çöp konteyneri tamamen taştı, etrafa koku yayılıyor ve sokak hayvanları atıkları dağıtıyor.",
            address: "Fatih Pazar Sok. No: 12",
            category: "Çöp toplama",
            neighborhood: "Fatih",
            status: "islemde",
            owner: mehmet,
            supporters: [zeynep, ayse],
            image: "seed/cop-1.jpg",
            afterImage: null,
            daysAgo: 2,
            note: "Akşam vardiyasına ek toplama aracı eklendi.",
            actor: admin
        },
        {
            title: "Site girişinde biriken bahçe atıkları",
            description: "Budama sonrası bırakılan dal ve yaprak yığınları kaldırımın bir kısmını kapatmış durumda.",
            address: "Fatih Sultan Mehmet Cad. No: 56",
            category: "Çöp toplama",
            neighborhood: "Fatih",
            status: "beklemede",
            owner: ayse,
            supporters: [],
            image: "seed/cop-1.jpg",
            afterImage: null,
            daysAgo: 4,
            note: null,
            actor: null
        },
        {
            title: "Yaya geçidi yön levhası eğilmiş",
            description: "Rüzgar nedeniyle yaya geçidini gösteren trafik levhası yola doğru eğilmiş, sürücüler için tehlike oluşturuyor.",
            address: "İstasyon Cad. No: 25",
            category: "Trafik ve yön levhası",
            neighborhood: "İstasyon",
            status: "inceleniyor",
            owner: zeynep,
            supporters: [mehmet],
            image: "seed/levha-1.jpg",
            afterImage: null,
            daysAgo: 5,
            note: "Levha ayağı kontrol edilip sabitlenecek.",
            actor: staffLight
        },
        {
            title: "Parkın kuzey köşesindeki lamba arızalı",
            description: "Çocuk oyun alanının yanındaki projektör aralıklarla yanıp sönüyor.",
            address: "Kuzeykent 3. Cad. Park İçi",
            category: "Sokak lambası",
            neighborhood: "Kuzeykent",
            status: "beklemede",
            owner: mehmet,
            supporters: [zeynep],
            image: "seed/lamba-1.jpg",
            afterImage: null,
            daysAgo: 6,
            note: null,
            actor: null
        },
        {
            title: "Kaldırım taşları yerinden çıkmış",
            description: "Sağlık ocağına giden kaldırımda yaklaşık 5 metrelik bölümde taşlar kırık, yaşlılar ve bebek arabaları geçmekte zorlanıyor.",
            address: "Yenimahalle Sağlık Sok. No: 9",
            category: "Kaldırım hasarı",
            neighborhood: "Yenimahalle",
            status: "islemde",
            owner: ayse,
            supporters: [zeynep, mehmet],
            image: "seed/kaldirim-1.jpg",
            afterImage: null,
            daysAgo: 7,
            note: "Kilit parke taşları temin edildi, döşeme çalışması sürüyor.",
            actor: staffRoad
        },
        {
            title: "Ana boru hattında su sızıntısı",
            description: "Sabah saatlerinden beri yol kenarından temiz su akıyor. Su basıncında da belirgin düşüş var.",
            address: "Hisar Yokuşu Sok. No: 14",
            category: "Su arızası",
            neighborhood: "Hisar",
            status: "islemde",
            owner: zeynep,
            supporters: [ayse],
            image: "seed/su-1.jpg",
            afterImage: null,
            daysAgo: 8,
            note: "Vana kapatıldı, hat üzerinde kaynak onarımı yapılıyor.",
            actor: admin
        },
        {
            title: "Yağmur suyu ızgarası tıkalı",
            description: "Her yağışta cadde göle dönüyor çünkü köşedeki kanalizasyon ızgarası yaprak ve çamurla tamamen dolmuş.",
            address: "Esentepe Cad. No: 31",
            category: "Kanalizasyon taşması",
            neighborhood: "Esentepe",
            status: "inceleniyor",
            owner: mehmet,
            supporters: [zeynep, ayse],
            image: "seed/kanal-1.jpg",
            afterImage: null,
            daysAgo: 9,
            note: "Vidanjör ekibine temizlik planlaması iletildi.",
            actor: admin
        },
        {
            title: "Salıncak zinciri kopmuş",
            description: "Mahalle parkındaki iki salıncaktan birinin zinciri kopmuş, çocuklar için yaralanma riski taşıyor.",
            address: "Kuzeykent Barış Parkı",
            category: "Park ve oyun alanı",
            neighborhood: "Kuzeykent",
            status: "beklemede",
            owner: ayse,
            supporters: [mehmet],
            image: "seed/park-1.jpg",
            afterImage: null,
            daysAgo: 10,
            note: null,
            actor: null
        },
        {
            title: "Fırın sokağındaki çukur onarıldı",
            description: "Eski fırın önündeki araç geçişini zorlaştıran çukurun kapatılması gerekiyor.",
            address: "İstasyon Fırın Sok. No: 4",
            category: "Yol çukuru",
            neighborhood: "İstasyon",
            status: "cozuldu",
            owner: zeynep,
            supporters: [mehmet],
            image: "seed/cukur-1.jpg",
            afterImage: "seed/cukur-cozum.jpg",
            daysAgo: 12,
            resolvedHours: 30,
            note: "Sıcak asfalt yaması tamamlandı ve yol trafiğe açıldı.",
            actor: staffRoad
        },
        {
            title: "Park girişindeki aydınlatma arızası",
            description: "Park giriş kapısındaki iki lamba akşamları hiç yanmıyor.",
            address: "Atatürk Parkı Doğu Girişi",
            category: "Sokak lambası",
            neighborhood: "Atatürk",
            status: "cozuldu",
            owner: mehmet,
            supporters: [zeynep, ayse],
            image: "seed/lamba-1.jpg",
            afterImage: "seed/lamba-cozum.jpg",
            daysAgo: 14,
            resolvedHours: 18,
            note: "Kablo bağlantısı yenilendi ve ampuller değiştirildi.",
            actor: staffLight
        },
        {
            title: "Cami önü kaldırım düzenlemesi",
            description: "Kırık bordür taşları yüzünden yağmur suyunun kaldırımda birikmesi sorunu.",
            address: "Yenimahalle Merkez Cad. No: 3",
            category: "Kaldırım hasarı",
            neighborhood: "Yenimahalle",
            status: "cozuldu",
            owner: ayse,
            supporters: [zeynep],
            image: "seed/kaldirim-1.jpg",
            afterImage: "seed/kaldirim-cozum.jpg",
            daysAgo: 15,
            resolvedHours: 54,
            note: "Bozuk kaldırım taşları sökülüp yeniden döşendi.",
            actor: staffRoad
        },
        {
            title: "Pazar sonrası sokak temizliği",
            description: "Çarşamba pazarının dağılmasının ardından sokakta kasalar ve poşet atıkları kalmış.",
            address: "Cumhuriyet Pazar Alanı",
            category: "Çöp toplama",
            neighborhood: "Cumhuriyet",
            status: "cozuldu",
            owner: zeynep,
            supporters: [ayse],
            image: "seed/cop-1.jpg",
            afterImage: "seed/cop-cozum.jpg",
            daysAgo: 17,
            resolvedHours: 12,
            note: "Atıklar toplandı ve cadde tazyikli suyla yıkandı.",
            actor: admin
        },
        {
            title: "Çocuk parkı zemin yenileme talebi",
            description: "Kaydırak altındaki kauçuk kaplamada yıpranmalar başlamış durumda.",
            address: "Esentepe Çocuk Parkı",
            category: "Park ve oyun alanı",
            neighborhood: "Esentepe",
            status: "cozuldu",
            owner: mehmet,
            supporters: [ayse],
            image: "seed/park-1.jpg",
            afterImage: "seed/duyuru-park.jpg",
            daysAgo: 19,
            resolvedHours: 72,
            note: "Kauçuk zemin ve bankların bakımı tamamlandı.",
            actor: admin
        },
        {
            title: "Sokak başındaki rögar taşması",
            description: "Ana rögar kapağından kötü koku ve atık su sızıyor.",
            address: "Hisar Dere Sok. No: 21",
            category: "Kanalizasyon taşması",
            neighborhood: "Hisar",
            status: "islemde",
            owner: ayse,
            supporters: [zeynep],
            image: "seed/kanal-1.jpg",
            afterImage: null,
            daysAgo: 11,
            note: "Hat içi kamera incelemesi yapıldı, temizlik sürüyor.",
            actor: admin
        },
        {
            title: "Durak yön levhasının yenilenmesi",
            description: "Eski yön levhası solduğu için yazılar okunamıyor.",
            address: "Kuzeykent Bulv. No: 80",
            category: "Trafik ve yön levhası",
            neighborhood: "Kuzeykent",
            status: "islemde",
            owner: zeynep,
            supporters: [],
            image: "seed/levha-1.jpg",
            afterImage: null,
            daysAgo: 13,
            note: "Yeni reflektörlü levha baskıdan alındı.",
            actor: staffLight
        },
        {
            title: "Site önündeki su hattı patlağı",
            description: "Garaj çıkışında asfaltın altından su çıkıyor.",
            address: "Fatih 4. Cad. No: 15",
            category: "Su arızası",
            neighborhood: "Fatih",
            status: "cozuldu",
            owner: mehmet,
            supporters: [zeynep],
            image: "seed/su-1.jpg",
            afterImage: "seed/duyuru-su.jpg",
            daysAgo: 21,
            resolvedHours: 16,
            note: "Patlak boru değiştirildi, su akışı normale döndü.",
            actor: admin
        },
        {
            title: "Özel mülk bahçe duvarı onarım talebi",
            description: "Apartmanımızın bahçe duvarındaki sıvalar dökülüyor, belediyeden tamir edilmesini talep ediyoruz.",
            address: "Hisar Kale Sok. No: 8",
            category: "Kaldırım hasarı",
            neighborhood: "Hisar",
            status: "reddedildi",
            owner: mehmet,
            supporters: [],
            image: "seed/kaldirim-1.jpg",
            afterImage: null,
            daysAgo: 22,
            note: "Talep edilen alan özel mülkiyet sınırları içinde olduğu için belediye yetki alanı dışındadır.",
            actor: staffRoad
        },
        {
            title: "Çevre yolu bağlantısında asfalt çökmesi",
            description: "Kamyon geçişleri nedeniyle sağ şeritte belirgin tekerlek izi ve çökme oluştu.",
            address: "Esentepe Çevre Yolu Bağlantısı",
            category: "Yol çukuru",
            neighborhood: "Esentepe",
            status: "cozuldu",
            owner: ayse,
            supporters: [mehmet, zeynep],
            image: "seed/cukur-1.jpg",
            afterImage: "seed/duyuru-asfalt.jpg",
            daysAgo: 24,
            resolvedHours: 48,
            note: "Bölge frezelenerek yeni sıcak asfalt serildi.",
            actor: staffRoad
        },
        {
            title: "Üst geçit merdiven lambaları sönük",
            description: "İstasyon tarafındaki yaya üst geçidinin merdiven bölümü akşam tamamen karanlık kalıyor.",
            address: "İstasyon Üst Geçidi",
            category: "Sokak lambası",
            neighborhood: "İstasyon",
            status: "inceleniyor",
            owner: zeynep,
            supporters: [ayse],
            image: "seed/lamba-1.jpg",
            afterImage: null,
            daysAgo: 26,
            note: "Enerji panosundaki sigorta arızası inceleniyor.",
            actor: staffLight
        },
        {
            title: "Oyun parkı çeşmesi su akıtıyor",
            description: "Park içindeki içme suyu çeşmesinin musluğu bozulduğu için sürekli açık akıyor.",
            address: "Yenimahalle Park Sok.",
            category: "Su arızası",
            neighborhood: "Yenimahalle",
            status: "beklemede",
            owner: ayse,
            supporters: [],
            image: "seed/su-1.jpg",
            afterImage: null,
            daysAgo: 28,
            note: null,
            actor: null
        },
        {
            title: "Özel otopark girişine hız kesici talebi",
            description: "Özel sitenin kapalı otopark rampasına kasis yapılmasını istiyoruz.",
            address: "Kuzeykent 7. Sok. No: 11",
            category: "Trafik ve yön levhası",
            neighborhood: "Kuzeykent",
            status: "reddedildi",
            owner: ayse,
            supporters: [],
            image: "seed/levha-1.jpg",
            afterImage: null,
            daysAgo: 29,
            note: "Site içi özel otopark alanına belediye tarafından trafik düzenlemesi yapılamamaktadır.",
            actor: staffLight
        },
        {
            title: "Kuzeykent ana cadde çöp konteyneri değişimi",
            description: "Tekerleği kırık ve kapağı kapanmayan konteynerin yenisiyle değiştirilmesi.",
            address: "Kuzeykent Ana Cad. No: 63",
            category: "Çöp toplama",
            neighborhood: "Kuzeykent",
            status: "cozuldu",
            owner: mehmet,
            supporters: [zeynep],
            image: "seed/cop-1.jpg",
            afterImage: "seed/cop-cozum.jpg",
            daysAgo: 35,
            resolvedHours: 24,
            note: "Hasarlı konteyner yeni galvaniz konteyner ile değiştirildi.",
            actor: admin
        },
        {
            title: "Tarihi sokak aydınlatma armatürü onarımı",
            description: "Hisar bölgesindeki dekoratif direklerden biri rüzgardan hasar gördü.",
            address: "Hisar Konak Sok. No: 5",
            category: "Sokak lambası",
            neighborhood: "Hisar",
            status: "cozuldu",
            owner: zeynep,
            supporters: [ayse],
            image: "seed/lamba-1.jpg",
            afterImage: "seed/lamba-cozum.jpg",
            daysAgo: 42,
            resolvedHours: 36,
            note: "Armatür camı ve duyu yenilendi.",
            actor: staffLight
        },
        {
            title: "Kaldırım kenarında yağmur suyu birikintisi",
            description: "Eğim bozulduğu için okul güzergahında sürekli su birikiyor.",
            address: "Atatürk Öğretmen Sok. No: 19",
            category: "Kanalizasyon taşması",
            neighborhood: "Atatürk",
            status: "inceleniyor",
            owner: zeynep,
            supporters: [mehmet],
            image: "seed/kanal-1.jpg",
            afterImage: null,
            daysAgo: 46,
            note: "Izgara seviyesinin yükseltilmesi için proje hazırlanıyor.",
            actor: admin
        },
        {
            title: "Mahalle meydanı banklarının boyanması",
            description: "Meydandaki ahşap bankların çoğu çatlamış ve boyası dökülmüş durumda.",
            address: "Cumhuriyet Meydanı",
            category: "Park ve oyun alanı",
            neighborhood: "Cumhuriyet",
            status: "cozuldu",
            owner: ayse,
            supporters: [zeynep, mehmet],
            image: "seed/park-1.jpg",
            afterImage: "seed/duyuru-park.jpg",
            daysAgo: 52,
            resolvedHours: 96,
            note: "Bankların ahşap çıtaları değiştirilip verniklendi.",
            actor: admin
        },
        {
            title: "Kapatılmış sokak tabelasının kaldırılması",
            description: "Yaya yoluna dönüşen sokakta eski araç girişi levhası kafa karışıklığı yaratıyor.",
            address: "Fatih Çarşı Sok. No: 2",
            category: "Trafik ve yön levhası",
            neighborhood: "Fatih",
            status: "reddedildi",
            owner: zeynep,
            supporters: [],
            image: "seed/levha-1.jpg",
            afterImage: null,
            daysAgo: 58,
            note: "Ulaşım koordinasyon kararı gereği levhanın mevcut haliyle kalması uygun görülmüştür.",
            actor: staffLight
        }
    ];

    const reportTable = Report.getTableName();
    const historyTable = ReportHistory.getTableName();
    const createdReports = [];

    for (let i = 0; i < samples.length; i++) {
        const s = samples[i];
        const category = catMap[s.category];
        const createdAt = new Date(now - s.daysAgo * dayMs - (i % 6) * hourMs);
        let resolvedAt = null;
        let updatedAt = createdAt;

        if (s.status === "cozuldu") {
            resolvedAt = new Date(createdAt.getTime() + (s.resolvedHours || 24) * hourMs);
            updatedAt = resolvedAt;
        } else if (s.status !== "beklemede") {
            updatedAt = new Date(createdAt.getTime() + 6 * hourMs);
        }

        const report = await Report.create({
            title: s.title,
            description: s.description,
            address: s.address,
            image: s.image,
            afterImage: s.afterImage,
            status: s.status,
            priority: category.defaultPriority,
            url: null,
            resolvedAt: resolvedAt,
            categoryId: category.id,
            neighborhoodId: nhMap[s.neighborhood],
            departmentId: category.departmentId,
            userId: s.owner.id
        });

        report.url = slugField(s.title) + "-" + report.id;
        await report.save();

        const firstHistory = await ReportHistory.create({
            reportId: report.id,
            userId: s.owner.id,
            status: "beklemede",
            note: "Talep oluşturuldu."
        });

        // Tarihsel dağılım ve grafik verisi için Sequelize timestamps değerleri elle güncellenir
        await db.query(
            `UPDATE \`${historyTable}\` SET createdAt = ?, updatedAt = ? WHERE id = ?`,
            { replacements: [createdAt, createdAt, firstHistory.id] }
        );

        if (s.status === "inceleniyor" || s.status === "islemde" || s.status === "cozuldu") {
            const reviewTime = new Date(createdAt.getTime() + 3 * hourMs);
            const reviewHistory = await ReportHistory.create({
                reportId: report.id,
                userId: s.actor.id,
                status: "inceleniyor",
                note: "Talep ilgili birim tarafından incelemeye alındı."
            });
            await db.query(
                `UPDATE \`${historyTable}\` SET createdAt = ?, updatedAt = ? WHERE id = ?`,
                { replacements: [reviewTime, reviewTime, reviewHistory.id] }
            );
        }

        if (s.status === "islemde" || s.status === "cozuldu") {
            const progressTime = new Date(createdAt.getTime() + 6 * hourMs);
            const progressHistory = await ReportHistory.create({
                reportId: report.id,
                userId: s.actor.id,
                status: "islemde",
                note: s.status === "islemde" ? s.note : "Saha ekibi çalışma başlattı."
            });
            await db.query(
                `UPDATE \`${historyTable}\` SET createdAt = ?, updatedAt = ? WHERE id = ?`,
                { replacements: [progressTime, progressTime, progressHistory.id] }
            );
        }

        if (s.status === "cozuldu") {
            const doneHistory = await ReportHistory.create({
                reportId: report.id,
                userId: s.actor.id,
                status: "cozuldu",
                note: s.note
            });
            await db.query(
                `UPDATE \`${historyTable}\` SET createdAt = ?, updatedAt = ? WHERE id = ?`,
                { replacements: [resolvedAt, resolvedAt, doneHistory.id] }
            );
        }

        if (s.status === "reddedildi") {
            const rejectedTime = new Date(createdAt.getTime() + 5 * hourMs);
            const rejectedHistory = await ReportHistory.create({
                reportId: report.id,
                userId: s.actor.id,
                status: "reddedildi",
                note: s.note
            });
            await db.query(
                `UPDATE \`${historyTable}\` SET createdAt = ?, updatedAt = ? WHERE id = ?`,
                { replacements: [rejectedTime, rejectedTime, rejectedHistory.id] }
            );
        }

        await db.query(
            `UPDATE \`${reportTable}\` SET createdAt = ?, updatedAt = ?, resolvedAt = ? WHERE id = ?`,
            { replacements: [createdAt, updatedAt, resolvedAt, report.id] }
        );

        for (const supporter of s.supporters) {
            await report.addSupporter(supporter.id);
        }

        createdReports.push(report);
    }

    if ((await Notification.count()) === 0 && createdReports.length >= 13) {
        const formatNo = (id) => "#" + String(id).padStart(5, "0");

        await Notification.bulkCreate([
            {
                userId: zeynep.id,
                reportId: createdReports[0].id,
                message: formatNo(createdReports[0].id) + " numaralı \"" + createdReports[0].title + "\" talebiniz İşlemde.",
                isRead: false
            },
            {
                userId: zeynep.id,
                reportId: createdReports[4].id,
                message: formatNo(createdReports[4].id) + " numaralı \"" + createdReports[4].title + "\" talebiniz İşlemde.",
                isRead: false
            },
            {
                userId: zeynep.id,
                reportId: createdReports[9].id,
                message: formatNo(createdReports[9].id) + " numaralı \"" + createdReports[9].title + "\" talebiniz İşlemde.",
                isRead: false
            },
            {
                userId: zeynep.id,
                reportId: createdReports[12].id,
                message: formatNo(createdReports[12].id) + " numaralı \"" + createdReports[12].title + "\" talebiniz Çözüldü.",
                isRead: true
            },
            {
                userId: mehmet.id,
                reportId: createdReports[0].id,
                message: formatNo(createdReports[0].id) + " numaralı \"" + createdReports[0].title + "\" talebiniz İşlemde.",
                isRead: false
            },
            {
                userId: ayse.id,
                reportId: createdReports[8].id,
                message: formatNo(createdReports[8].id) + " numaralı \"" + createdReports[8].title + "\" talebiniz İşlemde.",
                isRead: false
            }
        ]);
    }
}

async function seedAnnouncements() {
    if ((await Announcement.count()) > 0) {
        return;
    }

    const departments = await Department.findAll();
    const deptMap = {};
    for (const dept of departments) {
        deptMap[dept.name] = dept.id;
    }

    const users = await User.findAll();
    const userMap = {};
    for (const u of users) {
        userMap[u.email] = u.id;
    }

    const now = Date.now();
    const dayMs = 24 * 60 * 60 * 1000;
    const ancTable = Announcement.getTableName();

    const items = [
        {
            title: "Kastamonu genelinde sıcak asfalt yenileme programı",
            exp: "<p>Şehir merkezi ve ana bağlantı yollarında yürütülen <strong>sıcak asfalt yenileme çalışmaları</strong> bu hafta itibarıyla Atatürk ve Esentepe mahallelerinde yoğunlaştırılmıştır.</p><p>Çalışma süresince sürücülerimizin trafik yönlendirme levhalarına uymaları önemle rica olunur:</p><ul><li>Atatürk Bulvarı kavşak çevresi (Pazartesi - Çarşamba)</li><li>Esentepe Çevre Yolu bağlantısı (Perşembe - Cuma)</li></ul>",
            image: "seed/duyuru-asfalt.jpg",
            department: "Yol ve Altyapı Birimi",
            user: "yol@citypulse.test",
            daysAgo: 3
        },
        {
            title: "Mahalle parklarında bahar bakım ve oyun alanı yenilemesi",
            exp: "<p>Park ve Bahçeler Birimi ekipleri tarafından kent genelindeki çocuk oyun alanlarında <strong>güvenlik kontrolleri ve zemin yenileme</strong> çalışmaları başlatılmıştır.</p><p>Yıpranmış salıncak zincirleri ve kauçuk zemin parçaları program dahilinde değiştirilmekte olup, ailelerimizin parklardaki hasarları talep sistemi üzerinden bildirmeleri beklenmektedir.</p>",
            image: "seed/duyuru-park.jpg",
            department: "Park ve Bahçeler Birimi",
            user: "admin@citypulse.test",
            daysAgo: 6
        },
        {
            title: "Planlı içme suyu şebekesi bakım ve iyileştirme duyurusu",
            exp: "<p>Hisar ve Fatih mahallelerini besleyen ana isale hattında yapılacak vana değişimi nedeniyle <strong>kısa süreli basınç düşüklüğü</strong> yaşanabilir.</p><ul><li>Tarih: Bu Pazar, 09.00 - 15.00 arası</li><li>Etkilenen bölgeler: Hisar Yokuşu ve Fatih 4. Cadde çevresi</li></ul><p>Çalışmanın planlanan saatten önce tamamlanması halinde şebeke suyu kademeli olarak verilecektir.</p>",
            image: "seed/duyuru-su.jpg",
            department: "Su ve Kanalizasyon Birimi",
            user: "admin@citypulse.test",
            daysAgo: 10
        },
        {
            title: "LED sokak aydınlatması dönüşüm çalışmaları sürüyor",
            exp: "<p>Enerji tasarrufunu artırmak ve gece görüş güvenliğini güçlendirmek amacıyla <strong>eski sodyum buharlı lambalar LED armatürlerle</strong> değiştirilmektedir.</p><p>Cumhuriyet, İstasyon ve Kuzeykent mahallelerindeki okul güzergahları öncelikli olarak tamamlanmaktadır. Yanmayan direkleri kategori seçerek bildirebilirsiniz.</p>",
            image: "seed/lamba-1.jpg",
            department: "Elektrik ve Aydınlatma Birimi",
            user: "aydinlatma@citypulse.test",
            daysAgo: 14
        },
        {
            title: "Erişilebilir kaldırım ve rampa düzenlemeleri tamamlandı",
            exp: "<p>Engelli bireyler, yaşlılar ve bebek arabalı vatandaşlarımız için yürütülen <strong>kaldırım yenileme ve hissedilebilir yüzey</strong> çalışmaları Yenimahalle sağlık ocağı güzergahında tamamlanmıştır.</p><p>Yeni etap çalışmaları önümüzdeki ay İstasyon Caddesi boyunca devam edecektir.</p>",
            image: "seed/kaldirim-cozum.jpg",
            department: "Yol ve Altyapı Birimi",
            user: "yol@citypulse.test",
            daysAgo: 19
        },
        {
            title: "Hafta sonu temizlik ve konteyner dezenfeksiyon programı",
            exp: "<p>Pazar yerlerinin kurulduğu bölgelerde akşam vardiyasına ek temizlik ekipleri atanmış, metal ve plastik <strong>çöp konteynerlerinin yıkanması</strong> için mobil dezenfeksiyon aracı devreye alınmıştır.</p><ul><li>Cumartesi: Cumhuriyet ve Fatih pazar alanları</li><li>Pazar: Kuzeykent ve Esentepe ana caddeleri</li></ul>",
            image: "seed/cop-cozum.jpg",
            department: "Temizlik İşleri Birimi",
            user: "admin@citypulse.test",
            daysAgo: 25
        }
    ];

    for (const item of items) {
        const createdAt = new Date(now - item.daysAgo * dayMs);
        const announcement = await Announcement.create({
            title: item.title,
            exp: item.exp,
            image: item.image,
            url: slugField(item.title),
            isactive: true,
            departmentId: deptMap[item.department],
            userId: userMap[item.user]
        });

        await db.query(
            `UPDATE \`${ancTable}\` SET createdAt = ?, updatedAt = ? WHERE id = ?`,
            { replacements: [createdAt, createdAt, announcement.id] }
        );
    }
}

async function seedGallery() {
    if ((await Gallery.count()) > 0) {
        return;
    }

    const users = await User.findAll();
    const userMap = {};
    for (const u of users) {
        userMap[u.email] = u.id;
    }

    const now = Date.now();
    const dayMs = 24 * 60 * 60 * 1000;
    const galleryTable = Gallery.getTableName();

    const items = [
        {
            title: "Yenimahalle kaldırım yenileme çalışması",
            description: "Kırık bordür taşları değiştirilerek hissedilebilir yürüme şeridi ile birlikte yeniden düzenlendi.",
            image: "seed/kaldirim-cozum.jpg",
            user: "yol@citypulse.test",
            daysAgo: 4
        },
        {
            title: "Cumhuriyet pazar alanı temizliği",
            description: "Haftalık pazar sonrasında atıklar toplandı, cadde ve kaldırımlar basınçlı suyla yıkandı.",
            image: "seed/cop-cozum.jpg",
            user: "admin@citypulse.test",
            daysAgo: 7
        },
        {
            title: "Atatürk Bulvarı sıcak asfalt serimi",
            description: "Yıpranmış asfalt tabakası kaldırılarak yeni sıcak asfalt serimi ve yol çizgisi yenilemesi yapıldı.",
            image: "seed/duyuru-asfalt.jpg",
            user: "yol@citypulse.test",
            daysAgo: 11
        },
        {
            title: "Esentepe park zemin ve bank bakımı",
            description: "Çocuk oyun alanının kauçuk zemini yenilendi, çevredeki ahşap bankların bakım ve vernik işlemi tamamlandı.",
            image: "seed/duyuru-park.jpg",
            user: "admin@citypulse.test",
            daysAgo: 16
        },
        {
            title: "Fatih Mahallesi içme suyu hattı onarımı",
            description: "Arızalı ana boru hattı değiştirilerek basınç testi yapıldı ve cadde eski haline getirildi.",
            image: "seed/duyuru-su.jpg",
            user: "admin@citypulse.test",
            daysAgo: 21
        },
        {
            title: "Kuzeykent çocuk parkı aydınlatma ve düzenlemesi",
            description: "Park içi yürüyüş yolu aydınlatmaları güçlendirildi ve çevresindeki oyun alanı ekipmanları kontrol edildi.",
            image: "seed/park-1.jpg",
            user: "aydinlatma@citypulse.test",
            daysAgo: 27
        }
    ];

    for (const item of items) {
        const createdAt = new Date(now - item.daysAgo * dayMs);
        const gallery = await Gallery.create({
            title: item.title,
            description: item.description,
            image: item.image,
            url: slugField(item.title),
            isactive: true,
            userId: userMap[item.user]
        });

        await db.query(
            `UPDATE \`${galleryTable}\` SET createdAt = ?, updatedAt = ? WHERE id = ?`,
            { replacements: [createdAt, createdAt, gallery.id] }
        );
    }
}

async function dummyData() {
    await seedBaseData();
    await seedReports();
    await seedAnnouncements();
    await seedGallery();
}

module.exports = dummyData;
