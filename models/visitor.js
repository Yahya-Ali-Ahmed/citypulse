const { DataTypes } = require("sequelize");
const db = require("../data/db");

const Visitor = db.define("visitor", {
    totalVisits: {
        type: DataTypes.INTEGER,
        defaultValue: 0
    }
}, { timestamps: true });

module.exports = Visitor;
