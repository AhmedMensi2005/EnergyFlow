const AlertCard = ({
    alert,
    onView,
}) => {

    const formatDate = (date) => {

        if (!date) {
            return "—";
        }

        return new Date(date).toLocaleString(
            undefined,
            {
                day: "2-digit",
                month: "short",
                year: "numeric",
                hour: "2-digit",
                minute: "2-digit",
            }
        );

    };


    const formatValue = (value) => {

        if (
            value === null ||
            value === undefined
        ) {
            return "—";
        }

        return Number(value).toLocaleString(
            undefined,
            {
                maximumFractionDigits: 2,
            }
        );

    };


    const severity = alert.severity || "medium";
    const status = alert.status || "new";
    const affectedDevices = alert.affected_devices || [];
    const hasMultipleDevices = affectedDevices.length > 1;
    const whereText = hasMultipleDevices
        ? `${affectedDevices.length} devices`
        : `${alert.device_name || "Unknown device"}${alert.room_name ? ` · ${alert.room_name}` : ""}`;


    return (

        <article
            className={`alert-card ${severity} ${status}`}
            onClick={() => onView?.(alert)}
            onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onView?.(alert);
                }
            }}
            role="button"
            tabIndex={0}
        >
            <span className="alert-dot" aria-hidden="true" />

            <div className="alert-card-main">
                <div className="alert-card-header">
                    <h3>{alert.title}</h3>
                    <span className="alert-card-where">
                        {whereText}
                    </span>
                    <span className={`severity-badge ${severity}`}>
                        {severity}
                    </span>
                </div>

                <p className="alert-message">{alert.message}</p>
            </div>

            <time className="alert-card-time">
                {formatDate(alert.created_at)}
            </time>

            <div className="alert-card-value">
                <strong>{formatValue(alert.current_value)}</strong>
                <small>limit {formatValue(alert.threshold_value)}</small>
            </div>

            <span className="alert-card-arrow" aria-hidden="true">›</span>
        </article>

    );

};


export default AlertCard;
