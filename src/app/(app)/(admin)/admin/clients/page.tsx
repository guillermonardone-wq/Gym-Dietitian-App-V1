import { CreateClientForm } from './client';

export const metadata = {
  title: 'Clients | Admin',
};

export default function AdminClientsPage() {
  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Clients</h1>
        <p className="page-subtitle">
          Create a client and send them their invite link.
        </p>
      </div>
      <CreateClientForm />
    </div>
  );
}
