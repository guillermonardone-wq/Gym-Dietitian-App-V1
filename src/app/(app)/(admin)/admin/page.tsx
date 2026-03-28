export const metadata = {
  title: 'Admin Dashboard',
};

export default function AdminDashboardPage() {
  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Admin Dashboard</h1>
        <p className="page-subtitle">Manage the platform</p>
      </div>

      <div className="grid md:grid-cols-3 gap-8">
        <div className="card">
          <h3 className="text-xl font-bold mb-4">Users</h3>
          <p className="text-3xl font-bold text-primary-gold mb-2">0</p>
          <p className="text-gray-600 text-sm">Total users registered</p>
        </div>

        <div className="card">
          <h3 className="text-xl font-bold mb-4">Clients</h3>
          <p className="text-3xl font-bold text-primary-gold mb-2">0</p>
          <p className="text-gray-600 text-sm">Active clients</p>
        </div>

        <div className="card">
          <h3 className="text-xl font-bold mb-4">Plans</h3>
          <p className="text-3xl font-bold text-primary-gold mb-2">0</p>
          <p className="text-gray-600 text-sm">Nutrition plans created</p>
        </div>
      </div>
    </div>
  );
}
