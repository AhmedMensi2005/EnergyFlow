import AnalyticsFilters from "../components/chartFilter";
import "./style.css";
import { FiDownload } from "react-icons/fi";

function AnalyticsHeader({
    period,
    setPeriod,
    metric,
    setMetric,
    onExport,
}) {

    return (
        <div className="analytics-header">

            

            <div className="analytics-header-filters">

                <AnalyticsFilters
                    period={period}
                    setPeriod={setPeriod}
                    metric={metric}
                    setMetric={setMetric}
                />

            </div>

            <button className="export-btn" onClick={onExport}>
                <FiDownload />
                Export Data
            </button>

        </div>
    );
}

export default AnalyticsHeader;
