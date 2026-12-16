import { useState, useEffect } from "react";

import { getConsumptionAnalytics } from "../../../services/analytics.js";
import ConsumptionChart from "../components/chart.jsx";

import "./style.css";

const METRIC_TITLES = {
    energy: {
        title: "Total Energy Consumption",
        subtitle: "Energy consumption over time",
    },
    power: {
        title: "Total Power Consumption",
        subtitle: "Power consumption over time",
    },
    price: {
        title: "Total Cost",
        subtitle: "Electricity cost over time (STEG tariff)",
    },
};

function ConsumptionSection({period, metric}) {

    const [data, setData] = useState([]);
    const [unit, setUnit] = useState("kWh");

    const loadConsumption = async () => {
        try {
            const response = await getConsumptionAnalytics(period,metric);
            setData(response.data || []);
            setUnit(response.unit || "kWh");
        } catch (error) {
            console.error("Error loading consumption analytics:",error);
        } 
    };

    useEffect(() => {
        loadConsumption();
    }, [period, metric]);

    const copy = METRIC_TITLES[metric] || METRIC_TITLES.energy;

    return (
        <section className="consumption-section">

            <div className="consumption-header">

                <div className="consumption-title">

                    <h2>
                        {copy.title}
                    </h2>

                    <p>
                        {copy.subtitle}
                    </p>

                </div>

            </div>

            <div className="consumption-chart">

                <ConsumptionChart
                    data={data}
                    metric={metric}
                    unit={unit}
                />

            </div>

        </section>
    );
}

export default ConsumptionSection;
