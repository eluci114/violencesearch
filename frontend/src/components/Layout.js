import React from "react";
import { Link } from "react-router-dom";

function Layout({ children }) {
  return (
    <div className="site">
      <header className="topbar">
        <div className="topbar-inner">
          <Link to="/" className="logo">
            Fight Search AI
          </Link>

          <nav className="nav">
            <Link to="/videos">영상 목록</Link>
          </nav>
        </div>
      </header>

      <main className="main-content">{children}</main>
    </div>
  );
}

export default Layout;