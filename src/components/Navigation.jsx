import React from "react";
import { NavLink } from "react-router-dom";

function Navigation() {
  return (
    <nav className="navigation">
      <NavLink 
        to="/" 
        className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
      >
        Home
      </NavLink>
      <NavLink
        to="/map"
        className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
      >
        Map
      </NavLink>
      <NavLink
        to="/data"
        className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
      >
        Data
      </NavLink>
      <NavLink
        to="/about"
        className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
      >
        About
      </NavLink>
    </nav>
  );
}

export default Navigation;
