import { useEffect, useState } from "react";

import {
    getProfile,
    updateProfile,
    changePassword
} from "../../services/userService";

import "./style.css";


/* =========================================================
   HELPERS
========================================================= */

const getInitials = (name) => {

    if (!name) {
        return "?";
    }

    return name
        .split(" ")
        .filter(Boolean)
        .map(word => word[0])
        .join("")
        .substring(0, 2)
        .toUpperCase();

};


const formatDate = (value) => {

    if (!value) {
        return "—";
    }

    return new Date(value).toLocaleDateString(
        undefined,
        {
            year: "numeric",
            month: "short",
            day: "numeric"
        }
    );

};


const roleLabel = (role) => {

    if (!role) {
        return "User";
    }

    return role
        .toLowerCase()
        .split("_")
        .map(word => word.charAt(0).toUpperCase() + word.slice(1))
        .join(" ");

};


const roleClass = (role) => {

    if (!role) {
        return "user";
    }

    return role.toLowerCase();

};


const getErrorMessage = (error, fallback) => {

    const data = error?.response?.data;

    if (!data) {
        return error?.message || fallback;
    }

    if (typeof data === "string") {
        return data;
    }

    if (data.error) {
        return data.error;
    }

    if (data.detail) {
        return data.detail;
    }

    const firstKey = Object.keys(data)[0];

    if (!firstKey) {
        return fallback;
    }

    const firstValue = data[firstKey];

    if (Array.isArray(firstValue)) {
        return firstValue[0];
    }

    return String(firstValue);

};


const syncStoredUser = (profile) => {

    try {

        const stored = JSON.parse(
            localStorage.getItem("user")
        ) || {};

        localStorage.setItem(
            "user",
            JSON.stringify({
                ...stored,
                id: profile.id,
                username: profile.username,
                email: profile.email,
                role: profile.role
            })
        );

        window.dispatchEvent(
            new Event("energyflow:user-updated")
        );

    } catch (error) {

        console.error(
            "Could not update stored user:",
            error
        );

    }

};


/* =========================================================
   PROFILE PAGE
========================================================= */

