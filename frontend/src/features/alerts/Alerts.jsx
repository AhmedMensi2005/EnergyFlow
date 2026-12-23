import { useEffect, useMemo, useState } from "react";

import {
    getAlerts,
    updateAlertStatus,
} from "../../services/alertService";

import AlertCard from "./components/AlertCard";
import AlertDetails from "./components/AlertDetails";
import AlertFilters from "./components/AlertFilters";
import AlertStatus from "./components/AlertStatus";

import "./Alerts.css";


const Alerts = () => {

    const [alerts, setAlerts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [selectedAlert, setSelectedAlert] = useState(null);

    const [statusFilter, setStatusFilter] = useState("all");
    const [severityFilter, setSeverityFilter] = useState("all");
    const [search, setSearch] = useState("");
    const [sortBy, setSortBy] = useState("newest");


    useEffect(() => {
        let cancelled = false;

        async function loadAlerts() {
            try {
                const data = await getAlerts();

                const alertData = Array.isArray(data)
                    ? data
                    : Array.isArray(data?.results)
                        ? data.results
                        : [];

                if (!cancelled) {
                    setAlerts(alertData);
                }

            } catch (error) {
                console.error("Error loading alerts:", error);

                if (!cancelled) {
                    setAlerts([]);
                }
            } finally {
                if (!cancelled) {
                    setLoading(false);
                }
            }
        }

        loadAlerts();

        return () => {
            cancelled = true;
        };
    }, []);

    const alertCounts = useMemo(() => {
        return {
            all: alerts.length,
            new: alerts.filter((alert) => alert.status === "new").length,
            acknowledged: alerts.filter((alert) => alert.status === "acknowledged").length,
            resolved: alerts.filter((alert) => alert.status === "resolved").length,
        };
    }, [alerts]);

    const filteredAlerts = useMemo(() => {
        let result = [...alerts];

        if (statusFilter !== "all") {
            result = result.filter((alert) => alert.status === statusFilter);
        }

        if (severityFilter !== "all") {
            result = result.filter((alert) => alert.severity === severityFilter);
        }

        if (search.trim()) {
            const searchValue = search.toLowerCase().trim();

            result = result.filter((alert) => {
                return (
                    alert.title?.toLowerCase().includes(searchValue) ||
                    alert.message?.toLowerCase().includes(searchValue) ||
                    alert.device_name?.toLowerCase().includes(searchValue) ||
                    alert.room_name?.toLowerCase().includes(searchValue) ||
                    alert.rule_name?.toLowerCase().includes(searchValue) ||
                    (alert.affected_devices || []).some((device) =>
                        device.name?.toLowerCase().includes(searchValue) ||
                        device.label?.toLowerCase().includes(searchValue) ||
                        device.room_name?.toLowerCase().includes(searchValue)
                    )
                );
            });
        }

        result.sort((a, b) => {
            if (sortBy === "severity") {
                const severityOrder = { critical: 4, high: 3, medium: 2, low: 1 };
                return (severityOrder[b.severity] || 0) - (severityOrder[a.severity] || 0);
            }

            const dateA = new Date(a.created_at).getTime();
            const dateB = new Date(b.created_at).getTime();

            if (sortBy === "oldest") {
                return dateA - dateB;
            }

            return dateB - dateA;
        });

        return result;

    }, [alerts, statusFilter, severityFilter, search, sortBy]);

    const handleCloseDetails = () => {
        setSelectedAlert(null);
    };

    const handleAlertUpdated = (updatedAlert) => {
        if (!updatedAlert) {
            return;
        }

        setAlerts((currentAlerts) =>
            currentAlerts.map((alert) =>
                alert.id === updatedAlert.id
                    ? { ...alert, ...updatedAlert }
                    : alert
            )
        );

        setSelectedAlert((currentAlert) =>
            currentAlert && currentAlert.id === updatedAlert.id
                ? { ...currentAlert, ...updatedAlert }
                : currentAlert
        );
    };

    const handleViewDetails = async (alert) => {
        if (!alert) {
            return;
        }

        setSelectedAlert(alert);

        // Opening a new alert automatically acknowledges it.
        if (alert.status !== "new") {
            return;
        }

        try {
            const updatedAlert = await updateAlertStatus(
                alert.id,
                "acknowledged"
            );

            handleAlertUpdated({
                ...alert,
                ...updatedAlert,
            });
        } catch (error) {
            console.error("Error acknowledging alert:", error);
        }
    };

    return (
        <div className="alerts-page">

            {/* HEADER — filters live directly in the header, left-aligned */}
            <header className="alerts-header">
                <AlertFilters
                    severity={severityFilter}
                    search={search}
                    sortBy={sortBy}
                    onSeverityChange={setSeverityFilter}
                    onSearchChange={setSearch}
                    onSortChange={setSortBy}
                    onClear={() => {
                        setStatusFilter("all");
                        setSeverityFilter("all");
                        setSearch("");
                        setSortBy("newest");
                    }}
                />
            </header>

            {/* SCROLLABLE CONTENT */}
            <main className="alerts-content">

                <AlertStatus
                    counts={alertCounts}
                    activeStatus={statusFilter}
                    onStatusChange={setStatusFilter}
                />

                {loading ? (
                    <div className="alerts-empty">
                        <p>Loading alerts...</p>
                    </div>
                ) : filteredAlerts.length === 0 ? (
                    <div className="alerts-empty">
                        <h3>No alerts found</h3>
                        <p>There are no alerts matching your current filters.</p>
                    </div>
                ) : (
                    <div className="alerts-list">
                        {filteredAlerts.map((alert) => (
                            <AlertCard
                                key={alert.id}
                                alert={alert}
                                onView={handleViewDetails}
                            />
                        ))}
                    </div>
                )}

            </main>

            {selectedAlert && (
                <AlertDetails
                    alert={selectedAlert}
                    onClose={handleCloseDetails}
                    onAlertUpdated={handleAlertUpdated}
                />
            )}

        </div>
    );
};

export default Alerts;