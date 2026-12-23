const ConfirmModal = ({
    title,
    message,
    confirmLabel = "Confirm",
    cancelLabel = "Cancel",
    variant = "primary",
    loading = false,
    onConfirm,
    onCancel,
}) => {
    return (
        <div
            className="confirm-modal-overlay"
            onMouseDown={(event) => {
                if (event.target === event.currentTarget && !loading) {
                    onCancel();
                }
            }}
        >
            <div
                className="confirm-modal"
                role="dialog"
                aria-modal="true"
                aria-labelledby="confirm-modal-title"
            >
                <div className="confirm-modal-header">
                    <h2 id="confirm-modal-title">{title}</h2>
                    <button
                        type="button"
                        className="confirm-modal-close"
                        onClick={onCancel}
                        disabled={loading}
                        aria-label="Close"
                    >
                        ×
                    </button>
                </div>

                <p className="confirm-modal-message">{message}</p>

                <div className="confirm-modal-actions">
                    <button
                        type="button"
                        className="confirm-cancel-btn"
                        onClick={onCancel}
                        disabled={loading}
                    >
                        {cancelLabel}
                    </button>

                    <button
                        type="button"
                        className={`confirm-action-btn ${variant}`}
                        onClick={onConfirm}
                        disabled={loading}
                    >
                        {loading ? "Please wait..." : confirmLabel}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default ConfirmModal;
