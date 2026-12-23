const express = require("express");
const path = require("path");
const cookieParser = require("cookie-parser");
const csurf = require("csurf");

const config = require("./config");
const statuses = require("./helpers/statuses");
const db = require("./data/db");
const dummyData = require("./models/dummy-data");

const configSession = require("./middlewares/config-session");
const visitorTracker = require("./middlewares/visitor-tracker");
const locals = require("./middlewares/locals");
const csrf = require("./middlewares/csrf");

const Role = require("./models/role");
const User = require("./models/user");
const Department = require("./models/department");
const Category = require("./models/category");
const Neighborhood = require("./models/neighborhood");
const Report = require("./models/report");
const ReportHistory = require("./models/report-history");
const Notification = require("./models/notification");
const Announcement = require("./models/announcement");
const Gallery = require("./models/gallery");
require("./models/visitor");

const adminRouter = require("./routes/admin");
const authRouter = require("./routes/auth");
const userRouter = require("./routes/user");

const app = express();

// 1. View engine
app.set("view engine", "ejs");

// 2. Statik klasörler (session ve ziyaretçi sayacından önce olmalı)
app.use("/static", express.static(path.join(__dirname, "public")));
app.use("/libs", express.static(path.join(__dirname, "node_modules")));

// 3. Form verilerini alma ve cookie ayrıştırma
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// 4. Session (csurf middleware'inden önce gelmelidir)
app.use(configSession);

// 5. Ziyaretçi sayacı ve online kullanıcı takibi
app.use(visitorTracker);

// 6. Tüm view'lara açılan yerel değişkenler
app.use(locals);

// 7. Global CSRF koruması (ortak partial formlarda token her zaman hazır olur)
app.use(csurf());
app.use(csrf);

// 8. Route'lar
app.use("/admin", adminRouter);
app.use("/auth", authRouter);
app.use("/", userRouter);

// 9. Sequelize ilişkileri
Role.hasMany(User, { foreignKey: { allowNull: false }, onDelete: "RESTRICT" });
User.belongsTo(Role, { foreignKey: { allowNull: false }, onDelete: "RESTRICT" });

Department.hasMany(User, { onDelete: "SET NULL" });
User.belongsTo(Department, { onDelete: "SET NULL" });

Department.hasMany(Category, { foreignKey: { allowNull: false }, onDelete: "RESTRICT" });
Category.belongsTo(Department, { foreignKey: { allowNull: false }, onDelete: "RESTRICT" });

Department.hasMany(Report, { foreignKey: { allowNull: false }, onDelete: "RESTRICT" });
Report.belongsTo(Department, { foreignKey: { allowNull: false }, onDelete: "RESTRICT" });

Department.hasMany(Announcement, { onDelete: "SET NULL" });
Announcement.belongsTo(Department, { onDelete: "SET NULL" });

Category.hasMany(Report, { foreignKey: { allowNull: false }, onDelete: "RESTRICT" });
Report.belongsTo(Category, { foreignKey: { allowNull: false }, onDelete: "RESTRICT" });

Neighborhood.hasMany(Report, { foreignKey: { allowNull: false }, onDelete: "RESTRICT" });
Report.belongsTo(Neighborhood, { foreignKey: { allowNull: false }, onDelete: "RESTRICT" });

User.hasMany(Report, { onDelete: "SET NULL" });
Report.belongsTo(User, { onDelete: "SET NULL" });

User.hasMany(ReportHistory, { onDelete: "SET NULL" });
ReportHistory.belongsTo(User, { onDelete: "SET NULL" });

User.hasMany(Notification, { foreignKey: { allowNull: false }, onDelete: "CASCADE" });
Notification.belongsTo(User, { foreignKey: { allowNull: false }, onDelete: "CASCADE" });

User.hasMany(Announcement, { onDelete: "SET NULL" });
Announcement.belongsTo(User, { onDelete: "SET NULL" });

User.hasMany(Gallery, { onDelete: "SET NULL" });
Gallery.belongsTo(User, { onDelete: "SET NULL" });

Report.hasMany(ReportHistory, { foreignKey: { allowNull: false }, onDelete: "CASCADE" });
ReportHistory.belongsTo(Report, { foreignKey: { allowNull: false }, onDelete: "CASCADE" });

Report.hasMany(Notification, { foreignKey: { allowNull: false }, onDelete: "CASCADE" });
Notification.belongsTo(Report, { foreignKey: { allowNull: false }, onDelete: "CASCADE" });

Report.belongsToMany(User, { through: "reportSupport", as: "supporters" });
User.belongsToMany(Report, { through: "reportSupport", as: "supportedReports" });

// 10. 404 Middleware
app.use((req, res) => {
    res.status(404).render("error/404", {
        title: "Sayfa Bulunamadı",
        contentTitle: "404 - Sayfa Bulunamadı"
    });
});

// 11. Global hata yönetimi
app.use((err, req, res, next) => {
    if (typeof res.locals.isAuth === "undefined") {
        res.locals.isAuth = false;
        res.locals.userid = null;
        res.locals.fullname = null;
        res.locals.role = null;
        res.locals.departmentId = null;
        res.locals.isAdmin = false;
        res.locals.isStaff = false;
        res.locals.isCitizen = false;
        res.locals.site = config.site;
        res.locals.statuses = statuses;
        res.locals.unreadCount = 0;
        res.locals.visitorCount = 0;
        res.locals.onlineUsers = 0;
        res.locals.currentPath = req.path || "/";
    }

    if (err.code === "EBADCSRFTOKEN") {
        return res.status(403).render("error/403", {
            title: "Geçersiz İstek",
            contentTitle: "Form doğrulaması başarısız",
            message: "Form süresi doldu, sayfayı yenileyip tekrar deneyin."
        });
    }

    if (err.code === "LIMIT_FILE_SIZE") {
        if (req.session) {
            req.session.message = {
                text: "Dosya boyutu en fazla 5 MB olabilir.",
                class: "warning"
            };
        }
        return res.redirect(req.get("Referrer") || "/");
    }

    if (err.code === "INVALID_FILE_TYPE") {
        if (req.session) {
            req.session.message = {
                text: "Sadece JPG, PNG ve WEBP dosyaları yüklenebilir.",
                class: "warning"
            };
        }
        return res.redirect(req.get("Referrer") || "/");
    }

    console.log("Hata:", err);
    return res.status(500).render("error/500", {
        title: "Sunucu Hatası",
        contentTitle: "Beklenmeyen bir hata oluştu",
        err: err
    });
});

// 12. Veritabanı senkronizasyonu, oturum tablosu, örnek veriler ve sunucu başlangıcı
async function start() {
    try {
        await db.sync({ alter: true });
        await configSession.store.sync();
        await dummyData();
        app.listen(3000, () => {
            console.log("Sunucu 3000 portunda çalışıyor");
        });
    } catch (err) {
        console.log("Başlatma hatası:", err);
    }
}

start();
