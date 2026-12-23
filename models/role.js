const { DataTypes } = require("sequelize");
const db = require("../data/db");

const Role = db.define("role", {
    name: {
        type: DataTypes.STRING,
        allowNull: false,
        unique: "uq_roles_name"
    },
    title: {
        type: DataTypes.STRING,
        allowNull: false
    }
}, { timestamps: false });

module.exports = Role;
