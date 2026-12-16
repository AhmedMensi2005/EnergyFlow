import { useEffect, useState } from "react";

import Sidebar from "./Sidebar";
import SidebarHeader from "./SidebarHeader";
import SidebarNav from "./SidebarNav";
import SidebarFooter from "./SidebarFooter";


const readStoredUser = () => {

    try {

        return JSON.parse(
            localStorage.getItem("user")
        );

    } catch (error) {

        return null;

    }

};


export default function Side({activePage,setActivePage,onExport}){

    const [user, setUser] = useState(readStoredUser);

    useEffect(() => {

        const syncUser = () => setUser(readStoredUser());

        window.addEventListener(
            "energyflow:user-updated",
            syncUser
        );

        return () => {

            window.removeEventListener(
                "energyflow:user-updated",
                syncUser
            );

        };

    }, []);

    const initials = user?.username
    ? user.username
          .split(" ")
          .filter(Boolean)
          .map(word => word[0])
          .join("")
          .substring(0, 2)
          .toUpperCase()
    : "?";


    return (
    <Sidebar
      header={<SidebarHeader subTitle="Startup Village" />}
      nav={<SidebarNav activePage={activePage} setActivePage={setActivePage} onExport={onExport}/>}
      footer={<SidebarFooter username={user?.username || "Unknown"} role={user?.role || ""} avatar={initials} activePage={activePage} setActivePage={setActivePage}/>}
    />
    );



}