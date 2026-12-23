const { Sequelize } = require("sequelize");
const config = require("../config");

const db = new Sequelize(config.db.database, config.db.user, config.db.password, {
    host: config.db.host,
    dialect: "mysql",
    dialectOptions: {
        // MySQL caching_sha2_password ilk bağlantıda RSA anahtarı istediği için
        allowPublicKeyRetrieval: true
    },
    logging: false
});

async function connect() {
    try {
        await db.authenticate();
        console.log("Veri tabanına bağlandı");
    } catch (error) {
        console.error("Veri tabanı bağlantı hatası:", error);
    }
}

connect();
module.exports = db;
