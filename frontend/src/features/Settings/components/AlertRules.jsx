import { useEffect, useState } from "react";
import {
    FiActivity,
    FiBatteryCharging,
    FiDroplet,
    FiEdit2,
    FiThermometer,
    FiWind,
    FiZap,
} from "react-icons/fi";
import {
    createAlertRule,
    updateAlertRule,
    deleteAlertRule,
} from "../../../services/alertService";
import { getDevices } from "../../../services/devices";
import { getRooms } from "../../../services/rooms";
import CustomSelect from "../../../shared/CustomSelect/CustomSelect";
import ConfirmModal from "./ConfirmModal";

const RULE_TYPE_LABELS = {
    threshold: "Threshold",
    max_duration: "Max operating duration",
    shutdown_time: "Operating time window",
};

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

const METRIC_ICONS = {
    power: FiZap,
    energy_total: FiBatteryCharging,
    energy_delta: FiBatteryCharging,
    energy_saved: FiBatteryCharging,
    power_energy: FiBatteryCharging,
    temperature: FiThermometer,
    target_temperature: FiThermometer,
    humidity: FiDroplet,
    filter_usage: FiWind,
};

const RULE_TYPE_META = {
    threshold: {
        cardClass: "rule-card-threshold",
    },
    max_duration: {
        cardClass: "rule-card-duration",
    },
    shutdown_time: {
        cardClass: "rule-card-window",
    },
};

// Option lists for the CustomSelect dropdowns, derived from the same
// label maps used elsewhere so metric/severity names never drift apart.
const RULE_TYPE_OPTIONS = Object.entries(RULE_TYPE_LABELS).map(([value, label]) => ({ value, label }));

const METRIC_OPTIONS = Object.entries(METRIC_LABELS).map(([value, label]) => ({ value, label }));

const CONDITION_OPTIONS = [
    { value: ">", label: "Greater than" },
    { value: "<", label: "Less than" },
    { value: ">=", label: "Greater than or equal" },
    { value: "<=", label: "Less than or equal" },
];

const SEVERITY_OPTIONS = Object.entries(SEVERITY_LABELS).map(([value, label]) => ({ value, label }));

const TARGET_OPTIONS = [
    { value: "all", label: "All devices" },
    { value: "room", label: "Specific room" },
    { value: "device", label: "Specific device" },
];

const formatTime = (value, fallback = "—") => {
    if (!value) {
        return fallback;
    }

    return String(value).slice(0, 5);
};

const buildInitialFormData = (rule) => {
    if (!rule) {
        return {
            name: "",
            rule_type: "threshold",
            metric: "power",
            condition: ">",
            threshold: "",
            start_time: "08:00",
            shutdown_time: "18:00",
            severity: "medium",
            enabled: true,
            targetType: "all",
            room: "",
            device: "",
        };
    }

    const ruleType = rule.rule_type || "threshold";

    let targetType = "all";
    if (rule.device) {
        targetType = "device";
    } else if (rule.room) {
        targetType = "room";
    }

    const thresholdValue = ruleType === "shutdown_time"
        ? ""
        : rule.threshold !== null && rule.threshold !== undefined
            ? String(rule.threshold)
            : "";

    return {
        name: rule.name || "",
        rule_type: ruleType,
        metric: rule.metric || "power",
        condition: rule.condition || ">",
        threshold: thresholdValue,
        start_time: rule.start_time
            ? String(rule.start_time).slice(0, 5)
            : "00:00",
        shutdown_time: rule.shutdown_time
            ? String(rule.shutdown_time).slice(0, 5)
            : "18:00",
        severity: rule.severity || "medium",
        enabled: rule.enabled !== false,
        targetType,
        room: rule.room ? String(rule.room) : "",
        device: rule.device ? String(rule.device) : "",
    };
};


/* =========================================================
   RULE LIST
========================================================= */

