const fs = require("fs");
const path = require("path");
const bcrypt = require("bcrypt");
const { Op } = require("sequelize");

const statuses = require("../helpers/statuses");
const slugField = require("../helpers/slugfield");
const db = require("../data/db");

const Report = require("../models/report");
const ReportHistory = require("../models/report-history");
const Category = require("../models/category");
const Neighborhood = require("../models/neighborhood");
const Department = require("../models/department");
const Announcement = require("../models/announcement");
const Gallery = require("../models/gallery");
const Notification = require("../models/notification");
const User = require("../models/user");
const Role = require("../models/role");

function deleteUploadedFile(imagePath) {
    // Seed görselleri paylaşılan örnek dosyalar olduğu için sadece uploads altındakiler silinir
    if (!imagePath || !imagePath.startsWith("uploads/")) {
        return;
    }
    const fullPath = path.join(__dirname, "..", "public", "images", imagePath);
    fs.unlink(fullPath, () => {});
}

async function makeUniqueSlug(Model, title, excludeId = null) {
    const base = slugField(title) || "kayit";
    let candidate = base;
    let counter = 2;

    // Aynı başlıklı kayıtlarda benzersiz SEO URL üretmek için sayaç eklenir
    while (true) {
        const where = { url: candidate };
        if (excludeId) {
            where.id = { [Op.ne]: excludeId };
        }
        const existing = await Model.findOne({ where: where, attributes: ["id"] });
        if (!existing) {
            return candidate;
        }
        candidate = base + "-" + counter;
        counter += 1;
    }
}

async function notifyReportRecipients(report, messageText) {
    const recipientIds = new Set();
    if (report.userId) {
        recipientIds.add(report.userId);
    }
    if (Array.isArray(report.supporters)) {
        for (const supporter of report.supporters) {
            recipientIds.add(supporter.id);
        }
    }

    if (recipientIds.size === 0) {
        return;
    }

    const rows = Array.from(recipientIds).map((userId) => ({
        userId: userId,
        reportId: report.id,
        message: messageText,
        isRead: false
    }));

    await Notification.bulkCreate(rows);
}

function toLocalDateKey(val) {
    if (typeof val === "string") {
        return val.slice(0, 10);
    }
    const y = val.getFullYear();
    const m = String(val.getMonth() + 1).padStart(2, "0");
    const d = String(val.getDate()).padStart(2, "0");
    return y + "-" + m + "-" + d;
}

exports.dashboard = async (req, res, next) => {
    try {
        const where = {};
        let departmentName = null;

        if (req.session.role === "staff") {
            where.departmentId = req.session.departmentId;
            const dept = await Department.findByPk(req.session.departmentId, {
                attributes: ["name"],
                raw: true
            });
            departmentName = dept ? dept.name : null;
        }

        const totalReports = await Report.count({ where: where });
        const openReports = await Report.count({
            where: {
                ...where,
                status: { [Op.in]: ["beklemede", "inceleniyor", "islemde"] }
            }
        });
        const resolvedReports = await Report.count({
            where: {
                ...where,
                status: "cozuldu"
            }
        });

        const resolvedRows = await Report.findAll({
            where: {
                ...where,
                status: "cozuldu",
                resolvedAt: { [Op.ne]: null }
            },
            attributes: ["createdAt", "resolvedAt"],
            raw: true
        });

        let avgResolutionHours = 0;
        if (resolvedRows.length > 0) {
            let totalHours = 0;
            for (const row of resolvedRows) {
                totalHours += (new Date(row.resolvedAt) - new Date(row.createdAt)) / (1000 * 60 * 60);
            }
            avgResolutionHours = Math.round(totalHours / resolvedRows.length);
        }

        // Bu gruplama sorgularında include kullanılmadığı için raw: true güvenlidir
        const statusRows = await Report.findAll({
            where: where,
            attributes: ["status", [db.fn("COUNT", db.col("id")), "count"]],
            group: ["status"],
            raw: true
        });
        const statusCountMap = {};
        for (const row of statusRows) {
            statusCountMap[row.status] = parseInt(row.count, 10);
        }

        const statusKeys = ["beklemede", "inceleniyor", "islemde", "cozuldu", "reddedildi"];
        const statusColors = ["#6B7680", "#0B4F8A", "#B26B00", "#1E7B4F", "#B42318"];
        const statusLabels = statusKeys.map((key) => statuses[key].label);
        const statusCounts = statusKeys.map((key) => statusCountMap[key] || 0);

        const categoryRows = await Report.findAll({
            where: where,
            attributes: ["categoryId", [db.fn("COUNT", db.col("id")), "count"]],
            group: ["categoryId"],
            raw: true
        });
        const categories = await Category.findAll({ attributes: ["id", "name"], raw: true });
        const catNameMap = {};
        for (const cat of categories) {
            catNameMap[cat.id] = cat.name;
        }
        const categoryItems = categoryRows
            .map((row) => ({
                name: catNameMap[row.categoryId] || "Diğer",
                count: parseInt(row.count, 10)
            }))
            .sort((a, b) => b.count - a.count);

        const startDate = new Date();
        startDate.setDate(startDate.getDate() - 29);
        startDate.setHours(0, 0, 0, 0);

        const dailyRows = await Report.findAll({
            where: {
                ...where,
                createdAt: { [Op.gte]: startDate }
            },
            attributes: [
                [db.fn("DATE", db.col("createdAt")), "day"],
                [db.fn("COUNT", db.col("id")), "count"]
            ],
            group: [db.fn("DATE", db.col("createdAt"))],
            raw: true
        });
        const dayCountMap = {};
        for (const row of dailyRows) {
            dayCountMap[toLocalDateKey(row.day)] = parseInt(row.count, 10);
        }

        const dailyLabels = [];
        const dailyCounts = [];
        for (let i = 0; i < 30; i++) {
            const current = new Date(startDate);
            current.setDate(startDate.getDate() + i);
            const key = toLocalDateKey(current);
            const label = String(current.getDate()).padStart(2, "0") + "." + String(current.getMonth() + 1).padStart(2, "0");
            dailyLabels.push(label);
            dailyCounts.push(dayCountMap[key] || 0);
        }

        const neighborhoodRows = await Report.findAll({
            where: where,
            attributes: ["neighborhoodId", [db.fn("COUNT", db.col("id")), "count"]],
            group: ["neighborhoodId"],
            order: [[db.fn("COUNT", db.col("id")), "DESC"]],
            limit: 5,
            raw: true
        });
        const neighborhoods = await Neighborhood.findAll({ attributes: ["id", "name"], raw: true });
        const nhNameMap = {};
        for (const nh of neighborhoods) {
            nhNameMap[nh.id] = nh.name;
        }
        const neighborhoodLabels = neighborhoodRows.map((row) => nhNameMap[row.neighborhoodId] || "Diğer");
        const neighborhoodCounts = neighborhoodRows.map((row) => parseInt(row.count, 10));

        const message = req.session.message || null;
        delete req.session.message;

        return res.render("admin/dashboard", {
            title: "Yönetim Paneli",
            contentTitle: "Pano",
            isAdminLayout: true,
            useCharts: true,
            departmentName: departmentName,
            summary: {
                totalReports: totalReports,
                openReports: openReports,
                resolvedReports: resolvedReports,
                avgResolutionHours: avgResolutionHours
            },
            chartData: {
                statusLabels: statusLabels,
                statusCounts: statusCounts,
                statusColors: statusColors,
                categoryLabels: categoryItems.map((item) => item.name),
                categoryCounts: categoryItems.map((item) => item.count),
                dailyLabels: dailyLabels,
                dailyCounts: dailyCounts,
                neighborhoodLabels: neighborhoodLabels,
                neighborhoodCounts: neighborhoodCounts
            },
            message: message
        });
    } catch (err) {
        return next(err);
    }
};

