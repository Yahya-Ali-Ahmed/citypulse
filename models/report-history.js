const { DataTypes } = require("sequelize");
const db = require("../data/db");

const ReportHistory = db.define("reportHistory", {
    status: {
        type: DataTypes.ENUM("beklemede", "inceleniyor", "islemde", "cozuldu", "reddedildi"),
        allowNull: false
    },
    note: {
        type: DataTypes.STRING,
        allowNull: true
    }
}, { timestamps: true });

module.exports = ReportHistory;
