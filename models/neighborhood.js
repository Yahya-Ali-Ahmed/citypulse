const { DataTypes } = require("sequelize");
const db = require("../data/db");

const Neighborhood = db.define("neighborhood", {
    name: {
        type: DataTypes.STRING,
        allowNull: false
    }
}, { timestamps: false });

module.exports = Neighborhood;
