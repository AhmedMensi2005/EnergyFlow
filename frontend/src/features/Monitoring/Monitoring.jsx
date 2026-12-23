import { useEffect, useState } from "react";

import DeviceCard from "./components/DeviceCard";
import DevicesHeader from "../Devices/components/header";
import LoadingSpinner from "../../shared/LoadingSpinner/LoadingSpinner";

import "./Monitoring.css";

import { getDevices } from "../../services/devices";
import {
    getLatestMeasurements,
    getDeviceChart,
} from "../../services/measurements";


export default function Monitoring() {

    const [devices, setDevices] = useState([]);
    const [loading, setLoading] = useState(true);

    // header controls
    const [search, setSearch] = useState("");
    const [sort, setSort] = useState("name");
    const [sortSens, setSortSens] = useState("Ascendent");
    const [statusFilter, setStatusFilter] = useState("active");


    const loadData = async () => {
        setLoading(true);

        try {
            const ordering =
                sortSens === "Ascendent"
                    ? sort
                    : `-${sort}`;

            const devicesData = await getDevices({
                search,
                ordering,
                status: statusFilter === "all" ? "" : statusFilter,
            });
            const measurementsData = await getLatestMeasurements();

            const mergedDevices = await Promise.all(
                devicesData.map(async (device) => {

                    const measurement =
                        measurementsData.find(
                            (m) => m.device === device.id
                        ) || {};

                    const chart = await getDeviceChart(device.id);

                    return {
                        ...device,
                        measurement,
                        chart,
                    };
                })
            );

            setDevices(mergedDevices);

        } catch (error) {
            console.error(
                "Error loading monitoring data:",
                error
            );

        } finally {
            setLoading(false);
        }
    };


    useEffect(() => {
        loadData();
    }, [search, sort, sortSens, statusFilter]);


    return (
        <div className="monitoring-page">

            <DevicesHeader
                search={search}
                setSearch={setSearch}
                sort={sort}
                setSort={setSort}
                sortSens={sortSens}
                setSortSens={setSortSens}
                statusFilter={statusFilter}
                setStatusFilter={setStatusFilter}
            />

            <div className="monitoring-content">

                <div className="fade-top"></div>

                {loading ? (
                    <div className="monitoring-loading">
                        <LoadingSpinner text="Loading monitoring data..." />
                    </div>
                ) : (
                    <div className="devices-container-cards">

                        {devices.map((device) => (
                            <DeviceCard
                                key={device.id}
                                device={device}
                                measurement={device.measurement}
                                chartData={device.chart}
                            />
                        ))}

                    </div>
                )}

                <div className="fade-bottom"></div>

            </div>

        </div>
    );
}