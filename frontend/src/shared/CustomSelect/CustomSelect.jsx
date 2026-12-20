import { useState, useRef, useEffect } from "react";
import "./style.css";

const CustomSelect = ({
    id,
    label,
    value,
    options,
    onChange,
    width = "180px",
    height = "36px",
}) => {
    const [open, setOpen] = useState(false);
    const wrapperRef = useRef(null);

    const selected = options.find((o) => o.value === value) ?? options[0];

    useEffect(() => {
        const handleClickOutside = (e) => {
            if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
                setOpen(false);
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    return (
        <div className="filter-group" ref={wrapperRef}>
            {label && (
                <label htmlFor={id} className="filter-label">
                    {label}
                </label>
            )}

            <div className="custom-select" style={{ width }}>
                {/* Trigger */}
                <button
                    id={id}
                    type="button"
                    onClick={() => setOpen((o) => !o)}
                    className={`custom-select-trigger ${open ? "is-open" : ""}`}
                    style={{ height }}
                >
                    <span>{selected?.label}</span>
                    <span className={`custom-select-arrow ${open ? "is-open" : ""}`}>
                        ▾
                    </span>
                </button>

                {/* Dropdown panel */}
                {open && (
                    <div className="custom-select-panel">
                        {options.map((opt) => {
                            const isSelected = opt.value === value;
                            return (
                                <button
                                    key={opt.value}
                                    type="button"
                                    onClick={() => {
                                        onChange(opt.value);
                                        setOpen(false);
                                    }}
                                    className={`custom-select-option ${
                                        isSelected ? "is-selected" : ""
                                    }`}
                                >
                                    {opt.label}
                                </button>
                            );
                        })}
                    </div>
                )}
            </div>
        </div>
    );
};

export default CustomSelect;