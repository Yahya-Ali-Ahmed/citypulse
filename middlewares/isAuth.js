module.exports = (req, res, next) => {
    if (!req.session || !req.session.isAuth) {
        return res.redirect("/auth/login?url=" + encodeURIComponent(req.originalUrl));
    }
    return next();
};
