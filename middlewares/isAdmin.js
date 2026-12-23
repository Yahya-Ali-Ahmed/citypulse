module.exports = (req, res, next) => {
    if (!req.session || !req.session.isAuth) {
        return res.redirect("/auth/login?url=" + encodeURIComponent(req.originalUrl));
    }

    if (req.session.role !== "admin") {
        return res.status(403).render("error/403", {
            title: "Yetkisiz Erişim",
            contentTitle: "Bu sayfaya erişim yetkiniz yok",
            message: "Bu işlem sadece yönetici hesabı ile yapılabilir."
        });
    }

    return next();
};
