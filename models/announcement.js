const { DataTypes } = require("sequelize");
const db = require("../data/db");

const Announcement = db.define("announcement", {
    title: {
        type: DataTypes.STRING,
        allowNull: false
    },
    exp: {
        type: DataTypes.TEXT,
        allowNull: false
    },
    image: {
        type: DataTypes.STRING,
        allowNull: true
    },
    url: {
        type: DataTypes.STRING,
        allowNull: false,
        unique: "uq_announcements_url"
    },
    isactive: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    }
}, { timestamps: true });

module.exports = Announcement;
