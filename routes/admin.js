const express = require("express");
const isStaff = require("../middlewares/isStaff");
const isAdmin = require("../middlewares/isAdmin");
const imageUpload = require("../helpers/image-upload");
const adminController = require("../controllers/admin");

const router = express.Router();

router.get("/", isStaff, adminController.dashboard);

router.get("/talepler", isStaff, adminController.listReport);
router.get("/talep/:id", isStaff, adminController.get_manageReport);
router.post("/talep/:id/durum", isStaff, imageUpload.upload.single("afterImage"), adminController.post_updateReportStatus);
router.post("/talep/:id/yonlendir", isAdmin, adminController.post_reassignReport);
router.post("/talep/sil", isAdmin, adminController.post_deleteReport);

router.get("/list/anc", isStaff, adminController.listAnc);
router.get("/add/anc", isStaff, adminController.get_addAnc);
router.post("/add/anc", isStaff, imageUpload.upload.single("image"), adminController.post_addAnc);
router.get("/edit/anc/:id", isStaff, adminController.get_editAnc);
router.post("/edit/anc/:id", isStaff, imageUpload.upload.single("image"), adminController.post_editAnc);
router.post("/delete/anc", isStaff, adminController.post_deleteAnc);

router.get("/list/gallery", isStaff, adminController.listGallery);
router.get("/add/gallery", isStaff, adminController.get_addGallery);
router.post("/add/gallery", isStaff, imageUpload.upload.single("image"), adminController.post_addGallery);
router.get("/edit/gallery/:id", isStaff, adminController.get_editGallery);
router.post("/edit/gallery/:id", isStaff, imageUpload.upload.single("image"), adminController.post_editGallery);
router.post("/delete/gallery", isStaff, adminController.post_deleteGallery);

router.get("/list/category", isAdmin, adminController.listCategory);
router.get("/add/category", isAdmin, adminController.get_addCategory);
router.post("/add/category", isAdmin, adminController.post_addCategory);
router.get("/edit/category/:id", isAdmin, adminController.get_editCategory);
router.post("/edit/category/:id", isAdmin, adminController.post_editCategory);
router.post("/delete/category", isAdmin, adminController.post_deleteCategory);

router.get("/list/department", isAdmin, adminController.listDepartment);
router.get("/add/department", isAdmin, adminController.get_addDepartment);
router.post("/add/department", isAdmin, adminController.post_addDepartment);
router.get("/edit/department/:id", isAdmin, adminController.get_editDepartment);
router.post("/edit/department/:id", isAdmin, adminController.post_editDepartment);
router.post("/delete/department", isAdmin, adminController.post_deleteDepartment);

router.get("/list/user", isAdmin, adminController.listUser);
router.get("/add/user", isAdmin, adminController.get_addUser);
router.post("/add/user", isAdmin, adminController.post_addUser);
router.get("/edit/user/:id", isAdmin, adminController.get_editUser);
router.post("/edit/user/:id", isAdmin, adminController.post_editUser);
router.post("/delete/user", isAdmin, adminController.post_deleteUser);

module.exports = router;
