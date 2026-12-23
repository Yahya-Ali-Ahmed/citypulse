document.addEventListener("DOMContentLoaded", function () {
    if (typeof window.Chart === "undefined" || typeof chartData === "undefined") {
        return;
    }

    Chart.defaults.font.family = "\"Overpass\", system-ui, -apple-system, sans-serif";
    Chart.defaults.color = "#17212B";

    const paletteFallback = ["#6B7680", "#0B4F8A", "#B26B00", "#1E7B4F", "#B42318"];
    const statusColors = Array.isArray(chartData.statusColors) && chartData.statusColors.length
        ? chartData.statusColors
        : paletteFallback;

    const statusCanvas = document.getElementById("statusChart");
    if (statusCanvas) {
        new Chart(statusCanvas, {
            type: "doughnut",
            data: {
                labels: chartData.statusLabels || [],
                datasets: [
                    {
                        data: chartData.statusCounts || [],
                        backgroundColor: statusColors,
                        borderColor: "#FFFFFF",
                        borderWidth: 2
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                cutout: "60%",
                plugins: {
                    legend: {
                        position: "bottom",
                        labels: {
                            boxWidth: 12,
                            boxHeight: 12,
                            padding: 14
                        }
                    }
                }
            }
        });
    }

    const categoryCanvas = document.getElementById("categoryChart");
    if (categoryCanvas) {
        new Chart(categoryCanvas, {
            type: "bar",
            data: {
                labels: chartData.categoryLabels || [],
                datasets: [
                    {
                        label: "Talep sayısı",
                        data: chartData.categoryCounts || [],
                        backgroundColor: "#0B4F8A",
                        borderRadius: 3
                    }
                ]
            },
            options: {
                indexAxis: "y",
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        display: false
                    }
                },
                scales: {
                    x: {
                        beginAtZero: true,
                        ticks: {
                            precision: 0
                        },
                        grid: {
                            color: "#D2D8DD"
                        }
                    },
                    y: {
                        grid: {
                            display: false
                        }
                    }
                }
            }
        });
    }

    const dailyCanvas = document.getElementById("dailyChart");
    if (dailyCanvas) {
        new Chart(dailyCanvas, {
            type: "line",
            data: {
                labels: chartData.dailyLabels || [],
                datasets: [
                    {
                        label: "Günlük talep",
                        data: chartData.dailyCounts || [],
                        borderColor: "#0B4F8A",
                        backgroundColor: "rgba(11, 79, 138, 0.12)",
                        borderWidth: 2,
                        pointRadius: 2,
                        pointBackgroundColor: "#0B4F8A",
                        tension: 0.2,
                        fill: true
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        display: false
                    }
                },
                scales: {
                    x: {
                        grid: {
                            display: false
                        },
                        ticks: {
                            maxTicksLimit: 8
                        }
                    },
                    y: {
                        beginAtZero: true,
                        ticks: {
                            precision: 0
                        },
                        grid: {
                            color: "#D2D8DD"
                        }
                    }
                }
            }
        });
    }

    const neighborhoodCanvas = document.getElementById("neighborhoodChart");
    if (neighborhoodCanvas) {
        new Chart(neighborhoodCanvas, {
            type: "bar",
            data: {
                labels: chartData.neighborhoodLabels || [],
                datasets: [
                    {
                        label: "Talep sayısı",
                        data: chartData.neighborhoodCounts || [],
                        backgroundColor: "#17212B",
                        borderRadius: 3
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        display: false
                    }
                },
                scales: {
                    x: {
                        grid: {
                            display: false
                        }
                    },
                    y: {
                        beginAtZero: true,
                        ticks: {
                            precision: 0
                        },
                        grid: {
                            color: "#D2D8DD"
                        }
                    }
                }
            }
        });
    }
});
