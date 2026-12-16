import React, { useEffect, useState } from "react";

import { getAlertRules } from "../../services/alertService";

import AlertRules from "./components/AlertRules";

import "./style.css";


const Settings = () => {
    const [rules, setRules] = useState([]);
    const [rulesLoading, setRulesLoading] = useState(true);
    const [showRulesModal, setShowRulesModal] = useState(false);


    /* =====================================================
       LOAD ALERT RULES
    ===================================================== */

    const loadRules = async () => {
        try {
            setRulesLoading(true);

            const data = await getAlertRules();

            const ruleData = Array.isArray(data)
                ? data
                : Array.isArray(data?.results)
                    ? data.results
                    : [];

            setRules(ruleData);
        } catch (error) {
            console.error("Error loading alert rules:", error);
            setRules([]);
        } finally {
            setRulesLoading(false);
        }
    };


    /* =====================================================
       INITIAL LOAD
    ===================================================== */

    useEffect(() => {
        loadRules();
    }, []);


    /* =====================================================
       RULE CREATED
    ===================================================== */

    const handleRuleCreated = async () => {
        setShowRulesModal(false);

        await loadRules();
    };


    /* =====================================================
       RULES CHANGED
    ===================================================== */

    const handleRulesChange = async () => {
        await loadRules();
    };


    /* =====================================================
       RENDER
    ===================================================== */

    return (
        <div className="settings-page">

            <main className="settings-content">

                {/* =================================================
                    ALERT RULES
                ================================================= */}

                <section className="settings-section">

                    <div className="settings-section-header">

                        <div>
                            <h2 className="settings-section-title">
                                Alert rules
                            </h2>

                            <p className="settings-section-subtitle">
                                Configure the rules used to generate alerts.
                            </p>
                        </div>


                        <button
                            type="button"
                            className="create-rule-btn"
                            onClick={() => setShowRulesModal(true)}
                        >
                            <span className="btn-icon">
                                +
                            </span>

                            Create alert rule
                        </button>

                    </div>


                    {rulesLoading ? (
                        <div className="settings-empty">
                            <p>Loading alert rules...</p>
                        </div>
                    ) : (
                        <AlertRules
                            rules={rules}
                            onRulesChange={handleRulesChange}
                        />
                    )}

                </section>

            </main>


            {/* =================================================
                CREATE RULE MODAL
            ================================================= */}

            {showRulesModal && (
                <AlertRules
                    mode="create"
                    onClose={() => setShowRulesModal(false)}
                    onCreated={handleRuleCreated}
                />
            )}

        </div>
    );
};


export default Settings;