exports.listReport = async (req, res, next) => {
    try {
        const where = {};
        if (req.session.role === "staff") {
            where.departmentId = req.session.departmentId;
        }

        const reports = await Report.findAll({
            where: where,
            include: [
                { model: Category },
                { model: Neighborhood },
                { model: Department },
                { model: User, as: "supporters", attributes: ["id"] }
            ],
            order: [["createdAt", "DESC"]]
        });

        const message = req.session.message || null;
        delete req.session.message;

        return res.render("admin/list-report", {
            title: "Talepler",
            contentTitle: "Talep Yönetimi",
            isAdminLayout: true,
            useDataTables: true,
            reports: reports,
            message: message
        });
    } catch (err) {
        return next(err);
    }
};

exports.get_manageReport = async (req, res, next) => {
    try {
        const report = await Report.findByPk(req.params.id, {
            include: [
                { model: Category },
                { model: Neighborhood },
                { model: Department },
                { model: User, attributes: ["id", "fullname", "email", "phone"] },
                {
                    model: ReportHistory,
                    include: [
                        {
                            model: User,
                            attributes: ["id", "fullname"],
                            include: [{ model: Role, attributes: ["name", "title"] }]
                        }
                    ]
                },
                { model: User, as: "supporters", attributes: ["id"] }
            ],
            order: [[ReportHistory, "createdAt", "ASC"]]
        });

        if (!report) {
            return res.status(404).render("error/404", {
                title: "Sayfa Bulunamadı",
                contentTitle: "404 - Talep Bulunamadı"
            });
        }

        if (req.session.role === "staff" && report.departmentId !== req.session.departmentId) {
            return res.status(403).render("error/403", {
                title: "Yetkisiz Erişim",
                contentTitle: "Bu işlem için yetkiniz yok",
                message: "Sadece kendi biriminize ait talepleri yönetebilirsiniz."
            });
        }

        const departments = await Department.findAll({
            order: [["name", "ASC"]],
            raw: true
        });

        const message = req.session.message || null;
        delete req.session.message;

        const reportNo = "#" + String(report.id).padStart(5, "0");
        return res.render("admin/manage-report", {
            title: reportNo + " - Talep Yönetimi",
            contentTitle: reportNo + " - " + report.title,
            isAdminLayout: true,
            report: report,
            departments: departments,
            message: message
        });
    } catch (err) {
        return next(err);
    }
};

exports.post_updateReportStatus = async (req, res, next) => {
    const uploadedPath = req.file ? "uploads/" + req.file.filename : null;

    try {
        const report = await Report.findByPk(req.params.id, {
            include: [{ model: User, as: "supporters", attributes: ["id"] }]
        });

        if (!report) {
            deleteUploadedFile(uploadedPath);
            return res.status(404).render("error/404", {
                title: "Sayfa Bulunamadı",
                contentTitle: "404 - Talep Bulunamadı"
            });
        }

        if (req.session.role === "staff" && report.departmentId !== req.session.departmentId) {
            deleteUploadedFile(uploadedPath);
            return res.status(403).render("error/403", {
                title: "Yetkisiz Erişim",
                contentTitle: "Bu işlem için yetkiniz yok",
                message: "Sadece kendi biriminize ait talepleri yönetebilirsiniz."
            });
        }

        const status = req.body.status;
        const priority = req.body.priority;
        const note = req.body.note ? req.body.note.trim() : "";

        if (!statuses[status] || !["dusuk", "orta", "yuksek"].includes(priority)) {
            deleteUploadedFile(uploadedPath);
            req.session.message = {
                text: "Geçersiz durum veya öncelik seçimi.",
                class: "warning"
            };
            return res.redirect("/admin/talep/" + report.id);
        }

        if (status === "reddedildi" && !note) {
            deleteUploadedFile(uploadedPath);
            req.session.message = {
                text: "Reddedilen talepler için gerekçe notu yazılmalıdır.",
                class: "warning"
            };
            return res.redirect("/admin/talep/" + report.id);
        }

        if (status === "cozuldu") {
            report.resolvedAt = report.resolvedAt || new Date();
        }

        if (uploadedPath) {
            deleteUploadedFile(report.afterImage);
            report.afterImage = uploadedPath;
        }

        report.status = status;
        report.priority = priority;
        await report.save();

        await ReportHistory.create({
            reportId: report.id,
            userId: req.session.userid,
            status: status,
            note: note || null
        });

        const reportNo = "#" + String(report.id).padStart(5, "0");
        const messageText = reportNo + " numaralı \"" + report.title + "\" talebiniz " + statuses[status].label + ".";
        await notifyReportRecipients(report, messageText);

        req.session.message = {
            text: "Talep durumu güncellendi ve ilgili vatandaşlara bildirim gönderildi.",
            class: "success"
        };
        return res.redirect("/admin/talep/" + report.id);
    } catch (err) {
        deleteUploadedFile(uploadedPath);
        return next(err);
    }
};

