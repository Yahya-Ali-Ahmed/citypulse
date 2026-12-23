document.addEventListener("DOMContentLoaded", function () {
    if (window.jQuery && window.jQuery.fn && window.jQuery.fn.DataTable) {
        const dtOptions = {
            order: [],
            pageLength: 25,
            language: {
                url: "https://cdn.datatables.net/plug-ins/1.13.7/i18n/tr.json"
            }
        };

        window.jQuery("#myTable, .cp-datatable").each(function () {
            if (!window.jQuery.fn.DataTable.isDataTable(this)) {
                window.jQuery(this).DataTable(dtOptions);
            }
        });
    }

    const explainEl = document.querySelector("#explain");
    if (explainEl && window.ClassicEditor) {
        window.ClassicEditor.create(explainEl, {
            toolbar: [
                "heading",
                "|",
                "bold",
                "italic",
                "link",
                "bulletedList",
                "numberedList",
                "blockQuote",
                "|",
                "undo",
                "redo"
            ]
        }).catch(function (err) {
            console.error("CKEditor başlatılamadı:", err);
        });
    }

    if (window.jQuery && window.jQuery.fn && window.jQuery.fn.validate) {
        const userForm = window.jQuery("#userForm");
        if (userForm.length) {
            const isCreateMode = userForm.attr("data-mode") === "create";
            userForm.validate({
                errorElement: "div",
                errorClass: "invalid-feedback",
                highlight: function (element) {
                    window.jQuery(element).addClass("is-invalid");
                },
                unhighlight: function (element) {
                    window.jQuery(element).removeClass("is-invalid");
                },
                rules: {
                    fullname: {
                        required: true,
                        minlength: 3
                    },
                    email: {
                        required: true,
                        email: true
                    },
                    roleId: {
                        required: true
                    },
                    password: {
                        required: isCreateMode,
                        minlength: 6
                    }
                },
                messages: {
                    fullname: {
                        required: "Ad soyad alanı zorunludur.",
                        minlength: "Ad soyad en az 3 karakter olmalıdır."
                    },
                    email: {
                        required: "E-posta adresi zorunludur.",
                        email: "Geçerli bir e-posta adresi girin."
                    },
                    roleId: {
                        required: "Lütfen bir rol seçin."
                    },
                    password: {
                        required: "Şifre alanı zorunludur.",
                        minlength: "Şifre en az 6 karakter olmalıdır."
                    }
                }
            });
        }
    }

    function populateDeleteModal(trigger) {
        if (!trigger) {
            return;
        }

        const itemId = trigger.getAttribute("data-id") || "";
        const itemTitle = trigger.getAttribute("data-title") || "Bu kayıt";
        const formAction = trigger.getAttribute("data-action") || "";
        const buttonText =
            trigger.getAttribute("data-button-text") ||
            trigger.getAttribute("data-button-label") ||
            "Kaydı sil";

        const form = document.getElementById("deleteForm");
        const idInput = document.getElementById("deleteItemId");
        const titleEl = document.getElementById("deleteItemTitle");
        const submitBtn = document.getElementById("deleteSubmitBtn");

        if (form && formAction) {
            form.setAttribute("action", formAction);
        }
        if (idInput) {
            idInput.value = itemId;
        }
        if (titleEl) {
            titleEl.textContent = itemTitle;
        }
        if (submitBtn) {
            submitBtn.textContent = buttonText;
        }
    }

    document.addEventListener("click", function (event) {
        const btn = event.target.closest(".btn-delete-item");
        if (btn) {
            populateDeleteModal(btn);
        }
    });

    const deleteModalEl = document.getElementById("deleteModal");
    if (deleteModalEl) {
        deleteModalEl.addEventListener("show.bs.modal", function (event) {
            populateDeleteModal(event.relatedTarget);
        });
    }
});
