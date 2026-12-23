const slugify = require("slugify");

const options = {
    replacement: "-",
    lower: true,
    strict: true,
    locale: "tr",
    trim: true
};

function slugField(str) {
    return slugify(String(str || ""), options);
}

module.exports = slugField;
