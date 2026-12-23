const bcrypt = require("bcrypt");
const User = require("../models/user");
const Role = require("../models/role");

function getSafeUrl(rawUrl) {
    if (typeof rawUrl === "string" && rawUrl.startsWith("/") && !rawUrl.startsWith("//")) {
        return rawUrl;
    }
    return "";
}

exports.get_login = (req, res) => {
    const message = req.session.message || null;
    delete req.session.message;

    return res.render("auth/login", {
        title: "Giriş Yap",
        contentTitle: "Hesabınıza Giriş Yapın",
        url: getSafeUrl(req.query.url),
        message: message
    });
};

exports.post_login = async (req, res, next) => {
    const email = (req.body.email || "").trim().toLowerCase();
    const password = req.body.password || "";
    const redirectUrl = getSafeUrl(req.query.url);

    try {
        const user = await User.findOne({
            where: { email: email },
            include: [{ model: Role }]
        });

        if (!user) {
            return res.status(400).render("auth/login", {
                title: "Giriş Yap",
                contentTitle: "Hesabınıza Giriş Yapın",
                url: redirectUrl,
                email: email,
                message: {
                    text: "E-posta veya şifre hatalı. Tekrar deneyin.",
                    class: "danger"
                }
            });
        }

        const match = await bcrypt.compare(password, user.password);
        if (!match) {
            return res.status(400).render("auth/login", {
                title: "Giriş Yap",
                contentTitle: "Hesabınıza Giriş Yapın",
                url: redirectUrl,
                email: email,
                message: {
                    text: "E-posta veya şifre hatalı. Tekrar deneyin.",
                    class: "danger"
                }
            });
        }

        req.session.isAuth = true;
        req.session.userid = user.id;
        req.session.fullname = user.fullname;
        req.session.role = user.role.name;
        req.session.departmentId = user.departmentId;

        // Yönlendirmeden önce oturumun veritabanına yazıldığından emin olunur
        return req.session.save((err) => {
            if (err) {
                return next(err);
            }
            if (redirectUrl) {
                return res.redirect(redirectUrl);
            }
            if (user.role.name === "admin" || user.role.name === "staff") {
                return res.redirect("/admin");
            }
            return res.redirect("/");
        });
    } catch (err) {
        return next(err);
    }
};

exports.get_register = (req, res) => {
    const message = req.session.message || null;
    delete req.session.message;

    return res.render("auth/register", {
        title: "Kayıt Ol",
        contentTitle: "Vatandaş Hesabı Oluştur",
        message: message
    });
};

exports.post_register = async (req, res, next) => {
    const fullname = (req.body.fullname || "").trim();
    const email = (req.body.email || "").trim().toLowerCase();
    const phone = (req.body.phone || "").trim();
    const password = req.body.password || "";
    const passwordConfirm = req.body.passwordConfirm || "";

    const formData = {
        fullname: fullname,
        email: email,
        phone: phone
    };

    if (!fullname || !email || !password || !passwordConfirm) {
        return res.status(400).render("auth/register", {
            title: "Kayıt Ol",
            contentTitle: "Vatandaş Hesabı Oluştur",
            formData: formData,
            message: {
                text: "Lütfen zorunlu alanların tamamını doldurun.",
                class: "warning"
            }
        });
    }

    if (password.length < 6) {
        return res.status(400).render("auth/register", {
            title: "Kayıt Ol",
            contentTitle: "Vatandaş Hesabı Oluştur",
            formData: formData,
            message: {
                text: "Şifre en az 6 karakter olmalıdır.",
                class: "warning"
            }
        });
    }

    if (password !== passwordConfirm) {
        return res.status(400).render("auth/register", {
            title: "Kayıt Ol",
            contentTitle: "Vatandaş Hesabı Oluştur",
            formData: formData,
            message: {
                text: "Girilen şifreler eşleşmiyor.",
                class: "warning"
            }
        });
    }

    try {
        const existingUser = await User.findOne({ where: { email: email } });
        if (existingUser) {
            return res.status(400).render("auth/register", {
                title: "Kayıt Ol",
                contentTitle: "Vatandaş Hesabı Oluştur",
                formData: formData,
                message: {
                    text: "Bu e-posta adresi ile daha önce kayıt olunmuş.",
                    class: "warning"
                }
            });
        }

        const citizenRole = await Role.findOne({ where: { name: "citizen" } });
        if (!citizenRole) {
            return next(new Error("Vatandaş rolü veritabanında bulunamadı."));
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        await User.create({
            fullname: fullname,
            email: email,
            phone: phone || null,
            password: hashedPassword,
            roleId: citizenRole.id,
            departmentId: null
        });

        req.session.message = {
            text: "Hesabınız oluşturuldu. Giriş yapabilirsiniz.",
            class: "success"
        };
        return res.redirect("/auth/login");
    } catch (err) {
        if (err.name === "SequelizeValidationError" || err.name === "SequelizeUniqueConstraintError") {
            return res.status(400).render("auth/register", {
                title: "Kayıt Ol",
                contentTitle: "Vatandaş Hesabı Oluştur",
                formData: formData,
                message: {
                    text: "Bilgilerinizi kontrol edip tekrar deneyin.",
                    class: "warning"
                }
            });
        }
        return next(err);
    }
};

exports.logout = (req, res, next) => {
    req.session.destroy((err) => {
        if (err) {
            return next(err);
        }
        return res.redirect("/");
    });
};
