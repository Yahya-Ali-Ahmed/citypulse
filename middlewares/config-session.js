const session = require("express-session");
const SequelizeStore = require("connect-session-sequelize")(session.Store);
const db = require("../data/db");

const store = new SequelizeStore({
    db: db
});

const configSession = session({
    secret: "citypulse-session-secret-2026",
    resave: false,
    saveUninitialized: false,
    cookie: {
        maxAge: 1000 * 60 * 60 * 24
    },
    store: store
});

module.exports = configSession;
module.exports.store = store;
