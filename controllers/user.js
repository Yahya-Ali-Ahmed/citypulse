const fs = require("fs");
const path = require("path");
const { Op } = require("sequelize");

const slugField = require("../helpers/slugfield");
const statuses = require("../helpers/statuses");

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

function removeUploadedFile(file) {
    if (!file || !file.filename) {
        return;
    }
    const filePath = path.join(__dirname, "..", "public", "images", "uploads", file.filename);
    fs.unlink(filePath, () => {});
}

async function renderReportList(req, res, next, activeCategory) {
    try {
        const selectedNeighborhood = (req.query.mahalle || "").trim();
        const selectedStatus = (req.query.durum || "").trim();
        const pageSize = 9;
        const rawPage = parseInt(req.query.sayfa, 10);
        const currentPage = rawPage > 0 ? rawPage : 1;

        const where = {};
        if (activeCategory) {
            where.categoryId = activeCategory.id;
        }
        if (selectedNeighborhood) {
            const neighborhoodId = parseInt(selectedNeighborhood, 10);
            if (!isNaN(neighborhoodId)) {
                where.neighborhoodId = neighborhoodId;
            }
        }
        if (selectedStatus && statuses[selectedStatus]) {
            where.status = selectedStatus;
        }

        // belongsToMany include edildiğinde toplam sayının destekçi sayısıyla şişmemesi için distinct şarttır
        const { count, rows } = await Report.findAndCountAll({
            where: where,
            include: [
                { model: Category },
                { model: Neighborhood },
                { model: User, as: "supporters", attributes: ["id"] }
            ],
            distinct: true,
            limit: pageSize,
            offset: (currentPage - 1) * pageSize,
            order: [["createdAt", "DESC"]]
        });

        const categories = await Category.findAll({ order: [["name", "ASC"]] });
        const neighborhoods = await Neighborhood.findAll({ order: [["name", "ASC"]] });

        const params = new URLSearchParams();
        if (selectedNeighborhood) {
            params.set("mahalle", selectedNeighborhood);
        }
        if (selectedStatus && statuses[selectedStatus]) {
            params.set("durum", selectedStatus);
        }

        const totalPages = Math.ceil(count / pageSize);
        const message = req.session.message || null;
        delete req.session.message;

        const pageTitle = activeCategory ? activeCategory.name + " Talepleri" : "Talepler";

        return res.render("user/reports", {
            title: pageTitle,
            contentTitle: pageTitle,
            reports: rows,
            categories: categories,
            neighborhoods: neighborhoods,
            activeCategory: activeCategory,
            selectedNeighborhood: selectedNeighborhood,
            selectedStatus: statuses[selectedStatus] ? selectedStatus : "",
            currentPage: currentPage,
            totalPages: totalPages,
            totalCount: count,
            paginationQuery: params.toString(),
            message: message
        });
    } catch (err) {
        return next(err);
    }
}

