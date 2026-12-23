import { useEffect, useState } from "react";
import { FiPlus } from "react-icons/fi";

import {
    getAlertRules,
    getAlertSettings,
    updateAlertSettings,
} from "../../services/alertService";

import AlertRules from "./components/AlertRules";
import CustomSelect from "../../shared/CustomSelect/CustomSelect";

import "./style.css";


const RULE_TYPE_FILTER_OPTIONS = [
    { value: "all", label: "All types" },
    { value: "threshold", label: "Threshold" },
    { value: "max_duration", label: "Max operating duration" },
    { value: "shutdown_time", label: "Operating time window" },
];

const Settings = () => {
    const [rules, setRules] = useState([]);
    const [rulesLoading, setRulesLoading] = useState(true);
    const [showRulesModal, setShowRulesModal] = useState(false);
    const [editingRule, setEditingRule] = useState(null);
    const [ruleTypeFilter, setRuleTypeFilter] = useState("all");

    const [criticalEmailEnabled, setCriticalEmailEnabled] = useState(false);
    const [emailSettingLoading, setEmailSettingLoading] = useState(true);
    const [emailSettingUpdating, setEmailSettingUpdating] = useState(false);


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
       LOAD ALERT EMAIL SETTINGS
    ===================================================== */

    const loadAlertSettings = async () => {
        try {
            const data = await getAlertSettings();

            setCriticalEmailEnabled(
                Boolean(data?.critical_email_enabled)
            );
        } catch (error) {
            console.error("Error loading alert settings:", error);
        } finally {
            setEmailSettingLoading(false);
        }
    };


    /* =====================================================
       INITIAL LOAD
    ===================================================== */

    useEffect(() => {
        loadRules();
        loadAlertSettings();
    }, []);


    /* =====================================================
       TOGGLE CRITICAL ALERT EMAILS
    ===================================================== */

    const handleToggleCriticalEmail = async () => {
        if (emailSettingLoading || emailSettingUpdating) {
            return;
        }

        const nextValue = !criticalEmailEnabled;

        setCriticalEmailEnabled(nextValue);
        setEmailSettingUpdating(true);

        try {
            const data = await updateAlertSettings({
                critical_email_enabled: nextValue,
            });

            setCriticalEmailEnabled(
                Boolean(data?.critical_email_enabled)
            );
        } catch (error) {
            console.error("Error updating alert settings:", error);
            setCriticalEmailEnabled(!nextValue);
        } finally {
            setEmailSettingUpdating(false);
        }
    };


    /* =====================================================
       RULE CREATED
    ===================================================== */

    const handleRuleCreated = async () => {
        setShowRulesModal(false);
        setEditingRule(null);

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

    const filteredRules = ruleTypeFilter === "all"
        ? rules
        : rules.filter(
            (rule) => (rule.rule_type || "threshold") === ruleTypeFilter
        );


    return (
        <div className="settings-page">

            <main className="settings-content">

                {/* =================================================
                    CRITICAL ALERT EMAILS
                ================================================= */}

                <div className="critical-email-setting">
                    <div className="critical-email-setting-text">
                        <p className="critical-email-setting-description">
                            Notify critical alerts by mail
                        </p>
                    </div>

                    <button
                        type="button"
                        role="switch"
                        aria-checked={criticalEmailEnabled}
                        aria-label="Notify critical alerts by mail"
                        title={
                            criticalEmailEnabled
                                ? "Critical alert emails are enabled"
                                : "Critical alert emails are disabled"
                        }
                        className={`critical-email-switch ${
                            criticalEmailEnabled ? "on" : ""
                        }`}
                        onClick={handleToggleCriticalEmail}
                        disabled={
                            emailSettingLoading ||
                            emailSettingUpdating
                        }
                    >
                        <span />
                    </button>
                </div>


                {/* =================================================
                    ALERT RULES
                ================================================= */}

                <section className="settings-section">

                    <div className="settings-section-header">

                        <div>
                            <h2 className="settings-section-title">
                                Alert rules
                            </h2>
                        </div>


                        <div className="settings-section-actions">
                            <div className="rule-type-filter">
                                <CustomSelect
                                    id="rule-type-filter"
                                    label="Rule type"
                                    value={ruleTypeFilter}
                                    options={RULE_TYPE_FILTER_OPTIONS}
                                    onChange={setRuleTypeFilter}
                                    width="210px"
                                    height="36px"
                                />
                            </div>

                            <button
                                type="button"
                                className="create-rule-btn"
                                onClick={() => {
                                    setEditingRule(null);
                                    setShowRulesModal(true);
                                }}
                            >
                                <FiPlus />

                                Create alert rule
                            </button>
                        </div>

                    </div>


                    {rulesLoading ? (
                        <div className="settings-empty">
                            <p>Loading alert rules...</p>
                        </div>
                    ) : rules.length > 0 && filteredRules.length === 0 ? (
                        <div className="settings-empty">
                            <p>No alert rules match this rule type.</p>
                        </div>
                    ) : (
                        <AlertRules
                            rules={filteredRules}
                            onRulesChange={handleRulesChange}
                            onEdit={setEditingRule}
                        />
                    )}

                </section>

            </main>


            {/* =================================================
                CREATE RULE MODAL
            ================================================= */}

            {(showRulesModal || editingRule) && (
                <AlertRules
                    mode={editingRule ? "edit" : "create"}
                    rule={editingRule}
                    onClose={() => {
                        setShowRulesModal(false);
                        setEditingRule(null);
                    }}
                    onCreated={handleRuleCreated}
                    onSaved={handleRuleCreated}
                />
            )}

        </div>
    );
};


export default Settings;