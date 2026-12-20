import ConsumptionBarChart from "../components/barChart.jsx";

import { useState, useEffect } from "react";
import { getTopDevicesAnalytics } from "../../../services/analytics.js";

import "./style.css";

const METRIC_COPY = {
    energy: { title: "Energy consumption by device", unit: "kWh", label: "Energy" },
    power: { title: "Power consumption by device", unit: "kW", label: "Power" },
    price: { title: "Cost by device", unit: "DT", label: "Cost" },
};

function DeviceConsumptionSection({ period, metric }) {

    const [data, setData] = useState([]);
    const [unit, setUnit] = useState("kWh");

    const loadTopDevices = async () => {
        try {
            const response = await getTopDevicesAnalytics(period,metric);
            setData(response.data || []);
            setUnit(response.unit || "kWh");
        } catch (error) {
            console.error("Error loading devices analytics:",error);
        } 
    };

    useEffect(() => {
        loadTopDevices();
    }, [period, metric]);

    const copy = METRIC_COPY[metric] || METRIC_COPY.energy;

    return (
        <section className="consumption-section">

            <div className="section-header">
                <div>
                    <h2>{copy.title}</h2>
                    <span>{metric === "price" ? "Cost per device" : "Consumption per device"}</span>
                </div>
            </div>

            <ConsumptionBarChart
                data={data}
                dataKey="consumption"
                unit={unit}
                label={copy.label}
            />

        </section>
    );
}

export default DeviceConsumptionSection;
