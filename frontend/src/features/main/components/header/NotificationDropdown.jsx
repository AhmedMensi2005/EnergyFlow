import { FiCheckCircle, FiX } from "react-icons/fi";

import "./NotifStyle.css";


function NotificationDropdown({
    notifications = [],
    onClose,
    onNotificationClick,
}) {

    const formatDate = (date) => {

        if (!date) {
            return "";
        }

        const value = new Date(date);

        return value.toLocaleString(
            "en-US",
            {
                day: "2-digit",
                month: "short",
                hour: "2-digit",
                minute: "2-digit",
            }
        );
    };


    return (
        <div className="notification-dropdown">

            {/* =================================================
                HEADER
            ================================================= */}

            <div className="notification-header">

                <div>

                    <h3>
                        Notifications
                    </h3>

                    <span>
                        {notifications.length}{" "}
                        {notifications.length === 1
                            ? "notification"
                            : "notifications"
                        }
                    </span>

                </div>


                <button
                    type="button"
                    className="notification-close"
                    onClick={onClose}
                    title="Close"
                >
                    <FiX />
                </button>

            </div>


            {/* =================================================
                LIST
            ================================================= */}

            <div className="notification-list">

                {notifications.length === 0 ? (

                    <div className="notification-empty">

                        <FiCheckCircle />

                        <strong>
                            No notifications
                        </strong>

                        <span>
                            You're all caught up.
                        </span>

                    </div>

                ) : (

                    notifications.map(
                        (notification) => {

                            const isNew =
                                notification.status === "new";

                            return (

                                <button
                                    type="button"
                                    key={notification.id}
                                    className={`notification-item ${
                                        isNew
                                            ? "new"
                                            : ""
                                    }`}
                                    onClick={() =>
                                        onNotificationClick(
                                            notification
                                        )
                                    }
                                >

                                    <div className="notification-content">

                                        <div className="notification-title-row">

                                            <strong>
                                                {notification.title || "Alert"}
                                            </strong>

                                            {isNew && (
                                                <span className="notification-unread-dot" />
                                            )}

                                        </div>


                                        <p>
                                            {notification.message ||
                                                "You have a new alert."}
                                        </p>


                                        <div className="notification-meta">

                                            <span>
                                                {notification.device_name ||
                                                    notification.room_name ||
                                                    "EnergyFlow"}
                                            </span>

                                            <span>
                                                {formatDate(
                                                    notification.created_at
                                                )}
                                            </span>

                                        </div>

                                    </div>

                                </button>

                            );

                        }
                    )

                )}

            </div>

        </div>
    );
}


export default NotificationDropdown;