exports.post_reassignReport = async (req, res, next) => {
    try {
        const report = await Report.findByPk(req.params.id, {
            include: [{ model: User, as: "supporters", attributes: ["id"] }]
        });

        if (!report) {
            return res.status(404).render("error/404", {
                title: "Sayfa Bulunamadı",
                contentTitle: "404 - Talep Bulunamadı"
            });
        }

        const deptId = parseInt(req.body.departmentId, 10);
        const dept = deptId ? await Department.findByPk(deptId) : null;

        if (!dept) {
            req.session.message = {
                text: "Geçerli bir birim seçilmedi.",
                class: "warning"
            };
            return res.redirect("/admin/talep/" + report.id);
        }

        if (report.departmentId === dept.id) {
            req.session.message = {
                text: "Talep zaten bu birimde bulunuyor.",
                class: "info"
            };
            return res.redirect("/admin/talep/" + report.id);
        }

        report.departmentId = dept.id;
        await report.save();

        await ReportHistory.create({
            reportId: report.id,
            userId: req.session.userid,
            status: report.status,
            note: "Talep " + dept.name + " birimine yönlendirildi."
        });

        const reportNo = "#" + String(report.id).padStart(5, "0");
        const messageText = reportNo + " numaralı \"" + report.title + "\" talebiniz " + dept.name + " birimine yönlendirildi.";
        await notifyReportRecipients(report, messageText);

        req.session.message = {
            text: "Talep " + dept.name + " birimine yönlendirildi.",
            class: "success"
        };
        return res.redirect("/admin/talep/" + report.id);
    } catch (err) {
        return next(err);
    }
};

exports.post_deleteReport = async (req, res, next) => {
    try {
        const report = await Report.findByPk(req.body.id);
        if (!report) {
            req.session.message = {
                text: "Silinecek talep bulunamadı.",
                class: "warning"
            };
            return res.redirect("/admin/talepler");
        }

        deleteUploadedFile(report.image);
        deleteUploadedFile(report.afterImage);

        await report.destroy();

        req.session.message = {
            text: "Talep silindi.",
            class: "success"
        };
        return res.redirect("/admin/talepler");
    } catch (err) {
        return next(err);
    }
};

exports.listAnc = async (req, res, next) => {
    try {
        const where = {};
        if (req.session.role === "staff") {
            where.userId = req.session.userid;
        }

        const announcements = await Announcement.findAll({
            where: where,
            include: [
                { model: Department },
                { model: User, attributes: ["id", "fullname"] }
            ],
            order: [["createdAt", "DESC"]]
        });

        const message = req.session.message || null;
        delete req.session.message;

        return res.render("admin/list-anc", {
            title: "Duyurular",
            contentTitle: "Duyuru Yönetimi",
            isAdminLayout: true,
            useDataTables: true,
            announcements: announcements,
            message: message
        });
    } catch (err) {
        return next(err);
    }
};

exports.get_addAnc = async (req, res, next) => {
    try {
        const departments = await Department.findAll({
            order: [["name", "ASC"]],
            raw: true
        });

        const message = req.session.message || null;
        delete req.session.message;

        return res.render("admin/add-anc", {
            title: "Duyuru Ekle",
            contentTitle: "Yeni Duyuru Ekle",
            isAdminLayout: true,
            useCkEditor: true,
            departments: departments,
            message: message
        });
    } catch (err) {
        return next(err);
    }
};

exports.post_addAnc = async (req, res, next) => {
    const uploadedPath = req.file ? "uploads/" + req.file.filename : null;
    const title = (req.body.title || "").trim();
    const exp = (req.body.explain || "").trim();
    const rawDeptId = parseInt(req.body.departmentId, 10);
    const departmentId = rawDeptId > 0 ? rawDeptId : null;
    const isactive = req.body.isActive === "on" || req.body.isActive === "true" || req.body.isActive === "1" || req.body.isactive === "on" || req.body.isactive === "true" || req.body.isactive === "1";

    const formData = {
        title: title,
        explain: exp,
        departmentId: departmentId || "",
        isactive: isactive
    };

    try {
        const departments = await Department.findAll({
            order: [["name", "ASC"]],
            raw: true
        });

        if (!title || !exp) {
            deleteUploadedFile(uploadedPath);
            return res.status(400).render("admin/add-anc", {
                title: "Duyuru Ekle",
                contentTitle: "Yeni Duyuru Ekle",
                isAdminLayout: true,
                useCkEditor: true,
                departments: departments,
                formData: formData,
                message: {
                    text: "Başlık ve açıklama alanları zorunludur.",
                    class: "warning"
                }
            });
        }

        if (departmentId) {
            const dept = await Department.findByPk(departmentId);
            if (!dept) {
                deleteUploadedFile(uploadedPath);
                return res.status(400).render("admin/add-anc", {
                    title: "Duyuru Ekle",
                    contentTitle: "Yeni Duyuru Ekle",
                    isAdminLayout: true,
                    useCkEditor: true,
                    departments: departments,
                    formData: formData,
                    message: {
                        text: "Seçilen birim bulunamadı.",
                        class: "warning"
                    }
                });
            }
        }

        const slug = await makeUniqueSlug(Announcement, title);

        await Announcement.create({
            title: title,
            exp: exp,
            image: uploadedPath,
            url: slug,
            isactive: isactive,
            departmentId: departmentId,
            userId: req.session.userid
        });

        req.session.message = {
            text: "Duyuru eklendi.",
            class: "success"
        };
        return res.redirect("/admin/list/anc");
    } catch (err) {
        deleteUploadedFile(uploadedPath);
        return next(err);
    }
};

