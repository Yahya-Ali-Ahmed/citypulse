# CityPulse

Kastamonu için geliştirilmiş vatandaş talep ve sorun bildirim platformu (MYAZ470 İnternet ve Web Programlama dönem projesi).

Kullanılan teknoloji yığını: Node.js (CommonJS), Express 4, EJS, MySQL / MariaDB, Sequelize 6, Bootstrap 5.3, jQuery, DataTables, CKEditor 5, jQuery Validate, Multer, express-session + connect-session-sequelize, bcrypt, csurf, slugify ve Chart.js 4.

## Kurulum

1. Bağımlılıkları yükleyin:
   ```bash
   npm install
   ```
2. Yerel MySQL sunucunuzda `citypulse_db` adlı veritabanını oluşturun:
   ```sql
   CREATE DATABASE citypulse_db CHARACTER SET utf8mb4 COLLATE utf8mb4_turkish_ci;
   ```
3. `config.js` dosyasındaki `db.password` alanına kendi MySQL şifrenizi yazın (`"SIFRE_BURAYA"` yerine). Gerekirse `host`, `user` ve `site.city` değerlerini güncelleyin.
4. Uygulamayı başlatın:
   ```bash
   npm start
   ```
5. Tarayıcıda `http://localhost:3000` adresini açın. İlk açılışta tablolar otomatik oluşturulur ve örnek veriler eklenir.

## Örnek Hesaplar

Tüm örnek hesapların şifresi: `123456`

| Rol | E-posta | Birim |
| --- | --- | --- |
| Yönetici | `admin@citypulse.test` | Tümü |
| Personel | `aydinlatma@citypulse.test` | Elektrik ve Aydınlatma Birimi |
| Personel | `yol@citypulse.test` | Yol ve Altyapı Birimi |
| Vatandaş | `zeynep@citypulse.test` | — |
| Vatandaş | `mehmet@citypulse.test` | — |
| Vatandaş | `ayse@citypulse.test` | — |

## Notlar

- Görsel yüklemeleri `public/images/uploads/` klasörüne kaydedilir (JPEG, PNG, WebP, en fazla 5 MB).
- Örnek görseller `public/images/seed/` klasöründedir ve düzenleme/silme işlemlerinde korunur.
- Oturumlar MySQL içindeki `Sessions` tablosunda saklanır.
