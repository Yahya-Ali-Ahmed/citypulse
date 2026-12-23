const { DataTypes } = require("sequelize");
const db = require("../data/db");

const Category = db.define("category", {
    name: {
        type: DataTypes.STRING,
        allowNull: false
    },
    url: {
        type: DataTypes.STRING,
        allowNull: false,
        unique: "uq_categories_url"
    },
    defaultPriority: {
        type: DataTypes.ENUM("dusuk", "orta", "yuksek"),
        defaultValue: "orta"
    }
}, { timestamps: true });

module.exports = Category;
