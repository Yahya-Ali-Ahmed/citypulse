const express = require("express");
const isAuth = require("../middlewares/isAuth");
const imageUpload = require("../helpers/image-upload");
const userController = require("../controllers/user");

const router = express.Router();

router.get("/", userController.index);
router.get("/talepler", userController.reports);
router.get("/talepler/kategori/:slug", userController.reportsByCategory);

router.get("/talep-olustur", isAuth, userController.get_createReport);
router.post("/talep-olustur", isAuth, imageUpload.upload.single("image"), userController.post_createReport);

router.get("/talep/:slug", userController.reportDetail);
router.post("/talep/:id/destek", isAuth, userController.post_supportReport);

router.get("/taleplerim", isAuth, userController.myReports);
router.get("/bildirimler", isAuth, userController.notifications);

router.get("/duyurular", userController.announcements);
router.get("/duyuru/:slug", userController.announcementDetail);

router.get("/galeri", userController.gallery);
router.get("/site-haritasi", userController.sitemap);

module.exports = router;