exports.get_editAnc = async (req, res, next) => {
    try {
        const announcement = await Announcement.findByPk(req.params.id);
        if (!announcement) {
            return res.status(404).render("error/404", {
                title: "Sayfa Bulunamadı",
                contentTitle: "404 - Duyuru Bulunamadı"
            });
        }

        if (req.session.role === "staff" && announcement.userId !== req.session.userid) {
            return res.status(403).render("error/403", {
                title: "Yetkisiz Erişim",
                contentTitle: "Bu işlem için yetkiniz yok",
                message: "Sadece kendi eklediğiniz duyuruları düzenleyebilirsiniz."
            });
        }

        const departments = await Department.findAll({
            order: [["name", "ASC"]],
            raw: true
        });

        const message = req.session.message || null;
        delete req.session.message;

        return res.render("admin/edit-anc", {
            title: "Duyuru Düzenle",
            contentTitle: "Duyuru Düzenle",
            isAdminLayout: true,
            useCkEditor: true,
            announcement: announcement,
            departments: departments,
            message: message
        });
    } catch (err) {
        return next(err);
    }
};

exports.post_editAnc = async (req, res, next) => {
    const uploadedPath = req.file ? "uploads/" + req.file.filename : null;

    try {
        const announcement = await Announcement.findByPk(req.params.id);
        if (!announcement) {
            deleteUploadedFile(uploadedPath);
            return res.status(404).render("error/404", {
                title: "Sayfa Bulunamadı",
                contentTitle: "404 - Duyuru Bulunamadı"
            });
        }

        if (req.session.role === "staff" && announcement.userId !== req.session.userid) {
            deleteUploadedFile(uploadedPath);
            return res.status(403).render("error/403", {
                title: "Yetkisiz Erişim",
                contentTitle: "Bu işlem için yetkiniz yok",
                message: "Sadece kendi eklediğiniz duyuruları düzenleyebilirsiniz."
            });
        }

        const title = (req.body.title || "").trim();
        const exp = (req.body.explain || "").trim();
        const rawDeptId = parseInt(req.body.departmentId, 10);
        const departmentId = rawDeptId > 0 ? rawDeptId : null;
        const isactive = req.body.isActive === "on" || req.body.isActive === "true" || req.body.isActive === "1" || req.body.isactive === "on" || req.body.isactive === "true" || req.body.isactive === "1";

        const departments = await Department.findAll({
            order: [["name", "ASC"]],
            raw: true
        });

        if (!title || !exp) {
            deleteUploadedFile(uploadedPath);
            return res.status(400).render("admin/edit-anc", {
                title: "Duyuru Düzenle",
                contentTitle: "Duyuru Düzenle",
                isAdminLayout: true,
                useCkEditor: true,
                announcement: announcement,
                departments: departments,
                message: {
                    text: "Başlık ve açıklama alanları zorunludur.",
                    class: "warning"
                }
            });
        }

        if (departmentId) {
            const dept = await Department.findByPk(departmentId);
            if (!dept) {
                deleteUploadedFile(uploadedPath);
                return res.status(400).render("admin/edit-anc", {
                    title: "Duyuru Düzenle",
                    contentTitle: "Duyuru Düzenle",
                    isAdminLayout: true,
                    useCkEditor: true,
                    announcement: announcement,
                    departments: departments,
                    message: {
                        text: "Seçilen birim bulunamadı.",
                        class: "warning"
                    }
                });
            }
        }

        if (title !== announcement.title) {
            announcement.url = await makeUniqueSlug(Announcement, title, announcement.id);
        }

        if (uploadedPath) {
            deleteUploadedFile(announcement.image);
            announcement.image = uploadedPath;
        }

        announcement.title = title;
        announcement.exp = exp;
        announcement.departmentId = departmentId;
        announcement.isactive = isactive;
        await announcement.save();

        req.session.message = {
            text: "Duyuru güncellendi.",
            class: "success"
        };
        return res.redirect("/admin/list/anc");
    } catch (err) {
        deleteUploadedFile(uploadedPath);
        return next(err);
    }
};

exports.post_deleteAnc = async (req, res, next) => {
    try {
        const announcement = await Announcement.findByPk(req.body.id);
        if (!announcement) {
            req.session.message = {
                text: "Silinecek duyuru bulunamadı.",
                class: "warning"
            };
            return res.redirect("/admin/list/anc");
        }

        if (req.session.role === "staff" && announcement.userId !== req.session.userid) {
            return res.status(403).render("error/403", {
                title: "Yetkisiz Erişim",
                contentTitle: "Bu işlem için yetkiniz yok",
                message: "Sadece kendi eklediğiniz duyuruları silebilirsiniz."
            });
        }

        deleteUploadedFile(announcement.image);
        await announcement.destroy();

        req.session.message = {
            text: "Duyuru silindi.",
            class: "success"
        };
        return res.redirect("/admin/list/anc");
    } catch (err) {
        return next(err);
    }
};

exports.listCategory = async (req, res, next) => {
    try {
        const categories = await Category.findAll({
            include: [{ model: Department }],
            order: [["name", "ASC"]]
        });

        const message = req.session.message || null;
        delete req.session.message;

        return res.render("admin/list-category", {
            title: "Kategoriler",
            contentTitle: "Kategori Yönetimi",
            isAdminLayout: true,
            useDataTables: true,
            categories: categories,
            message: message
        });
    } catch (err) {
        return next(err);
    }
};

exports.get_addCategory = async (req, res, next) => {
    try {
        const departments = await Department.findAll({
            order: [["name", "ASC"]],
            raw: true
        });

        const message = req.session.message || null;
        delete req.session.message;

        return res.render("admin/add-category", {
            title: "Kategori Ekle",
            contentTitle: "Yeni Kategori Ekle",
            isAdminLayout: true,
            departments: departments,
            message: message
        });
    } catch (err) {
        return next(err);
    }
};

