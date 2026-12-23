
import { useEffect, useRef, useState } from "react";
import "./style.css";
import { FiEdit2 } from "react-icons/fi";
import { getRoom } from "../../../services/rooms";

import {
    sendSmartThingsChange,
    updateDeviceInDatabase,
    updateLatestMeasurement,
} from "../../../services/deviceControls";

const MIN_TEMP = 16;
const MAX_TEMP = 30;
const CHANGE_DELAY = 3000;

const chipGroups = [
    {
        label: "Mode",
        field: "mode",
        measurementField: "mode",
        fallback: "auto",
        options: ["auto", "cool", "heat", "dry", "wind"],
        labels: { wind: "fan" },
    },
    {
        label: "Fan speed",
        field: "fan_speed",
        measurementField: "fan_mode",
        fallback: "auto",
        options: ["auto", "low", "medium", "high"],
    },
    {
        label: "Oscillation",
        field: "fan_oscillation_mode",
        measurementField: "swing_mode",
        fallback: "fixed",
        options: ["fixed", "vertical", "horizontal", "all"],
    },
];

function DeviceItem({ device, onEdit, onRefresh }) {
    const roomId = device.room?.id ?? device.room;

    const [room, setRoom] = useState(
        typeof device.room === "object" ? device.room : null
    );

    const [measurement, setMeasurement] = useState(
        device.measurement || {}
    );

    const [powerState, setPowerState] = useState(
        device.last_operating_state?.toLowerCase() === "on"
    );

    const [pendingChanges, setPendingChanges] = useState({});
    const [saving, setSaving] = useState(false);
    const [controlError, setControlError] = useState("");

    const timerRef = useRef(null);
    const pendingRef = useRef({});
    const originalRef = useRef(null);
    const savingRef = useRef(false);

    useEffect(() => {
        if (!roomId) {
            setRoom(null);
            return undefined;
        }

        let cancelled = false;

        getRoom(roomId)
            .then((response) => {
                if (!cancelled) setRoom(response);
            })
            .catch(console.error);

        return () => {
            cancelled = true;
        };
    }, [roomId]);

    // Update saved values when this device is refreshed by the parent.
    useEffect(() => {
        setMeasurement(device.measurement || {});
        setPowerState(
            device.last_operating_state?.toLowerCase() === "on"
        );
    }, [
        device.id,
        device.measurement,
        device.last_operating_state,
    ]);

    // Clear pending timeout when component is unmounted.
    useEffect(() => {
        return () => {
            clearTimeout(timerRef.current);
        };
    }, []);

    const normalizeMode = (value) =>
        value === "fan" ? "wind" : value || "auto";

    const getSavedValues = () => ({
        power: powerState,
        target_temperature:
            measurement.target_temperature ??
            measurement.temperature ??
            24,
        mode: normalizeMode(measurement.mode),
        fan_speed: measurement.fan_mode ?? "auto",
        fan_oscillation_mode:
            measurement.swing_mode ?? "fixed",
    });

    const clearPendingTimer = () => {
        clearTimeout(timerRef.current);
    };

    const applyPendingChanges = async () => {
        const changes = { ...pendingRef.current };

        if (!Object.keys(changes).length || savingRef.current) return;

        savingRef.current = true;
        setSaving(true);
        setControlError("");

        const applied = {};

        try {
            // Send each command to SmartThings first.
            // Update the database only after the command is accepted.
            for (const [field, value] of Object.entries(changes)) {
                await sendSmartThingsChange(device.id, field, value);

                if (field === "power") {
                    await updateDeviceInDatabase(device.id, {
                        last_operating_state: value ? "on" : "off",
                    });

                    setPowerState(value);
                } else {
                    const measurementField = {
                        target_temperature: "target_temperature",
                        mode: "mode",
                        fan_speed: "fan_mode",
                        fan_oscillation_mode: "swing_mode",
                    }[field];

                    await updateLatestMeasurement(device.id, {
                        [measurementField]: value,
                    });

                    setMeasurement((previous) => ({
                        ...previous,
                        [measurementField]: value,
                    }));
                }

                applied[field] = value;
            }

            pendingRef.current = {};
            originalRef.current = null;
            setPendingChanges({});

            if (onRefresh) {
                await onRefresh();
            }
        } catch (error) {
            console.error("Device control failed:", error);

            // Some commands may already have succeeded.
            // Refresh the device to retrieve its actual state.
            pendingRef.current = {};
            originalRef.current = null;
            setPendingChanges({});

            setControlError(
                "A device update failed. The device state is being refreshed."
            );

            if (onRefresh) {
                try {
                    await onRefresh();
                } catch (refreshError) {
                    console.error("Device refresh failed:", refreshError);
                }
            }
        } finally {
            savingRef.current = false;
            setSaving(false);
        }
    };

    // Apply changes silently after 3 seconds.
    const schedulePendingChanges = () => {
        clearTimeout(timerRef.current);

        timerRef.current = setTimeout(() => {
            applyPendingChanges();
        }, CHANGE_DELAY);
    };

    const onControl = (field, value) => {
        if (savingRef.current) return;

        // Capture saved values at the beginning of a batch.
        if (originalRef.current === null) {
            originalRef.current = getSavedValues();
        }

        const nextChanges = { ...pendingRef.current };

        // Clicking the already-saved value cancels that field's change.
        if (value === originalRef.current[field]) {
            delete nextChanges[field];
        } else {
            nextChanges[field] = value;
        }

        pendingRef.current = nextChanges;
        setPendingChanges(nextChanges);
        setControlError("");

        if (!Object.keys(nextChanges).length) {
            clearPendingTimer();
            originalRef.current = null;
            return;
        }

        schedulePendingChanges();
    };

    const status =
        (device.status || "inactive").toLowerCase() === "active"
            ? "active"
            : "inactive";

    const savedTargetTemp =
        measurement.target_temperature ??
        measurement.temperature ??
        24;

    const targetTemp =
        pendingChanges.target_temperature ?? savedTargetTemp;

    const displayedPower =
        pendingChanges.power ?? powerState;

    const savedValues = {
        mode: normalizeMode(measurement.mode),
        fan_speed: measurement.fan_mode ?? "auto",
        fan_oscillation_mode: measurement.swing_mode ?? "fixed",
    };

    return (
        <div
            className={`device-ac-card ${
                displayedPower
                    ? "device-ac-card-on"
                    : "device-ac-card-off"
            }`}
        >
            <div className="device-ac-head">
                <div className="device-ac-id">
                    <button
                        type="button"
                        className="device-ac-edit-btn"
                        onClick={() => onEdit(device)}
                        aria-label="Edit device"
                    >
                        <FiEdit2 />
                    </button>

                    <div>
                        <h2 className="device-ac-title">
                            {device.name}
                        </h2>

                        <p className="device-ac-label">
                            {device.label}
                        </p>
                    </div>
                </div>
            </div>

            <div className="device-ac-power">
                <div className="device-ac-power-info">
                    <span
                        className={`device-ac-power-dot ${
                            displayedPower ? "on" : ""
                        }`}
                    />

                    {displayedPower ? "Running" : "Off"} ·{" "}
                    {measurement.power ?? "--"} W
                </div>

                <button
                    type="button"
                    role="switch"
                    aria-label="AC power"
                    aria-checked={displayedPower}
                    disabled={saving}
                    className={`device-ac-switch ${
                        displayedPower ? "on" : ""
                    }`}
                    onClick={() =>
                        onControl("power", !displayedPower)
                    }
                >
                    <span />
                </button>
            </div>

            <div className="device-ac-controls">
                <div>
                    <span className="device-ac-control-label">
                        Target temperature
                    </span>

                    <div className="device-ac-stepper">
                        <button
                            type="button"
                            disabled={
                                !displayedPower ||
                                targetTemp <= MIN_TEMP ||
                                saving
                            }
                            onClick={() =>
                                onControl(
                                    "target_temperature",
                                    targetTemp - 1
                                )
                            }
                        >
                            −
                        </button>

                        <strong>
                            {targetTemp}°<small>C</small>
                        </strong>

                        <button
                            type="button"
                            disabled={
                                !displayedPower ||
                                targetTemp >= MAX_TEMP ||
                                saving
                            }
                            onClick={() =>
                                onControl(
                                    "target_temperature",
                                    targetTemp + 1
                                )
                            }
                        >
                            +
                        </button>
                    </div>

                    <p className="device-ac-stepper-current">
                        Room now: {measurement.temperature ?? "--"} °C
                    </p>
                </div>

                {chipGroups.map((group) => {
                    const value =
                        pendingChanges[group.field] ??
                        savedValues[group.field];

                    return (
                        <div key={group.field}>
                            <span className="device-ac-control-label">
                                {group.label}
                            </span>

                            <div className="device-ac-chips">
                                {group.options.map((option) => (
                                    <button
                                        key={option}
                                        type="button"
                                        disabled={!displayedPower || saving}
                                        className={`device-ac-chip ${
                                            value === option ? "active" : ""
                                        }`}
                                        onClick={() =>
                                            onControl(group.field, option)
                                        }
                                    >
                                        {group.labels?.[option] ?? option}
                                    </button>
                                ))}
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* Only show an error message if an update fails. */}
            {controlError && (
                <p className="device-ac-error" role="alert">
                    {controlError}
                </p>
            )}

            <div className="device-ac-foot">
                <span>
                    Room: <strong>{room?.name ?? "No room"}</strong>
                </span>

                <strong
                    className={`device-ac-status device-ac-status-${status}`}
                >
                    {status}
                </strong>
            </div>
        </div>
    );
}

export default DeviceItem;
