//main components
import Side from "./components/Side/Side";
import Header from "./components/header/header";

//style sheets
import "./styleMain.css"
import "../../styles/variables.css";
import "../../styles/global.css";

//react use state
import { useEffect, useState } from "react";

//content pages
import Monitoring from "../Monitoring/Monitoring.jsx"
import Rooms from "../Rooms/Rooms.jsx"
import Users from "../users/pages/Users.jsx";
import Devices from "../Devices/Devices.jsx";
import Alerts from "../alerts/Alerts.jsx";
import Analytics from "../Analytics/Analytics.jsx";
import DashboardPage from "../Dashboard/Dashboard.jsx";
import Settings from "../Settings/Settings.jsx";
import Profile from "../profile/Profile.jsx";

export default function Main() {
  const [activePage, setActivePage] = useState("Dashboard");

  // Sidebar drawer, only used on tablets and phones
  const [menuOpen, setMenuOpen] = useState(false);

  const openPage = (page) => {
    setActivePage(page);
    setMenuOpen(false);
  };

  useEffect(() => {
    if (!menuOpen) return;

    const closeOnEscape = (event) => {
      if (event.key === "Escape") setMenuOpen(false);
    };

    document.addEventListener("keydown", closeOnEscape);

    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [menuOpen]);

  return (
    <div className="main">
      <div id="main-menu" className={`nav ${menuOpen ? "open" : ""}`}>
        <Side activePage={activePage} setActivePage={openPage} />
      </div>
      {menuOpen && (
        <button
          type="button"
          className="nav-backdrop"
          aria-label="Close menu"
          onClick={() => setMenuOpen(false)}
        />
      )}
      <div className="header-area">
        <Header label={activePage} activePage={activePage} setActivePage={openPage} menuOpen={menuOpen} onMenuClick={() => setMenuOpen(true)}/>
      </div>
      <div className="content" key={activePage}>
        <div className="content-wrapper">
          {activePage === "Dashboard" && <DashboardPage />}
          {activePage === "Monitoring" && <Monitoring />}
          {activePage === "Analytics" && <Analytics />}
          {activePage === "Rooms" && <Rooms />}
          {activePage === "Users" && <Users />}
          {activePage === "Devices" && <Devices />}
          {activePage === "Alerts" && <Alerts />}
          {activePage === "Settings" && <Settings />}
          {activePage === "Profile" && <Profile />}
        </div>
      </div>
    </div>
  );
}