const AlertRulesList = ({
    rules = [],
    onRulesChange,
    onEdit,
}) => {
    const [updatingId, setUpdatingId] = useState(null);
    const [confirmAction, setConfirmAction] = useState(null);

    const executeConfirmedAction = async () => {
        if (!confirmAction) {
            return;
        }

        const { type, rule } = confirmAction;

        try {
            setUpdatingId(rule.id);

            if (type === "toggle") {
                await updateAlertRule(rule.id, {
                    enabled: !rule.enabled,
                });
            } else if (type === "delete") {
                await deleteAlertRule(rule.id);
            }

            if (onRulesChange) {
                await onRulesChange();
            }
        } catch (error) {
            console.error("Error updating alert rule:", error);
        } finally {
            setUpdatingId(null);
            setConfirmAction(null);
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

    const confirmRule = confirmAction?.rule;

    let confirmTitle = "";
    let confirmMessage = "";
    let confirmLabel = "Confirm";
    let confirmVariant = "primary";

    if (confirmAction) {
        if (confirmAction.type === "delete") {
            confirmTitle = "Delete alert rule";
            confirmMessage = `Are you sure you want to delete "${confirmRule.name}"? This action cannot be undone.`;
            confirmLabel = "Delete rule";
            confirmVariant = "danger";
        } else {
            confirmTitle = confirmRule.enabled
                ? "Disable alert rule"
                : "Enable alert rule";
            confirmMessage = `Are you sure you want to ${
                confirmRule.enabled ? "disable" : "enable"
            } "${confirmRule.name}"?`;
            confirmLabel = confirmRule.enabled ? "Disable" : "Enable";
            confirmVariant = "primary";
        }
    }

    return (
        <>
            <div className="rules-list">
                {rules.map((rule) => {
                    const ruleType = rule.rule_type || "threshold";
                    const metric = METRIC_LABELS[rule.metric] || rule.metric;
                    const condition = CONDITION_LABELS[rule.condition] || rule.condition;
                    const severity = SEVERITY_LABELS[rule.severity] || rule.severity;
                    const typeMeta = RULE_TYPE_META[ruleType] || RULE_TYPE_META.threshold;
                    const MetricIcon = METRIC_ICONS[rule.metric] || FiActivity;

                    let target = "All devices";

                    if (rule.device_name) {
                        target = `Device: ${rule.device_name}`;
                    } else if (rule.room_name) {
                        target = `Room: ${rule.room_name}`;
                    }

                    let conditionContent;

                    if (ruleType === "max_duration") {
                        conditionContent = (
                            <>
                                Operating duration &gt;{" "}
                                <strong>{rule.threshold}</strong> hours
                            </>
                        );
                    } else if (ruleType === "shutdown_time") {
                        conditionContent = (
                            <>
                                AC should be on between{" "}
                                <strong>{formatTime(rule.start_time, "00:00")}</strong>{" "}
                                and{" "}
                                <strong>{formatTime(rule.shutdown_time)}</strong>
                            </>
                        );
                    } else {
                        conditionContent = (
                            <>
                                <MetricIcon
                                    className="rule-condition-icon"
                                    aria-hidden="true"
                                />
                                <strong>{metric}</strong> {condition}{" "}
                                <strong>{rule.threshold}</strong>
                            </>
                        );
                    }

                    return (
                        <article
                            className={`rule-card ${typeMeta.cardClass}`}
                            key={rule.id}
                        >
                            <div className="rule-card-header">
                                <div className="rule-card-title-content">
                                    <h3 className="rule-card-title">{rule.name}</h3>
                                    <span className="rule-card-type-label">
                                        {RULE_TYPE_LABELS[ruleType] || ruleType}
                                    </span>
                                </div>

                                <div className="rule-card-header-actions">
                                    <span className={`rule-severity ${rule.severity}`}>
                                        {severity}
                                    </span>

                                    <button
                                        type="button"
                                        className="rule-edit-btn"
                                        title="Edit rule"
                                        aria-label={`Edit ${rule.name}`}
                                        disabled={updatingId === rule.id}
                                        onClick={() => onEdit?.(rule)}
                                    >
                                        <FiEdit2 />
                                    </button>
                                </div>
                            </div>

                            <div className="rule-card-condition">
                                {conditionContent}
                            </div>

                            <div className="rule-card-target">
                                Apply to: {target}
                            </div>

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
                                        onClick={() => setConfirmAction({
                                            type: "toggle",
                                            rule,
                                        })}
                                    >
                                        {updatingId === rule.id ? "..." : rule.enabled ? "Disable" : "Enable"}
                                    </button>

                                    <button
                                        type="button"
                                        className="rule-action-btn delete"
                                        disabled={updatingId === rule.id}
                                        onClick={() => setConfirmAction({
                                            type: "delete",
                                            rule,
                                        })}
                                    >
                                        Delete
                                    </button>
                                </div>
                            </div>
                        </article>
                    );
                })}
            </div>

            {confirmAction && (
                <ConfirmModal
                    title={confirmTitle}
                    message={confirmMessage}
                    confirmLabel={confirmLabel}
                    cancelLabel="Cancel"
                    variant={confirmVariant}
                    loading={updatingId === confirmRule.id}
                    onConfirm={executeConfirmedAction}
                    onCancel={() => setConfirmAction(null)}
                />
            )}
        </>
    );
};


/* =========================================================
   CREATE / EDIT RULE MODAL
========================================================= */

const RuleFormModal = ({ onClose, onSaved, rule = null }) => {
    const isEdit = Boolean(rule?.id);

    const [formData, setFormData] = useState(() => buildInitialFormData(rule));

    const [rooms, setRooms] = useState([]);
    const [devices, setDevices] = useState([]);
    const [error, setError] = useState("");
    const [submitting, setSubmitting] = useState(false);

    useEffect(() => {
        let cancelled = false;

        const loadTargets = async () => {
            try {
                const [roomsData, devicesData] = await Promise.all([
                    getRooms(),
                    getDevices(),
                ]);

                if (cancelled) {
                    return;
                }

                setRooms(
                    Array.isArray(roomsData)
                        ? roomsData
                        : Array.isArray(roomsData?.results)
                            ? roomsData.results
                            : []
                );

                setDevices(
                    Array.isArray(devicesData)
                        ? devicesData
                        : Array.isArray(devicesData?.results)
                            ? devicesData.results
                            : []
                );
            } catch (loadError) {
                console.error("Error loading rooms/devices:", loadError);
            }
        };

        loadTargets();

        return () => {
            cancelled = true;
        };
    }, []);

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

        const thresholdValue = Number(formData.threshold);

        if (formData.rule_type !== "shutdown_time") {
            if (formData.threshold === "" || Number.isNaN(thresholdValue)) {
                setError("Please enter a valid threshold.");
                return;
            }

            if (formData.rule_type === "max_duration" && thresholdValue <= 0) {
                setError("Maximum operating duration must be greater than 0 hours.");
                return;
            }
        }

        if (formData.rule_type === "shutdown_time") {
            if (!formData.start_time || !formData.shutdown_time) {
                setError("Please select the start and end times.");
                return;
            }

            if (formData.start_time === formData.shutdown_time) {
                setError("Start and end times must be different.");
                return;
            }
        }

        if (formData.targetType === "room" && !formData.room) {
            setError("Please select a room.");
            return;
        }

        if (formData.targetType === "device" && !formData.device) {
            setError("Please select a device.");
            return;
        }

        const payload = {
            name: formData.name.trim(),
            rule_type: formData.rule_type,
            metric: "power",
            condition: ">",
            threshold: 0,
            shutdown_time: null,
            start_time: null,
            severity: formData.severity,
            enabled: formData.enabled,
            device: formData.targetType === "device" ? Number(formData.device) : null,
            room: formData.targetType === "room" ? Number(formData.room) : null,
        };

        if (formData.rule_type === "threshold") {
            payload.metric = formData.metric;
            payload.condition = formData.condition;
            payload.threshold = thresholdValue;
        } else if (formData.rule_type === "max_duration") {
            payload.threshold = thresholdValue;
        } else if (formData.rule_type === "shutdown_time") {
            payload.start_time = formData.start_time.length === 5
                ? `${formData.start_time}:00`
                : formData.start_time;
            payload.shutdown_time = formData.shutdown_time.length === 5
                ? `${formData.shutdown_time}:00`
                : formData.shutdown_time;
        }

        try {
            setSubmitting(true);

            if (isEdit) {
                await updateAlertRule(rule.id, payload);
            } else {
                await createAlertRule(payload);
            }

            if (onSaved) {
                await onSaved();
            }
        } catch (err) {
            console.error("Error saving alert rule:", err);

            setError(
                err?.response?.data
                    ? JSON.stringify(err.response.data)
                    : "Unable to save the alert rule."
            );
        } finally {
            setSubmitting(false);
        }
    };

    const roomNameById = Object.fromEntries(
        rooms.map((room) => [String(room.id), room.name])
    );

    const roomOptions = rooms.length
        ? [
            { value: "", label: "Select a room" },
            ...rooms.map((room) => ({
                value: String(room.id),
                label: room.name,
            })),
        ]
        : [{ value: "", label: "No rooms available" }];

    const deviceOptions = devices.length
        ? [
            { value: "", label: "Select a device" },
            ...devices.map((device) => {
                const roomName = roomNameById[String(device.room)];
                const suffix = [
                    device.label,
                    roomName,
                ].filter(Boolean).join(" · ");

                return {
                    value: String(device.id),
                    label: suffix ? `${device.name} (${suffix})` : device.name,
                };
            }),
        ]
        : [{ value: "", label: "No devices available" }];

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
                    <h2>{isEdit ? "Edit alert rule" : "Create alert rule"}</h2>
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

                    {/* RULE TYPE */}
                    <CustomSelect
                        id="rule-type"
                        label="Rule type"
                        value={formData.rule_type}
                        options={RULE_TYPE_OPTIONS}
                        onChange={setField("rule_type")}
                        width="100%"
                    />

                    {/* TARGET */}
                    <CustomSelect
                        id="rule-target"
                        label="Apply to"
                        value={formData.targetType}
                        options={TARGET_OPTIONS}
                        onChange={setField("targetType")}
                        width="100%"
                    />

                    {formData.targetType === "room" && (
                        <CustomSelect
                            id="rule-room"
                            label="Room"
                            value={formData.room}
                            options={roomOptions}
                            onChange={setField("room")}
                            width="100%"
                        />
                    )}

                    {formData.targetType === "device" && (
                        <CustomSelect
                            id="rule-device"
                            label="Device"
                            value={formData.device}
                            options={deviceOptions}
                            onChange={setField("device")}
                            width="100%"
                        />
                    )}

                    {formData.rule_type === "threshold" && (
                        <>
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
                        </>
                    )}

                    {formData.rule_type === "max_duration" && (
                        <div className="rule-form-group">
                            <label htmlFor="rule-threshold">Maximum operating duration (hours)</label>
                            <input
                                id="rule-threshold"
                                name="threshold"
                                type="number"
                                step="any"
                                min="0"
                                value={formData.threshold}
                                onChange={handleChange}
                                placeholder="e.g. 3"
                            />
                        </div>
                    )}

                    {formData.rule_type === "shutdown_time" && (
                        <div className="rule-form-time-row">
                            <div className="rule-form-group">
                                <label htmlFor="rule-start-time">AC should be on from</label>
                                <input
                                    id="rule-start-time"
                                    name="start_time"
                                    type="time"
                                    value={formData.start_time}
                                    onChange={handleChange}
                                />
                            </div>

                            <div className="rule-form-group">
                                <label htmlFor="rule-shutdown-time">AC should be off after</label>
                                <input
                                    id="rule-shutdown-time"
                                    name="shutdown_time"
                                    type="time"
                                    value={formData.shutdown_time}
                                    onChange={handleChange}
                                />
                            </div>
                        </div>
                    )}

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
                            {submitting
                                ? (isEdit ? "Saving..." : "Creating...")
                                : (isEdit ? "Save changes" : "Create rule")}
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

const AlertRules = ({
    mode,
    rule = null,
    rules = [],
    onRulesChange,
    onClose,
    onCreated,
    onSaved,
    onEdit,
}) => {
    if (mode === "create" || mode === "edit") {
        return (
            <RuleFormModal
                rule={mode === "edit" ? rule : null}
                onClose={onClose}
                onSaved={onSaved || onCreated}
            />
        );
    }

    return (
        <AlertRulesList
            rules={rules}
            onRulesChange={onRulesChange}
            onEdit={onEdit}
        />
    );
};

export default AlertRules;
