module.exports = (req, res, next) => {
    if (!req.session || !req.session.isAuth) {
        return res.redirect("/auth/login?url=" + encodeURIComponent(req.originalUrl));
    }

    if (req.session.role !== "admin" && req.session.role !== "staff") {
        return res.status(403).render("error/403", {
            title: "Yetkisiz Erişim",
            contentTitle: "Bu sayfaya erişim yetkiniz yok",
            message: "Yönetim paneline sadece personel ve yönetici hesapları erişebilir."
        });
    }

    return next();
};
