import { useState } from "react";
import EnergyOverviewChart from "../components/EnergyOverviewChart";

import "./style.css";

const METRIC_LABELS = {
    energy: "Energy Overview",
    power: "Power Overview",
    price: "Cost Overview",
};

function EnergyOverviewSection() {
    const [metric, setMetric] = useState("energy");
    const [totalCost, setTotalCost] = useState(0);

    return (
        <section className="energy-overview">

            <div className="section-header">

                <div>
                    <h2>{METRIC_LABELS[metric]}</h2>

                    {metric === "price" && (
                        <p>
                            Total cost: {Number(totalCost).toFixed(2)} DT
                        </p>
                    )}
                </div>

                <div className="metric-navigation">

                    <button
                        type="button"
                        className={`metric-option ${
                            metric === "energy" ? "active" : ""
                        }`}
                        onClick={() => setMetric("energy")}
                    >
                        Energy
                    </button>

                    <button
                        type="button"
                        className={`metric-option ${
                            metric === "power" ? "active" : ""
                        }`}
                        onClick={() => setMetric("power")}
                    >
                        Power
                    </button>

                    <button
                        type="button"
                        className={`metric-option ${
                            metric === "price" ? "active" : ""
                        }`}
                        onClick={() => setMetric("price")}
                    >
                        Price
                    </button>

                </div>

            </div>

            <div className="energy-overview-chart">

                <EnergyOverviewChart
                    metric={metric}
                    onTotal={setTotalCost}
                />

            </div>

        </section>
    );
}

export default EnergyOverviewSection;
