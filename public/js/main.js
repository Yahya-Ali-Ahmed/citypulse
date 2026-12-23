document.addEventListener("DOMContentLoaded", function () {
    const toggleBtn = document.getElementById("sidebarToggle");
    const closeBtn = document.getElementById("sidebarClose");
    const wrapper = document.getElementById("adminWrapper");
    const backdrop = document.getElementById("adminBackdrop");

    if (toggleBtn && wrapper) {
        toggleBtn.addEventListener("click", function () {
            const isOpen = wrapper.classList.toggle("sidebar-open");
            toggleBtn.setAttribute("aria-expanded", String(isOpen));
        });
    }

    function closeSidebar() {
        if (wrapper) {
            wrapper.classList.remove("sidebar-open");
        }
        if (toggleBtn) {
            toggleBtn.setAttribute("aria-expanded", "false");
        }
    }

    if (closeBtn) {
        closeBtn.addEventListener("click", closeSidebar);
    }

    if (backdrop) {
        backdrop.addEventListener("click", closeSidebar);
    }

    const galleryModal = document.getElementById("galleryModal");
    if (galleryModal) {
        galleryModal.addEventListener("show.bs.modal", function (event) {
            const trigger = event.relatedTarget;
            if (!trigger) {
                return;
            }

            const imageSrc = trigger.getAttribute("data-image") || "";
            const titleText = trigger.getAttribute("data-title") || "";
            const descText = trigger.getAttribute("data-description") || "";

            const modalImg = document.getElementById("galleryModalImg");
            const modalTitle = document.getElementById("galleryModalLabel");
            const modalDesc = document.getElementById("galleryModalDesc");

            if (modalImg) {
                modalImg.setAttribute("src", imageSrc);
                modalImg.setAttribute("alt", titleText);
            }
            if (modalTitle) {
                modalTitle.textContent = titleText;
            }
            if (modalDesc) {
                modalDesc.textContent = descText;
                modalDesc.classList.toggle("d-none", !descText.trim());
            }
        });
    }
});