exports.post_addCategory = async (req, res, next) => {
    const name = (req.body.name || "").trim();
    const departmentId = parseInt(req.body.departmentId, 10);
    const defaultPriority = req.body.defaultPriority || "orta";

    const formData = {
        name: name,
        departmentId: departmentId || "",
        defaultPriority: defaultPriority
    };

    try {
        const departments = await Department.findAll({
            order: [["name", "ASC"]],
            raw: true
        });

        if (!name || !departmentId || !["dusuk", "orta", "yuksek"].includes(defaultPriority)) {
            return res.status(400).render("admin/add-category", {
                title: "Kategori Ekle",
                contentTitle: "Yeni Kategori Ekle",
                isAdminLayout: true,
                departments: departments,
                formData: formData,
                message: {
                    text: "Kategori adı, birim ve varsayılan öncelik alanlarını kontrol edin.",
                    class: "warning"
                }
            });
        }

        const dept = await Department.findByPk(departmentId);
        if (!dept) {
            return res.status(400).render("admin/add-category", {
                title: "Kategori Ekle",
                contentTitle: "Yeni Kategori Ekle",
                isAdminLayout: true,
                departments: departments,
                formData: formData,
                message: {
                    text: "Seçilen birim bulunamadı.",
                    class: "warning"
                }
            });
        }

        const slug = await makeUniqueSlug(Category, name);

        await Category.create({
            name: name,
            url: slug,
            departmentId: dept.id,
            defaultPriority: defaultPriority
        });

        req.session.message = {
            text: "Kategori eklendi.",
            class: "success"
        };
        return res.redirect("/admin/list/category");
    } catch (err) {
        return next(err);
    }
};

exports.get_editCategory = async (req, res, next) => {
    try {
        const category = await Category.findByPk(req.params.id);
        if (!category) {
            return res.status(404).render("error/404", {
                title: "Sayfa Bulunamadı",
                contentTitle: "404 - Kategori Bulunamadı"
            });
        }

        const departments = await Department.findAll({
            order: [["name", "ASC"]],
            raw: true
        });

        const message = req.session.message || null;
        delete req.session.message;

        return res.render("admin/edit-category", {
            title: "Kategori Düzenle",
            contentTitle: "Kategori Düzenle",
            isAdminLayout: true,
            category: category,
            departments: departments,
            message: message
        });
    } catch (err) {
        return next(err);
    }
};

exports.post_editCategory = async (req, res, next) => {
    try {
        const category = await Category.findByPk(req.params.id);
        if (!category) {
            return res.status(404).render("error/404", {
                title: "Sayfa Bulunamadı",
                contentTitle: "404 - Kategori Bulunamadı"
            });
        }

        const name = (req.body.name || "").trim();
        const departmentId = parseInt(req.body.departmentId, 10);
        const defaultPriority = req.body.defaultPriority || "orta";

        const departments = await Department.findAll({
            order: [["name", "ASC"]],
            raw: true
        });

        if (!name || !departmentId || !["dusuk", "orta", "yuksek"].includes(defaultPriority)) {
            return res.status(400).render("admin/edit-category", {
                title: "Kategori Düzenle",
                contentTitle: "Kategori Düzenle",
                isAdminLayout: true,
                category: category,
                departments: departments,
                message: {
                    text: "Kategori adı, birim ve varsayılan öncelik alanlarını kontrol edin.",
                    class: "warning"
                }
            });
        }

        const dept = await Department.findByPk(departmentId);
        if (!dept) {
            return res.status(400).render("admin/edit-category", {
                title: "Kategori Düzenle",
                contentTitle: "Kategori Düzenle",
                isAdminLayout: true,
                category: category,
                departments: departments,
                message: {
                    text: "Seçilen birim bulunamadı.",
                    class: "warning"
                }
            });
        }

        if (name !== category.name) {
            category.url = await makeUniqueSlug(Category, name, category.id);
        }

        category.name = name;
        category.departmentId = dept.id;
        category.defaultPriority = defaultPriority;
        await category.save();

        req.session.message = {
            text: "Kategori güncellendi.",
            class: "success"
        };
        return res.redirect("/admin/list/category");
    } catch (err) {
        return next(err);
    }
};

exports.post_deleteCategory = async (req, res, next) => {
    try {
        const category = await Category.findByPk(req.body.id);
        if (!category) {
            req.session.message = {
                text: "Silinecek kategori bulunamadı.",
                class: "warning"
            };
            return res.redirect("/admin/list/category");
        }

        await category.destroy();

        req.session.message = {
            text: "Kategori silindi.",
            class: "success"
        };
        return res.redirect("/admin/list/category");
    } catch (err) {
        if (err.name === "SequelizeForeignKeyConstraintError") {
            req.session.message = {
                text: "Bu kategoriye bağlı talepler var, önce onları taşıyın.",
                class: "warning"
            };
            return res.redirect("/admin/list/category");
        }
        return next(err);
    }
};

exports.listDepartment = async (req, res, next) => {
    try {
        const departments = await Department.findAll({
            order: [["name", "ASC"]],
            raw: true
        });

        const message = req.session.message || null;
        delete req.session.message;

        return res.render("admin/list-department", {
            title: "Birimler",
            contentTitle: "Birim Yönetimi",
            isAdminLayout: true,
            useDataTables: true,
            departments: departments,
            message: message
        });
    } catch (err) {
        return next(err);
    }
};

exports.get_addDepartment = (req, res) => {
    const message = req.session.message || null;
    delete req.session.message;

    return res.render("admin/add-department", {
        title: "Birim Ekle",
        contentTitle: "Yeni Birim Ekle",
        isAdminLayout: true,
        message: message
    });
};

exports.post_addDepartment = async (req, res, next) => {
    const name = (req.body.name || "").trim();
    const description = (req.body.description || "").trim();

    if (!name) {
        return res.status(400).render("admin/add-department", {
            title: "Birim Ekle",
            contentTitle: "Yeni Birim Ekle",
            isAdminLayout: true,
            formData: { name: name, description: description },
            message: {
                text: "Birim adı zorunludur.",
                class: "warning"
            }
        });
    }

    try {
        await Department.create({
            name: name,
            description: description || null
        });

        req.session.message = {
            text: "Birim eklendi.",
            class: "success"
        };
        return res.redirect("/admin/list/department");
    } catch (err) {
        return next(err);
    }
};

