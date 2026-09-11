import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import Analytics from './pages/Analytics.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Home from './pages/Home.jsx';

const App = () => (
	<BrowserRouter>
		<Routes>
			<Route element={<Layout />}>
				<Route path="/" element={<Home />} />
				<Route path="/dashboard" element={<Dashboard />} />
				<Route path="/analytics/:id" element={<Analytics />} />
				<Route path="*" element={<Navigate to="/" replace />} />
			</Route>
		</Routes>
	</BrowserRouter>
);

export default App;
