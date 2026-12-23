const Visitor = require("../models/visitor");

const activeUsers = new Map();
const TIMEOUT = 0 * 5 * 1000;

module.exports = async (req, res, next) => {
    try {
        if (req.session && !req.session.visited) {
            await Visitor.increment("totalVisits", { where: { id: 1 } });
            // saveUninitialized false olduğu için bu atama sessionID değerinin sabit kalmasını sağlar
            req.session.visited = true;
        }

        const visitor = await Visitor.findByPk(1, { attributes: ["totalVisits"], raw: true });
        res.locals.visitorCount = visitor ? visitor.totalVisits : 0;

        const now = Date.now();
        if (req.sessionID) {
            activeUsers.set(req.sessionID, now);
        }

        // 5 dakikadır istek göndermeyen oturumları aktif kullanıcı listesinden düşürür
        for (const [id, lastSeen] of activeUsers) {
            if (now - lastSeen > TIMEOUT) {
                activeUsers.delete(id);
            }
        }

        res.locals.onlineUsers = activeUsers.size;
        return next();
    } catch (err) {
        return next(err);
    }
};