exports.get_editDepartment = async (req, res, next) => {
    try {
        const department = await Department.findByPk(req.params.id);
        if (!department) {
            return res.status(404).render("error/404", {
                title: "Sayfa Bulunamadı",
                contentTitle: "404 - Birim Bulunamadı"
            });
        }

        const message = req.session.message || null;
        delete req.session.message;

        return res.render("admin/edit-department", {
            title: "Birim Düzenle",
            contentTitle: "Birim Düzenle",
            isAdminLayout: true,
            department: department,
            message: message
        });
    } catch (err) {
        return next(err);
    }
};

exports.post_editDepartment = async (req, res, next) => {
    try {
        const department = await Department.findByPk(req.params.id);
        if (!department) {
            return res.status(404).render("error/404", {
                title: "Sayfa Bulunamadı",
                contentTitle: "404 - Birim Bulunamadı"
            });
        }

        const name = (req.body.name || "").trim();
        const description = (req.body.description || "").trim();

        if (!name) {
            return res.status(400).render("admin/edit-department", {
                title: "Birim Düzenle",
                contentTitle: "Birim Düzenle",
                isAdminLayout: true,
                department: department,
                message: {
                    text: "Birim adı zorunludur.",
                    class: "warning"
                }
            });
        }

        department.name = name;
        department.description = description || null;
        await department.save();

        req.session.message = {
            text: "Birim güncellendi.",
            class: "success"
        };
        return res.redirect("/admin/list/department");
    } catch (err) {
        return next(err);
    }
};

exports.post_deleteDepartment = async (req, res, next) => {
    try {
        const department = await Department.findByPk(req.body.id);
        if (!department) {
            req.session.message = {
                text: "Silinecek birim bulunamadı.",
                class: "warning"
            };
            return res.redirect("/admin/list/department");
        }

        await department.destroy();

        req.session.message = {
            text: "Birim silindi.",
            class: "success"
        };
        return res.redirect("/admin/list/department");
    } catch (err) {
        if (err.name === "SequelizeForeignKeyConstraintError") {
            req.session.message = {
                text: "Bu birime bağlı kategori veya talepler var, önce onları taşıyın.",
                class: "warning"
            };
            return res.redirect("/admin/list/department");
        }
        return next(err);
    }
};

exports.listUser = async (req, res, next) => {
    try {
        const users = await User.findAll({
            include: [
                { model: Role },
                { model: Department }
            ],
            order: [["createdAt", "DESC"]]
        });

        const message = req.session.message || null;
        delete req.session.message;

        return res.render("admin/list-user", {
            title: "Kullanıcılar",
            contentTitle: "Kullanıcı Yönetimi",
            isAdminLayout: true,
            useDataTables: true,
            users: users,
            message: message
        });
    } catch (err) {
        return next(err);
    }
};

exports.get_addUser = async (req, res, next) => {
    try {
        const roles = await Role.findAll({ order: [["id", "ASC"]], raw: true });
        const departments = await Department.findAll({ order: [["name", "ASC"]], raw: true });

        const message = req.session.message || null;
        delete req.session.message;

        return res.render("admin/add-user", {
            title: "Kullanıcı Ekle",
            contentTitle: "Yeni Kullanıcı Ekle",
            isAdminLayout: true,
            useValidation: true,
            roles: roles,
            departments: departments,
            message: message
        });
    } catch (err) {
        return next(err);
    }
};