exports.index = async (req, res, next) => {
    try {
        const movements = await ReportHistory.findAll({
            include: [
                {
                    model: Report,
                    attributes: ["id", "title", "url"],
                    include: [{ model: Category, attributes: ["name"] }]
                }
            ],
            order: [["createdAt", "DESC"]],
            limit: 6
        });
        const recentMovements = movements.filter((item) => item.report);

        const openCount = await Report.count({
            where: {
                status: { [Op.in]: ["beklemede", "inceleniyor", "islemde"] }
            }
        });

        const startOfMonth = new Date();
        startOfMonth.setDate(1);
        startOfMonth.setHours(0, 0, 0, 0);

        const resolvedThisMonth = await Report.count({
            where: {
                status: "cozuldu",
                resolvedAt: { [Op.gte]: startOfMonth }
            }
        });

        const resolvedRows = await Report.findAll({
            where: {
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

        const announcements = await Announcement.findAll({
            where: { isactive: true },
            include: [{ model: Department, attributes: ["id", "name"] }],
            order: [["createdAt", "DESC"]],
            limit: 3
        });

        const resolvedShowcase = await Report.findAll({
            where: {
                status: "cozuldu",
                image: { [Op.ne]: null },
                afterImage: { [Op.ne]: null }
            },
            include: [
                { model: Category, attributes: ["name"] },
                { model: Neighborhood, attributes: ["name"] }
            ],
            order: [["resolvedAt", "DESC"]],
            limit: 2
        });

        const message = req.session.message || null;
        delete req.session.message;

        return res.render("user/index", {
            title: "Ana Sayfa",
            contentTitle: "Şehirdeki Sorunları Birlikte Çözelim",
            recentMovements: recentMovements,
            stats: {
                openCount: openCount,
                resolvedThisMonth: resolvedThisMonth,
                avgResolutionHours: avgResolutionHours
            },
            announcements: announcements,
            resolvedShowcase: resolvedShowcase,
            message: message
        });
    } catch (err) {
        return next(err);
    }
};

exports.sitemap = async (req, res, next) => {
    try {
        const categories = await Category.findAll({
            attributes: ["id", "name", "url"],
            order: [["name", "ASC"]],
            raw: true
        });

        const announcements = await Announcement.findAll({
            where: { isactive: true },
            attributes: ["id", "title", "url"],
            order: [["createdAt", "DESC"]],
            limit: 10,
            raw: true
        });

        return res.render("user/sitemap", {
            title: "Site Haritası",
            contentTitle: "Site haritası",
            categories: categories,
            announcements: announcements
        });
    } catch (err) {
        return next(err);
    }
};

exports.reports = (req, res, next) => {
    return renderReportList(req, res, next, null);
};

exports.reportsByCategory = async (req, res, next) => {
    try {
        const category = await Category.findOne({ where: { url: req.params.slug } });
        if (!category) {
            return res.status(404).render("error/404", {
                title: "Sayfa Bulunamadı",
                contentTitle: "404 - Kategori Bulunamadı"
            });
        }
        return renderReportList(req, res, next, category);
    } catch (err) {
        return next(err);
    }
};

exports.get_createReport = async (req, res, next) => {
    if (req.session.role !== "citizen") {
        return res.status(403).render("error/403", {
            title: "Yetkisiz Erişim",
            contentTitle: "Bu işlem için yetkiniz yok",
            message: "Talep oluşturma işlemi sadece vatandaş hesapları içindir."
        });
    }

    try {
        const categories = await Category.findAll({ order: [["name", "ASC"]] });
        const neighborhoods = await Neighborhood.findAll({ order: [["name", "ASC"]] });
        const message = req.session.message || null;
        delete req.session.message;

        const categoryId = parseInt(req.query.categoryId, 10);
        const neighborhoodId = parseInt(req.query.neighborhoodId, 10);

        if (!categoryId || !neighborhoodId) {
            return res.render("user/report-create", {
                title: "Sorun Bildir",
                contentTitle: "Yeni Talep Oluştur",
                step: 1,
                categories: categories,
                neighborhoods: neighborhoods,
                selectedCategory: null,
                selectedNeighborhood: null,
                similarReports: [],
                message: message
            });
        }

        const selectedCategory = await Category.findByPk(categoryId);
        const selectedNeighborhood = await Neighborhood.findByPk(neighborhoodId);

        if (!selectedCategory || !selectedNeighborhood) {
            return res.render("user/report-create", {
                title: "Sorun Bildir",
                contentTitle: "Yeni Talep Oluştur",
                step: 1,
                categories: categories,
                neighborhoods: neighborhoods,
                selectedCategory: null,
                selectedNeighborhood: null,
                similarReports: [],
                message: {
                    text: "Geçerli bir kategori ve mahalle seçin.",
                    class: "warning"
                }
            });
        }

        const similarReports = await Report.findAll({
            where: {
                categoryId: selectedCategory.id,
                neighborhoodId: selectedNeighborhood.id,
                status: { [Op.notIn]: ["cozuldu", "reddedildi"] }
            },
            include: [{ model: User, as: "supporters", attributes: ["id"] }],
            order: [["createdAt", "DESC"]]
        });

        return res.render("user/report-create", {
            title: "Sorun Bildir",
            contentTitle: "Yeni Talep Oluştur",
            step: 2,
            categories: categories,
            neighborhoods: neighborhoods,
            selectedCategory: selectedCategory,
            selectedNeighborhood: selectedNeighborhood,
            similarReports: similarReports,
            message: message
        });
    } catch (err) {
        return next(err);
    }
};

exports.post_createReport = async (req, res, next) => {
    if (req.session.role !== "citizen") {
        removeUploadedFile(req.file);
        return res.status(403).render("error/403", {
            title: "Yetkisiz Erişim",
            contentTitle: "Bu işlem için yetkiniz yok",
            message: "Talep oluşturma işlemi sadece vatandaş hesapları içindir."
        });
    }

    const categoryId = parseInt(req.body.categoryId, 10);
    const neighborhoodId = parseInt(req.body.neighborhoodId, 10);
    const title = (req.body.title || "").trim();
    const description = (req.body.description || "").trim();
    const address = (req.body.address || "").trim();
    const image = req.file ? "uploads/" + req.file.filename : null;

    const formData = {
        title: title,
        description: description,
        address: address
    };

    try {
        const categories = await Category.findAll({ order: [["name", "ASC"]] });
        const neighborhoods = await Neighborhood.findAll({ order: [["name", "ASC"]] });
        const category = categoryId ? await Category.findByPk(categoryId) : null;
        const neighborhood = neighborhoodId ? await Neighborhood.findByPk(neighborhoodId) : null;

        if (!category || !neighborhood) {
            removeUploadedFile(req.file);
            return res.status(400).render("user/report-create", {
                title: "Sorun Bildir",
                contentTitle: "Yeni Talep Oluştur",
                step: 1,
                categories: categories,
                neighborhoods: neighborhoods,
                selectedCategory: null,
                selectedNeighborhood: null,
                similarReports: [],
                message: {
                    text: "Kategori ve mahalle seçimi geçersiz.",
                    class: "warning"
                }
            });
        }

        if (!title || !description || !address) {
            removeUploadedFile(req.file);
            const similarReports = await Report.findAll({
                where: {
                    categoryId: category.id,
                    neighborhoodId: neighborhood.id,
                    status: { [Op.notIn]: ["cozuldu", "reddedildi"] }
                },
                include: [{ model: User, as: "supporters", attributes: ["id"] }],
                order: [["createdAt", "DESC"]]
            });

            return res.status(400).render("user/report-create", {
                title: "Sorun Bildir",
                contentTitle: "Yeni Talep Oluştur",
                step: 2,
                categories: categories,
                neighborhoods: neighborhoods,
                selectedCategory: category,
                selectedNeighborhood: neighborhood,
                similarReports: similarReports,
                formData: formData,
                message: {
                    text: "Lütfen başlık, açıklama ve adres alanlarının tamamını doldurun.",
                    class: "warning"
                }
            });
        }

        const report = await Report.create({
            title: title,
            description: description,
            address: address,
            image: image,
            afterImage: null,
            status: "beklemede",
            priority: category.defaultPriority,
            url: null,
            categoryId: category.id,
            neighborhoodId: neighborhood.id,
            departmentId: category.departmentId,
            userId: req.session.userid
        });

        // Başlık tekrar edebileceği için benzersiz slug id eklenerek üretilir
        report.url = slugField(title) + "-" + report.id;
        await report.save();

        await ReportHistory.create({
            reportId: report.id,
            userId: req.session.userid,
            status: "beklemede",
            note: "Talep oluşturuldu."
        });

        const reportNo = "#" + String(report.id).padStart(5, "0");
        req.session.message = {
            text: "Talebiniz " + reportNo + " numarasıyla kaydedildi.",
            class: "success"
        };
        return res.redirect("/talep/" + report.url);
    } catch (err) {
        removeUploadedFile(req.file);
        return next(err);
    }
};

exports.reportDetail = async (req, res, next) => {
    try {
        // Kişisel veri sızdırmamak için talep sahibinin bilgileri ve işlem yapan kişinin adı sorguya eklenmez
        const report = await Report.findOne({
            where: { url: req.params.slug },
            include: [
                { model: Category },
                { model: Neighborhood },
                { model: Department },
                {
                    model: ReportHistory,
                    include: [
                        {
                            model: User,
                            attributes: ["id"],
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

        const isOwner = Boolean(req.session.isAuth && report.userId === req.session.userid);
        const isSupporter = Boolean(
            req.session.isAuth && report.supporters.some((s) => s.id === req.session.userid)
        );

        const message = req.session.message || null;
        delete req.session.message;

        const reportNo = "#" + String(report.id).padStart(5, "0");
        return res.render("user/report-detail", {
            title: reportNo + " - " + report.title,
            contentTitle: report.title,
            report: report,
            isSupporter: isSupporter,
            isOwner: isOwner,
            message: message
        });
    } catch (err) {
        return next(err);
    }
};

exports.post_supportReport = async (req, res, next) => {
    if (req.session.role !== "citizen") {
        return res.status(403).render("error/403", {
            title: "Yetkisiz Erişim",
            contentTitle: "Bu işlem için yetkiniz yok",
            message: "Destekleme işlemi sadece vatandaş hesapları içindir."
        });
    }

    try {
        const report = await Report.findByPk(req.params.id);
        if (!report) {
            return res.status(404).render("error/404", {
                title: "Sayfa Bulunamadı",
                contentTitle: "404 - Talep Bulunamadı"
            });
        }

        if (report.userId === req.session.userid) {
            req.session.message = {
                text: "Kendi oluşturduğunuz talebi destekleyemezsiniz.",
                class: "warning"
            };
            return res.redirect("/talep/" + report.url);
        }

        const already = await report.hasSupporter(req.session.userid);
        if (already) {
            await report.removeSupporter(req.session.userid);
            req.session.message = {
                text: "Desteğiniz kaldırıldı.",
                class: "info"
            };
        } else {
            await report.addSupporter(req.session.userid);
            req.session.message = {
                text: "Talebe desteğiniz eklendi. Gelişmelerden bildirim alacaksınız.",
                class: "success"
            };
        }

        return res.redirect("/talep/" + report.url);
    } catch (err) {
        return next(err);
    }
};

exports.myReports = async (req, res, next) => {
    if (req.session.role !== "citizen") {
        return res.status(403).render("error/403", {
            title: "Yetkisiz Erişim",
            contentTitle: "Bu işlem için yetkiniz yok",
            message: "Taleplerim sayfası sadece vatandaş hesapları içindir."
        });
    }

    try {
        const reports = await Report.findAll({
            where: { userId: req.session.userid },
            include: [
                { model: Category },
                { model: Neighborhood },
                { model: User, as: "supporters", attributes: ["id"] }
            ],
            order: [["createdAt", "DESC"]]
        });

        const message = req.session.message || null;
        delete req.session.message;

        return res.render("user/my-reports", {
            title: "Taleplerim",
            contentTitle: "Açtığım Talepler",
            reports: reports,
            message: message
        });
    } catch (err) {
        return next(err);
    }
};

exports.notifications = async (req, res, next) => {
    if (req.session.role !== "citizen") {
        return res.status(403).render("error/403", {
            title: "Yetkisiz Erişim",
            contentTitle: "Bu işlem için yetkiniz yok",
            message: "Bildirimler sayfası sadece vatandaş hesapları içindir."
        });
    }

    try {
        const notifications = await Notification.findAll({
            where: { userId: req.session.userid },
            include: [{ model: Report, attributes: ["id", "title", "url", "status"] }],
            order: [["createdAt", "DESC"]]
        });

        for (const item of notifications) {
            item.wasUnread = !item.isRead;
            item.dataValues.wasUnread = !item.isRead;
        }

        await Notification.update(
            { isRead: true },
            { where: { userId: req.session.userid, isRead: false } }
        );

        res.locals.unreadCount = 0;

        const message = req.session.message || null;
        delete req.session.message;

        return res.render("user/notifications", {
            title: "Bildirimler",
            contentTitle: "Bildirimlerim",
            notifications: notifications,
            message: message
        });
    } catch (err) {
        return next(err);
    }
};

exports.announcements = async (req, res, next) => {
    try {
        const pageSize = 6;
        const rawPage = parseInt(req.query.sayfa, 10);
        const currentPage = rawPage > 0 ? rawPage : 1;

        const { count, rows } = await Announcement.findAndCountAll({
            where: { isactive: true },
            include: [{ model: Department, attributes: ["id", "name"] }],
            limit: pageSize,
            offset: (currentPage - 1) * pageSize,
            order: [["createdAt", "DESC"]]
        });

        const totalPages = Math.ceil(count / pageSize);
        const message = req.session.message || null;
        delete req.session.message;

        return res.render("user/announcements", {
            title: "Duyurular",
            contentTitle: "Duyurular ve Haberler",
            announcements: rows,
            currentPage: currentPage,
            totalPages: totalPages,
            totalCount: count,
            paginationQuery: "",
            message: message
        });
    } catch (err) {
        return next(err);
    }
};

exports.announcementDetail = async (req, res, next) => {
    try {
        const announcement = await Announcement.findOne({
            where: {
                url: req.params.slug,
                isactive: true
            },
            include: [
                { model: Department, attributes: ["id", "name"] },
                { model: User, attributes: ["id", "fullname"] }
            ]
        });

        if (!announcement) {
            return res.status(404).render("error/404", {
                title: "Sayfa Bulunamadı",
                contentTitle: "404 - Duyuru Bulunamadı"
            });
        }

        const message = req.session.message || null;
        delete req.session.message;

        return res.render("user/announcement-detail", {
            title: announcement.title,
            contentTitle: announcement.title,
            announcement: announcement,
            message: message
        });
    } catch (err) {
        return next(err);
    }
};

exports.gallery = async (req, res, next) => {
    try {
        const items = await Gallery.findAll({
            where: { isactive: true },
            order: [["createdAt", "DESC"]]
        });

        const message = req.session.message || null;
        delete req.session.message;

        return res.render("user/gallery", {
            title: "Galeri",
            contentTitle: "Tamamlanan Çalışmalar",
            items: items,
            message: message
        });
    } catch (err) {
        return next(err);
    }
};
