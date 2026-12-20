import PieChart from "../components/pieChart.jsx";

import { useState, useEffect } from "react";
import { getRoomDistributionAnalytics } from "../../../services/analytics.js";

import "./style.css";

const METRIC_COPY = {
    energy: { title: "Energy Distribution by Room", unit: "kWh", label: "Consumption" },
    power: { title: "Power Distribution by Room", unit: "kW", label: "Power" },
    price: { title: "Cost Distribution by Room", unit: "DT", label: "Cost" },
};

function RoomDistributionSection({ period, metric }) {

    const [data, setData] = useState([]);
    const [unit, setUnit] = useState("kWh");

    const loadRoomDistribution = async () => {
        try {
            const response = await getRoomDistributionAnalytics(period, metric);
            setData(response.data || []);
            setUnit(response.unit || "kWh");
        } catch (error) {
            console.error(
                "Error loading distribution analytics:",
                error
            );
        }
    };

    useEffect(() => {
        loadRoomDistribution();
    }, [period, metric]);

    const copy = METRIC_COPY[metric] || METRIC_COPY.energy;

    return (

        <section className="analytics-room-distribution-section">

            <div className="analytics-room-distribution-header">

                <div>

                    <h2>
                        {copy.title}
                    </h2>

                    <p>
                        {metric === "price"
                            ? "Share of total cost by room"
                            : "Share of total energy consumption by room"}
                    </p>

                </div>

            </div>

            <div className="analytics-room-distribution-chart">

                <PieChart
                    data={data}
                    unit={unit}
                />

            </div>

        </section>

    );
}
export default RoomDistributionSection
