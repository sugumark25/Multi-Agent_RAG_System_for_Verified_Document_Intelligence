import { Link } from 'react-router-dom'

export default function NavBar() {
  return (
    <header className="bg-slate-900 text-white">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
        <div className="text-lg font-semibold">DocChat AI</div>
        <nav className="flex items-center gap-4 text-sm">
          <Link to="/" className="hover:text-slate-200">
            Home
          </Link>
          <Link to="/dashboard" className="hover:text-slate-200">
            Dashboard
          </Link>
          <Link to="/chat" className="hover:text-slate-200">
            Chat
          </Link>
          <Link to="/documents" className="hover:text-slate-200">
            Documents
          </Link>
          <Link to="/analytics" className="hover:text-slate-200">
            Analytics
          </Link>
          <Link to="/admin" className="hover:text-slate-200">
            Admin
          </Link>
          <Link to="/settings" className="hover:text-slate-200">
            Settings
          </Link>
        </nav>
      </div>
    </header>
  )
}
