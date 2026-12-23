import { useEffect, useRef, useState } from "react";

import {
    FiSettings,
    FiBell,
    FiLink2,
    FiUser,
    FiMenu,
} from "react-icons/fi";

import NotificationDropdown from "./NotificationDropdown";

import { getNotifications, markNotificationAsRead, } from "../../../../services/alertService";

import "./styleHeader.css";


export default function HeaderStructure({
    title = "Dashboard",
    activePage,
    setActivePage,
    avatar = "?",
    user = null,
    menuOpen = false,
    onMenuClick,
}) {

    const [notifications, setNotifications] =
        useState([]);

    const [unreadCount, setUnreadCount] =
        useState(0);

    const [showNotifications, setShowNotifications] =
        useState(false);

    const [showProfileMenu, setShowProfileMenu] =
        useState(false);

    const profileMenuRef = useRef(null);


    /* =====================================================
       LOAD NOTIFICATIONS
    ===================================================== */

    const loadNotifications = async () => {

        try {

            const response =
                await getNotifications();

            const items =
                response.notifications || [];

            setNotifications(
                items
            );

            setUnreadCount(
                response.unread_count || 0
            );

            return items;

        } catch (error) {

            console.error(
                "Error loading notifications:",
                error
            );

            return null;

        }
    };


    /* =====================================================
       INITIAL LOAD
    ===================================================== */

    useEffect(() => {

        loadNotifications();

    }, []);


    /* =====================================================
       AUTOMATIC REFRESH
    ===================================================== */

    useEffect(() => {

        const interval = setInterval(
            () => {
                loadNotifications();
            },
            30000
        );

        return () => {
            clearInterval(interval);
        };

    }, []);



    /* =====================================================
       PROFILE MENU — CLOSE ON OUTSIDE CLICK / ESCAPE
    ===================================================== */

    useEffect(() => {

        if (!showProfileMenu) {
            return;
        }

        const handleOutsideClick = (event) => {

            if (
                profileMenuRef.current &&
                !profileMenuRef.current.contains(event.target)
            ) {
                setShowProfileMenu(false);
            }

        };

        const handleEscape = (event) => {

            if (event.key === "Escape") {
                setShowProfileMenu(false);
            }

        };

        document.addEventListener("mousedown", handleOutsideClick);
        document.addEventListener("keydown", handleEscape);

        return () => {

            document.removeEventListener("mousedown", handleOutsideClick);
            document.removeEventListener("keydown", handleEscape);

        };

    }, [showProfileMenu]);



    const handleToggleNotifications = async () => {

        const opening = !showNotifications;

        setShowNotifications(opening);

        if (!opening) {
            return;
        }

        const latestNotifications = await loadNotifications();

        const unread = (
            latestNotifications || notifications
        ).filter(
            (item) => !item.is_read
        );

        if (unread.length === 0) {
            return;
        }

        try {

            const updated = await Promise.all(
                unread.map((item) =>
                    markNotificationAsRead(item.id)
                )
            );

            setNotifications((current) =>
                current.map((item) => {
                    const match = updated.find(
                        (u) => u.id === item.id
                    );
                    return match || item;
                })
            );

            setUnreadCount(0);

        } catch (error) {

            console.error(
                "Error marking notifications as read:",
                error
            );

        }
    };


    /* =====================================================
       CLICK NOTIFICATION
       Notifications are already marked read on open, so
       this just navigates to Alerts and closes the panel.
    ===================================================== */

    const handleNotificationClick = (notification) => {

        setActivePage("Alerts");
        setShowNotifications(false);

    };


    return (

        <header className="main-header">

            <div className="header-container">

                {/* =================================================
                    TITLE
                ================================================= */}

                <div className="header-left">

                    <button
                        type="button"
                        className="menu-icon-btn menu-toggle"
                        aria-label="Open menu"
                        aria-controls="main-menu"
                        aria-expanded={menuOpen}
                        onClick={onMenuClick}
                    >

                        <FiMenu />

                    </button>

                    <div className="menu-title-box">

                        <h1>
                            {title}
                        </h1>

                    </div>

                </div>


                <div className="header-menu">

                    <div className="menu-icons">

                        {/* =================================================
                            SMARTTHINGS
                        ================================================= */}

                        <button
                            className="menu-icon-btn integration-btn"
                            title="Integration"
                            onClick={() => {

                                window.location.assign(
                                    `${import.meta.env.VITE_API_URL}/integrations/smartthings/login/`
                                );

                            }}
                        >

                            <FiLink2 />

                            <span className="integration-dot" />

                        </button>


                        {/* =================================================
                            SETTINGS
                        ================================================= */}

                        <button
                            className={`menu-icon-btn ${
                                activePage === "Settings"
                                    ? "active"
                                    : ""
                            }`}
                            title="Settings"
                            onClick={() =>
                                setActivePage("Settings")
                            }
                        >

                            <FiSettings />

                        </button>


                        {/* =================================================
                            NOTIFICATIONS
                        ================================================= */}

                        <div className="notification-wrapper">

                            <button
                                type="button"
                                className={`menu-icon-btn notification-btn ${
                                    showNotifications
                                        ? "active"
                                        : ""
                                }`}
                                title="Notifications"
                                onClick={handleToggleNotifications}
                            >

                                <FiBell />

                                {unreadCount > 0 && (

                                    <span className="notification-red-dot">

                                        {unreadCount > 9
                                            ? "9+"
                                            : unreadCount
                                        }

                                    </span>

                                )}

                            </button>


                            {showNotifications && (

                                <NotificationDropdown
                                    notifications={
                                        notifications
                                    }
                                    onClose={() =>
                                        setShowNotifications(
                                            false
                                        )
                                    }
                                    onNotificationClick={
                                        handleNotificationClick
                                    }
                                />

                            )}

                        </div>

                    </div>


                    {/* =================================================
                        USER
                    ================================================= */}

                    <div
                        className="menu-user-section profile-menu-wrapper"
                        ref={profileMenuRef}
                    >

                        <button
                            type="button"
                            className={`menu-user-avatar-btn ${
                                showProfileMenu ||
                                activePage === "Profile"
                                    ? "active"
                                    : ""
                            }`}
                            title="My profile"
                            aria-label="Open profile menu"
                            aria-haspopup="menu"
                            aria-expanded={showProfileMenu}
                            onClick={() =>
                                setShowProfileMenu(
                                    (current) => !current
                                )
                            }
                        >

                            <span className="menu-user-avatar">
                                {avatar}
                            </span>

                        </button>


                        {showProfileMenu && (

                            <div
                                className="profile-dropdown"
                                role="menu"
                            >

                                <div className="profile-dropdown-header">

                                    <span className="profile-dropdown-avatar">
                                        {avatar}
                                    </span>

                                    <div className="profile-dropdown-identity">

                                        <strong>
                                            {user?.username || "Unknown"}
                                        </strong>

                                        <span>
                                            {user?.email || ""}
                                        </span>

                                    </div>

                                </div>


                                {user?.role && (

                                    <span
                                        className={`profile-dropdown-role ${user.role.toLowerCase()}`}
                                    >
                                        {user.role.replace(/_/g, " ")}
                                    </span>

                                )}


                                <button
                                    type="button"
                                    className="profile-dropdown-item"
                                    role="menuitem"
                                    onClick={() => {

                                        setShowProfileMenu(false);
                                        setActivePage("Profile");

                                    }}
                                >

                                    <FiUser />

                                    My profile

                                </button>

                            </div>

                        )}

                    </div>

                </div>

            </div>

        </header>
    );
}