exports.post_addUser = async (req, res, next) => {
    const fullname = (req.body.fullname || "").trim();
    const email = (req.body.email || "").trim().toLowerCase();
    const phone = (req.body.phone || "").trim();
    const password = req.body.password || "";
    const roleId = parseInt(req.body.roleId, 10);
    const rawDeptId = parseInt(req.body.departmentId, 10);

    const formData = {
        fullname: fullname,
        email: email,
        phone: phone,
        roleId: roleId || "",
        departmentId: rawDeptId || ""
    };

    try {
        const roles = await Role.findAll({ order: [["id", "ASC"]], raw: true });
        const departments = await Department.findAll({ order: [["name", "ASC"]], raw: true });

        if (!fullname || !email || !password || !roleId) {
            return res.status(400).render("admin/add-user", {
                title: "Kullanıcı Ekle",
                contentTitle: "Yeni Kullanıcı Ekle",
                isAdminLayout: true,
                useValidation: true,
                roles: roles,
                departments: departments,
                formData: formData,
                message: {
                    text: "Ad soyad, e-posta, şifre ve rol alanları zorunludur.",
                    class: "warning"
                }
            });
        }

        if (password.length < 6) {
            return res.status(400).render("admin/add-user", {
                title: "Kullanıcı Ekle",
                contentTitle: "Yeni Kullanıcı Ekle",
                isAdminLayout: true,
                useValidation: true,
                roles: roles,
                departments: departments,
                formData: formData,
                message: {
                    text: "Şifre en az 6 karakter olmalıdır.",
                    class: "warning"
                }
            });
        }

        const existingUser = await User.findOne({ where: { email: email } });
        if (existingUser) {
            return res.status(400).render("admin/add-user", {
                title: "Kullanıcı Ekle",
                contentTitle: "Yeni Kullanıcı Ekle",
                isAdminLayout: true,
                useValidation: true,
                roles: roles,
                departments: departments,
                formData: formData,
                message: {
                    text: "Bu e-posta adresi zaten kullanımda.",
                    class: "warning"
                }
            });
        }

        const role = await Role.findByPk(roleId);
        if (!role) {
            return res.status(400).render("admin/add-user", {
                title: "Kullanıcı Ekle",
                contentTitle: "Yeni Kullanıcı Ekle",
                isAdminLayout: true,
                useValidation: true,
                roles: roles,
                departments: departments,
                formData: formData,
                message: {
                    text: "Seçilen rol geçersiz.",
                    class: "warning"
                }
            });
        }

        let departmentId = null;
        if (role.name === "staff" && rawDeptId > 0) {
            const dept = await Department.findByPk(rawDeptId);
            departmentId = dept ? dept.id : null;
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        await User.create({
            fullname: fullname,
            email: email,
            phone: phone || null,
            password: hashedPassword,
            roleId: role.id,
            departmentId: departmentId
        });

        req.session.message = {
            text: "Kullanıcı eklendi.",
            class: "success"
        };
        return res.redirect("/admin/list/user");
    } catch (err) {
        if (err.name === "SequelizeValidationError" || err.name === "SequelizeUniqueConstraintError") {
            const roles = await Role.findAll({ order: [["id", "ASC"]], raw: true });
            const departments = await Department.findAll({ order: [["name", "ASC"]], raw: true });
            return res.status(400).render("admin/add-user", {
                title: "Kullanıcı Ekle",
                contentTitle: "Yeni Kullanıcı Ekle",
                isAdminLayout: true,
                useValidation: true,
                roles: roles,
                departments: departments,
                formData: formData,
                message: {
                    text: "Bilgilerinizi kontrol edip tekrar deneyin.",
                    class: "warning"
                }
            });
        }
        return next(err);
    }
};

exports.get_editUser = async (req, res, next) => {
    try {
        const editUser = await User.findByPk(req.params.id, {
            include: [
                { model: Role },
                { model: Department }
            ]
        });

        if (!editUser) {
            return res.status(404).render("error/404", {
                title: "Sayfa Bulunamadı",
                contentTitle: "404 - Kullanıcı Bulunamadı"
            });
        }

        const roles = await Role.findAll({ order: [["id", "ASC"]], raw: true });
        const departments = await Department.findAll({ order: [["name", "ASC"]], raw: true });

        const message = req.session.message || null;
        delete req.session.message;

        return res.render("admin/edit-user", {
            title: "Kullanıcı Düzenle",
            contentTitle: "Kullanıcı Düzenle",
            isAdminLayout: true,
            useValidation: true,
            editUser: editUser,
            roles: roles,
            departments: departments,
            message: message
        });
    } catch (err) {
        return next(err);
    }
};

exports.post_editUser = async (req, res, next) => {
    try {
        const editUser = await User.findByPk(req.params.id, {
            include: [
                { model: Role },
                { model: Department }
            ]
        });

        if (!editUser) {
            return res.status(404).render("error/404", {
                title: "Sayfa Bulunamadı",
                contentTitle: "404 - Kullanıcı Bulunamadı"
            });
        }

        const fullname = (req.body.fullname || "").trim();
        const email = (req.body.email || "").trim().toLowerCase();
        const phone = (req.body.phone || "").trim();
        const password = req.body.password || "";
        const roleId = parseInt(req.body.roleId, 10);
        const rawDeptId = parseInt(req.body.departmentId, 10);

        const roles = await Role.findAll({ order: [["id", "ASC"]], raw: true });
        const departments = await Department.findAll({ order: [["name", "ASC"]], raw: true });

        if (!fullname || !email || !roleId) {
            return res.status(400).render("admin/edit-user", {
                title: "Kullanıcı Düzenle",
                contentTitle: "Kullanıcı Düzenle",
                isAdminLayout: true,
                useValidation: true,
                editUser: editUser,
                roles: roles,
                departments: departments,
                message: {
                    text: "Ad soyad, e-posta ve rol alanları zorunludur.",
                    class: "warning"
                }
            });
        }

        if (password && password.length < 6) {
            return res.status(400).render("admin/edit-user", {
                title: "Kullanıcı Düzenle",
                contentTitle: "Kullanıcı Düzenle",
                isAdminLayout: true,
                useValidation: true,
                editUser: editUser,
                roles: roles,
                departments: departments,
                message: {
                    text: "Yeni şifre en az 6 karakter olmalıdır.",
                    class: "warning"
                }
            });
        }

        const existingUser = await User.findOne({
            where: {
                email: email,
                id: { [Op.ne]: editUser.id }
            }
        });
        if (existingUser) {
            return res.status(400).render("admin/edit-user", {
                title: "Kullanıcı Düzenle",
                contentTitle: "Kullanıcı Düzenle",
                isAdminLayout: true,
                useValidation: true,
                editUser: editUser,
                roles: roles,
                departments: departments,
                message: {
                    text: "Bu e-posta adresi başka bir kullanıcıda kayıtlı.",
                    class: "warning"
                }
            });
        }

        const role = await Role.findByPk(roleId);
        if (!role) {
            return res.status(400).render("admin/edit-user", {
                title: "Kullanıcı Düzenle",
                contentTitle: "Kullanıcı Düzenle",
                isAdminLayout: true,
                useValidation: true,
                editUser: editUser,
                roles: roles,
                departments: departments,
                message: {
                    text: "Seçilen rol geçersiz.",
                    class: "warning"
                }
            });
        }

        let departmentId = null;
        if (role.name === "staff" && rawDeptId > 0) {
            const dept = await Department.findByPk(rawDeptId);
            departmentId = dept ? dept.id : null;
        }

        editUser.fullname = fullname;
        editUser.email = email;
        editUser.phone = phone || null;
        editUser.roleId = role.id;
        editUser.departmentId = departmentId;
        if (password) {
            editUser.password = await bcrypt.hash(password, 10);
        }

        await editUser.save();

        req.session.message = {
            text: "Kullanıcı güncellendi.",
            class: "success"
        };
        return res.redirect("/admin/list/user");
    } catch (err) {
        return next(err);
    }
};

exports.post_deleteUser = async (req, res, next) => {
    try {
        const userId = parseInt(req.body.id, 10);
        if (userId === req.session.userid) {
            req.session.message = {
                text: "Kendi yönetici hesabınızı silemezsiniz.",
                class: "warning"
            };
            return res.redirect("/admin/list/user");
        }

        const user = await User.findByPk(userId);
        if (!user) {
            req.session.message = {
                text: "Silinecek kullanıcı bulunamadı.",
                class: "warning"
            };
            return res.redirect("/admin/list/user");
        }

        await user.destroy();

        req.session.message = {
            text: "Kullanıcı silindi.",
            class: "success"
        };
        return res.redirect("/admin/list/user");
    } catch (err) {
        if (err.name === "SequelizeForeignKeyConstraintError") {
            req.session.message = {
                text: "Bu kullanıcıya bağlı kayıtlar bulunduğu için silinemiyor.",
                class: "warning"
            };
            return res.redirect("/admin/list/user");
        }
        return next(err);
    }
};

exports.listGallery = async (req, res, next) => {
    try {
        const where = {};
        if (req.session.role === "staff") {
            where.userId = req.session.userid;
        }

        const items = await Gallery.findAll({
            where: where,
            include: [{ model: User, attributes: ["id", "fullname"] }],
            order: [["createdAt", "DESC"]]
        });

        const message = req.session.message || null;
        delete req.session.message;

        return res.render("admin/list-gallery", {
            title: "Galeri",
            contentTitle: "Galeri Yönetimi",
            isAdminLayout: true,
            useDataTables: true,
            items: items,
            message: message
        });
    } catch (err) {
        return next(err);
    }
};

exports.get_addGallery = (req, res) => {
    const message = req.session.message || null;
    delete req.session.message;

    return res.render("admin/add-gallery", {
        title: "Galeri Öğesi Ekle",
        contentTitle: "Yeni Galeri Fotoğrafı Ekle",
        isAdminLayout: true,
        message: message
    });
};

exports.post_addGallery = async (req, res, next) => {
    const uploadedPath = req.file ? "uploads/" + req.file.filename : null;
    const title = (req.body.title || "").trim();
    const description = (req.body.description || "").trim();
    const rawActive = req.body.isActive || req.body.isactive;
    const isactive = rawActive === "on" || rawActive === "true" || rawActive === "1";

    const formData = {
        title: title,
        description: description,
        isactive: isactive
    };

    if (!title || !uploadedPath) {
        deleteUploadedFile(uploadedPath);
        return res.status(400).render("admin/add-gallery", {
            title: "Galeri Öğesi Ekle",
            contentTitle: "Yeni Galeri Fotoğrafı Ekle",
            isAdminLayout: true,
            formData: formData,
            message: {
                text: "Başlık ve fotoğraf seçimi zorunludur.",
                class: "warning"
            }
        });
    }

    try {
        const slug = await makeUniqueSlug(Gallery, title);

        await Gallery.create({
            title: title,
            description: description || null,
            image: uploadedPath,
            url: slug,
            isactive: isactive,
            userId: req.session.userid
        });

        req.session.message = {
            text: "Galeri öğesi eklendi.",
            class: "success"
        };
        return res.redirect("/admin/list/gallery");
    } catch (err) {
        deleteUploadedFile(uploadedPath);
        return next(err);
    }
};

exports.get_editGallery = async (req, res, next) => {
    try {
        const item = await Gallery.findByPk(req.params.id);
        if (!item) {
            return res.status(404).render("error/404", {
                title: "Sayfa Bulunamadı",
                contentTitle: "404 - Galeri Öğesi Bulunamadı"
            });
        }

        if (req.session.role === "staff" && item.userId !== req.session.userid) {
            return res.status(403).render("error/403", {
                title: "Yetkisiz Erişim",
                contentTitle: "Bu işlem için yetkiniz yok",
                message: "Sadece kendi eklediğiniz galeri öğelerini düzenleyebilirsiniz."
            });
        }

        const message = req.session.message || null;
        delete req.session.message;

        return res.render("admin/edit-gallery", {
            title: "Galeri Öğesi Düzenle",
            contentTitle: "Galeri Fotoğrafını Düzenle",
            isAdminLayout: true,
            item: item,
            message: message
        });
    } catch (err) {
        return next(err);
    }
};

exports.post_editGallery = async (req, res, next) => {
    const uploadedPath = req.file ? "uploads/" + req.file.filename : null;

    try {
        const item = await Gallery.findByPk(req.params.id);
        if (!item) {
            deleteUploadedFile(uploadedPath);
            return res.status(404).render("error/404", {
                title: "Sayfa Bulunamadı",
                contentTitle: "404 - Galeri Öğesi Bulunamadı"
            });
        }

        if (req.session.role === "staff" && item.userId !== req.session.userid) {
            deleteUploadedFile(uploadedPath);
            return res.status(403).render("error/403", {
                title: "Yetkisiz Erişim",
                contentTitle: "Bu işlem için yetkiniz yok",
                message: "Sadece kendi eklediğiniz galeri öğelerini düzenleyebilirsiniz."
            });
        }

        const title = (req.body.title || "").trim();
        const description = (req.body.description || "").trim();
        const rawActive = req.body.isActive || req.body.isactive;
        const isactive = rawActive === "on" || rawActive === "true" || rawActive === "1";

        if (!title) {
            deleteUploadedFile(uploadedPath);
            return res.status(400).render("admin/edit-gallery", {
                title: "Galeri Öğesi Düzenle",
                contentTitle: "Galeri Fotoğrafını Düzenle",
                isAdminLayout: true,
                item: item,
                message: {
                    text: "Başlık alanı zorunludur.",
                    class: "warning"
                }
            });
        }

        if (title !== item.title) {
            item.url = await makeUniqueSlug(Gallery, title, item.id);
        }

        if (uploadedPath) {
            deleteUploadedFile(item.image);
            item.image = uploadedPath;
        }

        item.title = title;
        item.description = description || null;
        item.isactive = isactive;
        await item.save();

        req.session.message = {
            text: "Galeri öğesi güncellendi.",
            class: "success"
        };
        return res.redirect("/admin/list/gallery");
    } catch (err) {
        deleteUploadedFile(uploadedPath);
        return next(err);
    }
};

exports.post_deleteGallery = async (req, res, next) => {
    try {
        const item = await Gallery.findByPk(req.body.id);
        if (!item) {
            req.session.message = {
                text: "Silinecek galeri öğesi bulunamadı.",
                class: "warning"
            };
            return res.redirect("/admin/list/gallery");
        }

        if (req.session.role === "staff" && item.userId !== req.session.userid) {
            return res.status(403).render("error/403", {
                title: "Yetkisiz Erişim",
                contentTitle: "Bu işlem için yetkiniz yok",
                message: "Sadece kendi eklediğiniz galeri öğelerini silebilirsiniz."
            });
        }

        deleteUploadedFile(item.image);
        await item.destroy();

        req.session.message = {
            text: "Galeri öğesi silindi.",
            class: "success"
        };
        return res.redirect("/admin/list/gallery");
    } catch (err) {
        return next(err);
    }
};
