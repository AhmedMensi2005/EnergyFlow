import { FiLogOut } from "react-icons/fi";
import { useNavigate } from "react-router-dom";

export default function SidebarFooter({
    username,
    role,
    avatar,
    activePage,
    setActivePage
}) {

    const navigate = useNavigate();

    const handleLogout = () => {

        localStorage.removeItem("access");
        localStorage.removeItem("refresh");
        localStorage.removeItem("user");

        navigate("/");

    };

    return (

        <div className="sidebar-footer">

            <button
                type="button"
                className={`user-section ${
                    activePage === "Profile" ? "active" : ""
                }`}
                onClick={() => setActivePage("Profile")}
                title="Open my profile"
            >

                <div className="sidebar-avatar">
                    {avatar}
                </div>

                <div className="sidebar-user-info">

                    <span className="sidebar-user-name">
                        {username}
                    </span>

                    <span className="sidebar-user-role">
                        {role.replace("_", " ")}
                    </span>

                </div>

            </button>

            <button
                className="logout-btn"
                onClick={handleLogout}
                title="Logout"
            >
                <FiLogOut />
            </button>

        </div>

    );

}