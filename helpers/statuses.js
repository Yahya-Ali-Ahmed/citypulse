const statuses = {
    beklemede: { label: "Beklemede", color: "pending" },
    inceleniyor: { label: "İnceleniyor", color: "review" },
    islemde: { label: "İşlemde", color: "progress" },
    cozuldu: { label: "Çözüldü", color: "done" },
    reddedildi: { label: "Reddedildi", color: "rejected" }
};

module.exports = statuses;
