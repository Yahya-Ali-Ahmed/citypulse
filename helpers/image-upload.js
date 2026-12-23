const multer = require("multer");
const path = require("path");
const slugField = require("./slugfield");

const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        cb(null, "./public/images/uploads/");
    },
    filename: function (req, file, cb) {
        const ext = path.extname(file.originalname).toLowerCase();
        const baseName = path.parse(file.originalname).name;
        const safeName = slugField(baseName) || "dosya";
        cb(null, safeName + "-" + Date.now() + ext);
    }
});

function fileFilter(req, file, cb) {
    if (allowedTypes.includes(file.mimetype)) {
        cb(null, true);
    } else {
        const err = new Error("Sadece JPG, PNG ve WEBP dosyaları yüklenebilir.");
        err.code = "INVALID_FILE_TYPE";
        cb(err);
    }
}

const upload = multer({
    storage: storage,
    fileFilter: fileFilter,
    limits: { fileSize: 5 * 1024 * 1024 }
});

module.exports.upload = upload;
