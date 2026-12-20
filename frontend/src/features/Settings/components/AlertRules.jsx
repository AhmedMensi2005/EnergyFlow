import React, { useState } from "react";
import {
    createAlertRule,
    updateAlertRule,
    deleteAlertRule,
} from "../../../services/alertService";
import CustomSelect from "../../../shared/CustomSelect/CustomSelect";

const METRIC_LABELS = {
    power: "Power",
    energy_total: "Energy Total",
    energy_delta: "Energy Delta",
    energy_saved: "Energy Saved",
    power_energy: "Power Energy",
    temperature: "Temperature",
    target_temperature: "Target Temperature",
    humidity: "Humidity",
    filter_usage: "Filter Usage",
};

const CONDITION_LABELS = {
    ">": "greater than",
    "<": "less than",
    ">=": "greater than or equal to",
    "<=": "less than or equal to",
};

const SEVERITY_LABELS = {
    low: "Low",
    medium: "Medium",
    high: "High",
    critical: "Critical",
};

// Option lists for the CustomSelect dropdowns, derived from the same
// label maps used elsewhere so metric/severity names never drift apart.
const METRIC_OPTIONS = Object.entries(METRIC_LABELS).map(([value, label]) => ({ value, label }));

const CONDITION_OPTIONS = [
    { value: ">", label: "Greater than" },
    { value: "<", label: "Less than" },
    { value: ">=", label: "Greater than or equal" },
    { value: "<=", label: "Less than or equal" },
];

const SEVERITY_OPTIONS = Object.entries(SEVERITY_LABELS).map(([value, label]) => ({ value, label }));


/* =========================================================
   RULE LIST
========================================================= */

const AlertRulesList = ({
    rules = [],
    onRulesChange,
}) => {
    const [updatingId, setUpdatingId] = useState(null);

    const handleToggle = async (rule) => {
        try {
            setUpdatingId(rule.id);

            await updateAlertRule(rule.id, {
                enabled: !rule.enabled,
            });

            if (onRulesChange) {
                await onRulesChange();
            }
        } catch (error) {
            console.error("Error updating alert rule:", error);
        } finally {
            setUpdatingId(null);
        }
    };

    const handleDelete = async (ruleId) => {
        const confirmed = window.confirm(
            "Are you sure you want to delete this alert rule?"
        );

        if (!confirmed) {
            return;
        }

        try {
            setUpdatingId(ruleId);

            await deleteAlertRule(ruleId);

            if (onRulesChange) {
                await onRulesChange();
            }
        } catch (error) {
            console.error("Error deleting alert rule:", error);
        } finally {
            setUpdatingId(null);
        }
    };

    if (!rules.length) {
        return (
            <div className="alerts-empty">
                <h3>No alert rules yet</h3>
                <p>
                    Create your first alert rule to start
                    monitoring your devices.
                </p>
            </div>
        );
    }

    return (
        <div className="rules-list">
            {rules.map((rule) => {
                const metric = METRIC_LABELS[rule.metric] || rule.metric;
                const condition = CONDITION_LABELS[rule.condition] || rule.condition;
                const severity = SEVERITY_LABELS[rule.severity] || rule.severity;

                let target = "All devices";

                if (rule.device_name) {
                    target = `Device: ${rule.device_name}`;
                } else if (rule.room_name) {
                    target = `Room: ${rule.room_name}`;
                }

                return (
                    <article className="rule-card" key={rule.id}>
                        <div className="rule-card-header">
                            <h3 className="rule-card-title">{rule.name}</h3>
                            <span className={`rule-severity ${rule.severity}`}>
                                {severity}
                            </span>
                        </div>

                        <div className="rule-card-condition">
                            <strong>{metric}</strong> {condition}{" "}
                            <strong>{rule.threshold}</strong>
                        </div>

                        <div className="rule-card-target">{target}</div>

                        <div className="rule-card-footer">
                            {rule.enabled ? (
                                <span className="rule-enabled">● Enabled</span>
                            ) : (
                                <span className="rule-disabled">● Disabled</span>
                            )}

                            <div className="rule-actions">
                                <button
                                    type="button"
                                    className="rule-action-btn"
                                    disabled={updatingId === rule.id}
                                    onClick={() => handleToggle(rule)}
                                >
                                    {updatingId === rule.id ? "..." : rule.enabled ? "Disable" : "Enable"}
                                </button>

                                <button
                                    type="button"
                                    className="rule-action-btn delete"
                                    disabled={updatingId === rule.id}
                                    onClick={() => handleDelete(rule.id)}
                                >
                                    Delete
                                </button>
                            </div>
                        </div>
                    </article>
                );
            })}
        </div>
    );
};


