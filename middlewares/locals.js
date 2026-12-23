const config = require("../config");
const statuses = require("../helpers/statuses");
const Notification = require("../models/notification");

module.exports = async (req, res, next) => {
    const hasSession = Boolean(req.session);
    const isAuth = hasSession ? Boolean(req.session.isAuth) : false;
    const role = hasSession && req.session.role ? req.session.role : null;

    res.locals.isAuth = isAuth;
    res.locals.userid = hasSession && req.session.userid ? req.session.userid : null;
    res.locals.fullname = hasSession && req.session.fullname ? req.session.fullname : null;
    res.locals.role = role;
    res.locals.departmentId = hasSession && req.session.departmentId ? req.session.departmentId : null;
    res.locals.isAdmin = role === "admin";
    res.locals.isStaff = role === "admin" || role === "staff";
    res.locals.isCitizen = role === "citizen";
    res.locals.site = config.site;
    res.locals.statuses = statuses;
    res.locals.currentPath = req.path;
    res.locals.unreadCount = 0;

    if (isAuth && role === "citizen") {
        try {
            res.locals.unreadCount = await Notification.count({
                where: {
                    userId: req.session.userid,
                    isRead: false
                }
            });
        } catch (err) {
            return next(err);
        }
    }

    return next();
};
