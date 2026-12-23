const { DataTypes } = require("sequelize");
const db = require("../data/db");

const Gallery = db.define("gallery", {
    title: {
        type: DataTypes.STRING,
        allowNull: false
    },
    description: {
        type: DataTypes.TEXT,
        allowNull: true
    },
    image: {
        type: DataTypes.STRING,
        allowNull: false
    },
    url: {
        type: DataTypes.STRING,
        allowNull: false,
        unique: "uq_galleries_url"
    },
    isactive: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    }
}, { timestamps: true });

module.exports = Gallery;