export default function Profile() {

    const [profile, setProfile] = useState(null);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState("");

    const [name, setName] = useState("");
    const [nameError, setNameError] = useState("");
    const [nameSuccess, setNameSuccess] = useState("");
    const [savingName, setSavingName] = useState(false);

    const [passwords, setPasswords] = useState({
        current_password: "",
        new_password: "",
        confirm_password: ""
    });

    const [passwordError, setPasswordError] = useState("");
    const [passwordSuccess, setPasswordSuccess] = useState("");
    const [savingPassword, setSavingPassword] = useState(false);


    /* =====================================================
       LOAD PROFILE
    ===================================================== */

    const loadProfile = async () => {

        try {

            setLoading(true);
            setLoadError("");

            const data = await getProfile();

            setProfile(data);
            setName(data.username || "");

            syncStoredUser(data);

        } catch (error) {

            console.error(
                "Error loading profile:",
                error
            );

            setLoadError(
                getErrorMessage(
                    error,
                    "Unable to load your profile."
                )
            );

        } finally {

            setLoading(false);

        }

    };


    useEffect(() => {

        loadProfile();

    }, []);


    /* =====================================================
       UPDATE NAME
    ===================================================== */

    const handleNameSubmit = async (event) => {

        event.preventDefault();

        const username = name.trim();

        if (!username) {

            setNameError("Username cannot be empty.");
            return;

        }

        if (username === profile.username) {

            return;

        }

        try {

            setSavingName(true);
            setNameError("");
            setNameSuccess("");

            const data = await updateProfile({
                username
            });

            setProfile(data);
            setName(data.username || "");
            syncStoredUser(data);

            setNameSuccess("Your name was updated successfully.");

        } catch (error) {

            console.error(
                "Error updating profile:",
                error
            );

            setNameError(
                getErrorMessage(
                    error,
                    "Unable to update your name."
                )
            );

        } finally {

            setSavingName(false);

        }

    };


    /* =====================================================
       CHANGE PASSWORD
    ===================================================== */

    const handlePasswordChange = (event) => {

        setPasswords({
            ...passwords,
            [event.target.name]: event.target.value
        });

        setPasswordError("");
        setPasswordSuccess("");

    };


    const handlePasswordSubmit = async (event) => {

        event.preventDefault();

        setPasswordError("");
        setPasswordSuccess("");

        if (!passwords.current_password) {

            setPasswordError("Please enter your current password.");
            return;

        }

        if (passwords.new_password.length < 6) {

            setPasswordError(
                "The new password must be at least 6 characters long."
            );

            return;

        }

        if (
            passwords.new_password !==
            passwords.confirm_password
        ) {

            setPasswordError("The new passwords do not match.");
            return;

        }

        try {

            setSavingPassword(true);

            await changePassword(passwords);

            setPasswords({
                current_password: "",
                new_password: "",
                confirm_password: ""
            });

            setPasswordSuccess("Your password was changed successfully.");

        } catch (error) {

            console.error(
                "Error changing password:",
                error
            );

            setPasswordError(
                getErrorMessage(
                    error,
                    "Unable to change your password."
                )
            );

        } finally {

            setSavingPassword(false);

        }

    };


    /* =====================================================
       LOADING / ERROR STATES
    ===================================================== */

    if (loading) {

        return (

            <div className="profile-page">

                <div className="profile-state">
                    Loading profile...
                </div>

            </div>

        );

    }


    if (loadError || !profile) {

        return (

            <div className="profile-page">

                <div className="profile-state profile-state-error">

                    <p>
                        {loadError || "Profile unavailable."}
                    </p>

                    <button
                        type="button"
                        className="profile-primary-btn"
                        onClick={loadProfile}
                    >
                        Try again
                    </button>

                </div>

            </div>

        );

    }


    const nameUnchanged =
        name.trim() === profile.username;


    /* =====================================================
       RENDER
    ===================================================== */

    return (

        <div className="profile-page">

            <div className="profile-grid">

                {/* =================================================
                    SUMMARY CARD
                ================================================= */}

                <section className="profile-card profile-overview">

                    <div className="profile-avatar">
                        {getInitials(profile.username)}
                    </div>

                    <h1 className="profile-name">
                        {profile.username}
                    </h1>

                    <p className="profile-email">
                        {profile.email}
                    </p>

                    <span
                        className={`profile-role-badge ${roleClass(profile.role)}`}
                    >
                        {roleLabel(profile.role)}
                    </span>

                    <div className="profile-meta">

                        <div className="profile-meta-row">

                            <span>
                                Member since
                            </span>

                            <strong>
                                {formatDate(profile.date_ajout)}
                            </strong>

                        </div>

                        <div className="profile-meta-row">

                            <span>
                                Last login
                            </span>

                            <strong>
                                {formatDate(profile.last_login)}
                            </strong>

                        </div>

                    </div>

                </section>


                <div className="profile-forms">

                    {/* =================================================
                        PROFILE DETAILS
                    ================================================= */}

                    <section className="profile-card">

                        <h2 className="profile-card-title">
                            Profile details
                        </h2>

                        <p className="profile-card-subtitle">
                            Update the name shown across EnergyFlow.
                        </p>

                        <form
                            className="profile-form"
                            onSubmit={handleNameSubmit}
                        >

                            <div className="profile-form-group">

                                <label htmlFor="profile-username">
                                    Name
                                </label>

                                <input
                                    id="profile-username"
                                    type="text"
                                    value={name}
                                    onChange={(event) => {
                                        setName(event.target.value);
                                        setNameError("");
                                        setNameSuccess("");
                                    }}
                                    placeholder="Your name"
                                    autoComplete="name"
                                />

                            </div>

                            <div className="profile-form-group">

                                <label htmlFor="profile-email">
                                    Email address
                                </label>

                                <input
                                    id="profile-email"
                                    type="email"
                                    value={profile.email}
                                    disabled
                                />

                                <span className="profile-form-hint">
                                    The email address is used to sign in
                                    and cannot be changed here.
                                </span>

                            </div>

                            {nameError && (

                                <div className="profile-alert error">
                                    {nameError}
                                </div>

                            )}

                            {nameSuccess && (

                                <div className="profile-alert success">
                                    {nameSuccess}
                                </div>

                            )}

                            <div className="profile-form-actions">

                                <button
                                    type="submit"
                                    className="profile-primary-btn"
                                    disabled={
                                        savingName ||
                                        !name.trim() ||
                                        nameUnchanged
                                    }
                                >
                                    {savingName
                                        ? "Saving..."
                                        : "Save changes"}
                                </button>

                            </div>

                        </form>

                    </section>


                    {/* =================================================
                        CHANGE PASSWORD
                    ================================================= */}

                    <section className="profile-card">

                        <h2 className="profile-card-title">
                            Change password
                        </h2>

                        <p className="profile-card-subtitle">
                            Confirm your current password, then choose a
                            new one.
                        </p>

                        <form
                            className="profile-form"
                            onSubmit={handlePasswordSubmit}
                        >

                            <div className="profile-form-group">

                                <label htmlFor="profile-current-password">
                                    Current password
                                </label>

                                <input
                                    id="profile-current-password"
                                    type="password"
                                    name="current_password"
                                    value={passwords.current_password}
                                    onChange={handlePasswordChange}
                                    placeholder="Enter your current password"
                                    autoComplete="current-password"
                                />

                            </div>

                            <div className="profile-form-row">

                                <div className="profile-form-group">

                                    <label htmlFor="profile-new-password">
                                        New password
                                    </label>

                                    <input
                                        id="profile-new-password"
                                        type="password"
                                        name="new_password"
                                        value={passwords.new_password}
                                        onChange={handlePasswordChange}
                                        placeholder="At least 6 characters"
                                        minLength={6}
                                        autoComplete="new-password"
                                    />

                                </div>

                                <div className="profile-form-group">

                                    <label htmlFor="profile-confirm-password">
                                        Confirm new password
                                    </label>

                                    <input
                                        id="profile-confirm-password"
                                        type="password"
                                        name="confirm_password"
                                        value={passwords.confirm_password}
                                        onChange={handlePasswordChange}
                                        placeholder="Repeat the new password"
                                        autoComplete="new-password"
                                    />

                                </div>

                            </div>

                            {passwordError && (

                                <div className="profile-alert error">
                                    {passwordError}
                                </div>

                            )}

                            {passwordSuccess && (

                                <div className="profile-alert success">
                                    {passwordSuccess}
                                </div>

                            )}

                            <div className="profile-form-actions">

                                <button
                                    type="submit"
                                    className="profile-primary-btn"
                                    disabled={savingPassword}
                                >
                                    {savingPassword
                                        ? "Updating..."
                                        : "Update password"}
                                </button>

                            </div>

                        </form>

                    </section>

                </div>

            </div>

        </div>

    );

}
