import React from "react";
import { NavLink } from "react-router-dom";

function Navigation() {
  return (
    <nav className="navigation">
      <NavLink
        to="/"
        end
        className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
      >
        Overview
      </NavLink>
      <NavLink
        to="/map"
        className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
      >
        Map
      </NavLink>
      <NavLink
        to="/methods"
        className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
      >
        Methods
      </NavLink>
      <NavLink
        to="/data"
        className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
      >
        Data
      </NavLink>
    </nav>
  );
}

export default Navigation;
