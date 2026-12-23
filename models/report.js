const { DataTypes } = require("sequelize");
const db = require("../data/db");

const Report = db.define("report", {
    title: {
        type: DataTypes.STRING,
        allowNull: false
    },
    description: {
        type: DataTypes.TEXT,
        allowNull: false
    },
    address: {
        type: DataTypes.STRING,
        allowNull: false
    },
    image: {
        type: DataTypes.STRING,
        allowNull: true
    },
    afterImage: {
        type: DataTypes.STRING,
        allowNull: true
    },
    status: {
        type: DataTypes.ENUM("beklemede", "inceleniyor", "islemde", "cozuldu", "reddedildi"),
        defaultValue: "beklemede"
    },
    priority: {
        type: DataTypes.ENUM("dusuk", "orta", "yuksek"),
        defaultValue: "orta"
    },
    // id eklendikten sonra güncelleneceği için geçici olarak null olabilir
    url: {
        type: DataTypes.STRING,
        allowNull: true,
        unique: "uq_reports_url"
    },
    resolvedAt: {
        type: DataTypes.DATE,
        allowNull: true
    }
}, { timestamps: true });

module.exports = Report;
