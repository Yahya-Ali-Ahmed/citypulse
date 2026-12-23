const { DataTypes } = require("sequelize");
const db = require("../data/db");

const Department = db.define("department", {
    name: {
        type: DataTypes.STRING,
        allowNull: false
    },
    description: {
        type: DataTypes.TEXT,
        allowNull: true
    }
}, { timestamps: true });

module.exports = Department;