/* =========================================================
   CREATE RULE MODAL
========================================================= */

const CreateAlertRule = ({ onClose, onCreated }) => {
    const [formData, setFormData] = useState({
        name: "",
        metric: "power",
        condition: ">",
        threshold: "",
        severity: "medium",
        enabled: true,
    });

    const [error, setError] = useState("");
    const [submitting, setSubmitting] = useState(false);

    const handleChange = (event) => {
        const { name, value, type, checked } = event.target;

        setFormData((current) => ({
            ...current,
            [name]: type === "checkbox" ? checked : value,
        }));
    };

    const setField = (name) => (value) => {
        setFormData((current) => ({ ...current, [name]: value }));
    };

    const handleSubmit = async (event) => {
        event.preventDefault();
        setError("");

        if (!formData.name.trim()) {
            setError("Please enter a rule name.");
            return;
        }

        if (formData.threshold === "" || Number.isNaN(Number(formData.threshold))) {
            setError("Please enter a valid threshold.");
            return;
        }

        try {
            setSubmitting(true);

            await createAlertRule({
                name: formData.name.trim(),
                metric: formData.metric,
                condition: formData.condition,
                threshold: Number(formData.threshold),
                severity: formData.severity,
                enabled: formData.enabled,
            });

            if (onCreated) {
                await onCreated();
            }
        } catch (err) {
            console.error("Error creating alert rule:", err);

            setError(
                err?.response?.data
                    ? JSON.stringify(err.response.data)
                    : "Unable to create the alert rule."
            );
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div
            className="rules-modal-overlay"
            onMouseDown={(event) => {
                if (event.target === event.currentTarget) {
                    onClose();
                }
            }}
        >
            <div className="rules-modal">
                <div className="rules-modal-header">
                    <h2>Create alert rule</h2>
                    <button type="button" className="rules-modal-close" onClick={onClose}>
                        ×
                    </button>
                </div>

                <form className="rule-form" onSubmit={handleSubmit}>
                    {/* NAME */}
                    <div className="rule-form-group">
                        <label htmlFor="rule-name">Rule name</label>
                        <input
                            id="rule-name"
                            name="name"
                            type="text"
                            value={formData.name}
                            onChange={handleChange}
                            placeholder="e.g. High AC Power"
                        />
                    </div>

                    {/* METRIC */}
                    <CustomSelect
                        id="rule-metric"
                        label="Metric"
                        value={formData.metric}
                        options={METRIC_OPTIONS}
                        onChange={setField("metric")}
                        width="100%"
                    />

                    {/* CONDITION */}
                    <CustomSelect
                        id="rule-condition"
                        label="Condition"
                        value={formData.condition}
                        options={CONDITION_OPTIONS}
                        onChange={setField("condition")}
                        width="100%"
                    />

                    {/* THRESHOLD */}
                    <div className="rule-form-group">
                        <label htmlFor="rule-threshold">Threshold</label>
                        <input
                            id="rule-threshold"
                            name="threshold"
                            type="number"
                            step="any"
                            value={formData.threshold}
                            onChange={handleChange}
                            placeholder="e.g. 5000"
                        />
                    </div>

                    {/* SEVERITY */}
                    <CustomSelect
                        id="rule-severity"
                        label="Severity"
                        value={formData.severity}
                        options={SEVERITY_OPTIONS}
                        onChange={setField("severity")}
                        width="100%"
                    />

                    {/* ENABLED */}
                    <label className="rule-form-checkbox">
                        <input
                            type="checkbox"
                            name="enabled"
                            checked={formData.enabled}
                            onChange={handleChange}
                        />
                        Enable this rule
                    </label>

                    {error && <div className="rule-error">{error}</div>}

                    <div className="rule-form-actions">
                        <button
                            type="button"
                            className="rule-cancel-btn"
                            onClick={onClose}
                            disabled={submitting}
                        >
                            Cancel
                        </button>
                        <button type="submit" className="rule-submit-btn" disabled={submitting}>
                            {submitting ? "Creating..." : "Create rule"}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};


/* =========================================================
   MAIN COMPONENT
========================================================= */

const AlertRules = ({ mode, rules = [], onRulesChange, onClose, onCreated }) => {
    if (mode === "create") {
        return <CreateAlertRule onClose={onClose} onCreated={onCreated} />;
    }

    return <AlertRulesList rules={rules} onRulesChange={onRulesChange} />;
};

export default AlertRules;