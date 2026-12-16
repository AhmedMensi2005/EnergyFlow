import ConsumptionBarChart from "../components/barChart.jsx";

import { useState, useEffect } from "react";
import { getTopRoomsAnalytics } from "../../../services/analytics.js";

import "./style.css";

const METRIC_COPY = {
    energy: { title: "Energy intensity by room", unit: "kWh", label: "Energy" },
    power: { title: "Power intensity by room", unit: "kW", label: "Power" },
    price: { title: "Cost by room", unit: "DT", label: "Cost" },
};

function RoomConsumptionSection({ period, metric }) {

    const [data, setData] = useState([]);
    const [unit, setUnit] = useState("kWh");

    const loadTopRooms = async () => {
        try {
            const response = await getTopRoomsAnalytics(period,metric);
            setData(response.data || []);
            setUnit(response.unit || "kWh");
        } catch (error) {
            console.error("Error loading rooms analytics:",error);
        } 
    };

    useEffect(() => {
        loadTopRooms();
    }, [period, metric]);

    const copy = METRIC_COPY[metric] || METRIC_COPY.energy;

    return (
        <section className="consumption-section">

            <div className="section-header">
                <div>
                    <h2>{copy.title}</h2>
                    <span>{metric === "price" ? "Cost per room" : "Consumption per room"}</span>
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

export default RoomConsumptionSection;
