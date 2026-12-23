const { DataTypes } = require("sequelize");
const db = require("../data/db");

const Notification = db.define("notification", {
    message: {
        type: DataTypes.STRING,
        allowNull: false
    },
    isRead: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    }
}, { timestamps: true });

module.exports = Notification;
