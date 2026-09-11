import { NavLink, Outlet } from 'react-router-dom';

const Layout = () => (
  <div className="app-shell">
    <header className="site-header">
      <NavLink className="brand" to="/" aria-label="Shortlist home">
        <span className="brand-mark">S</span>
        <span>shortlist</span>
      </NavLink>
      <nav className="main-nav" aria-label="Primary navigation">
        <NavLink to="/dashboard">Dashboard</NavLink>
        <NavLink to="/">Create link</NavLink>
      </nav>
    </header>
    <Outlet />
    <footer className="site-footer">A quiet home for your links.</footer>
  </div>
);

export default Layout;
