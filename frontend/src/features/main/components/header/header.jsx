import { useEffect, useState } from "react";

import HeaderStructure from "./headerStructure";
import "./styleHeader.css";


const readStoredUser = () => {

    try {

        return JSON.parse(
            localStorage.getItem("user")
        );

    } catch (error) {

        return null;

    }

};


export default function Header({label, activePage, setActivePage, menuOpen, onMenuClick}) {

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

        <HeaderStructure
            title={label}
            activePage={activePage} 
            setActivePage={setActivePage}
            avatar={initials}
            user={user}
            menuOpen={menuOpen}
            onMenuClick={onMenuClick}
        />

    );
}