import { useState, useEffect } from "react";
import { FiChevronDown } from "react-icons/fi";

import "./style.css";

import { updateDevice } from "../../../services/devices";
import { getRooms } from "../../../services/rooms";
import { updateSmartThingsDevice } from "../../../services/deviceControls";

function getRoomId(room) {
    if (room === null || room === undefined) return null;

    return typeof room === "object" ? room.id ?? null : room;
}

function getErrorMessage(error) {
    const data = error?.response?.data;

    if (typeof data === "string" && data) return data;
    if (data?.error) return data.error;
    if (data?.detail) return data.detail;

    if (data && typeof data === "object") {
        const validationErrors = Object.values(data)
            .flat()
            .filter((value) => typeof value === "string" && value);

        if (validationErrors.length) return validationErrors[0];
    }

    return error?.message || "Failed to update device.";
}

function DeviceFormModal({ device, onClose, onSaved }) {
    const [name, setName] = useState(device?.name || "");
    const [label, setLabel] = useState(device?.label || "");

    const [rooms, setRooms] = useState([]);
    const [roomsLoading, setRoomsLoading] = useState(true);
    const [selectedRoom, setSelectedRoom] = useState(
        getRoomId(device?.room)
    );
    const [roomOpen, setRoomOpen] = useState(false);

    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");

    useEffect(() => {
        let cancelled = false;

        async function loadRooms() {
            try {
                setRoomsLoading(true);
                const response = await getRooms();

                if (!cancelled) setRooms(response);
            } catch (loadError) {
                console.error("Error loading rooms:", loadError);
            } finally {
                if (!cancelled) setRoomsLoading(false);
            }
        }

        loadRooms();

        return () => {
            cancelled = true;
        };
    }, []);

    const selectedRoomObject =
        selectedRoom !== null
            ? rooms.find(
                (room) => String(room.id) === String(selectedRoom)
            )
            : null;

    async function handleSubmit(e) {
        e.preventDefault();

        if (saving) return;

        const trimmedName = name.trim();
        const trimmedLabel = label.trim();

        if (!trimmedName) {
            setError("Device name cannot be empty.");
            return;
        }

        try {
            setSaving(true);
            setError("");

            // Only push the name to SmartThings when it actually changed.
            if (trimmedName !== (device.name || "")) {
                await updateSmartThingsDevice(device.id, trimmedName);
            }

            // The device endpoint accepts partial updates: send editable fields only.
            await updateDevice(device.id, {
                room: selectedRoom ?? null,
                name: trimmedName,
                label: trimmedLabel,
            });

            await onSaved();
            onClose();
        } catch (submitError) {
            console.error("Error updating device:", submitError);
            setError(getErrorMessage(submitError));
        } finally {
            setSaving(false);
        }
    }

    return (
        <div className="modal-overlay">
            <div className="modal">
                <h2>Edit Device</h2>

                <form onSubmit={handleSubmit}>
                    <input
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Device name"
                        required
                    />

                    <input
                        value={label}
                        onChange={(e) => setLabel(e.target.value)}
                        placeholder="Label"
                        required
                    />

                    {/* ROOM SELECTOR */}
                    <div className="room-select-container">
                        <button
                            type="button"
                            className="room-select"
                            onClick={() => setRoomOpen(!roomOpen)}
                        >
                            <span>
                                {selectedRoomObject
                                    ? selectedRoomObject.name
                                    : "No room"}
                            </span>

                            <FiChevronDown
                                className={`room-chevron ${
                                    roomOpen ? "open" : ""
                                }`}
                            />
                        </button>

                        {roomOpen && (
                            <div className="room-menu">
                                <button
                                    type="button"
                                    className={`room-option ${
                                        selectedRoom === null
                                            ? "active"
                                            : ""
                                    }`}
                                    onClick={() => {
                                        setSelectedRoom(null);
                                        setRoomOpen(false);
                                    }}
                                >
                                    No room
                                </button>

                                {roomsLoading ? (
                                    <p className="room-empty">
                                        Loading rooms...
                                    </p>
                                ) : rooms.length === 0 ? (
                                    <p className="room-empty">
                                        No rooms available
                                    </p>
                                ) : (
                                    rooms.map((room) => (
                                        <button
                                            type="button"
                                            key={room.id}
                                            className={`room-option ${
                                                String(room.id) ===
                                                String(selectedRoom)
                                                    ? "active"
                                                    : ""
                                            }`}
                                            onClick={() => {
                                                setSelectedRoom(room.id);
                                                setRoomOpen(false);
                                            }}
                                        >
                                            {room.name}
                                        </button>
                                    ))
                                )}
                            </div>
                        )}
                    </div>

                    {error && (
                        <p className="error-message" role="alert">
                            {error}
                        </p>
                    )}

                    <div className="modal-actions">
                        <button
                            type="button"
                            onClick={onClose}
                            disabled={saving}
                        >
                            Cancel
                        </button>

                        <button type="submit" disabled={saving}>
                            {saving ? "Saving..." : "Save"}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}

export default DeviceFormModal;
