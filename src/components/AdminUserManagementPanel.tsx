"use client";

import { useState } from "react";

type AdminUser = {
  id: string;
  email: string;
  name: string | null;
  role: string;
  status: string;
  createdAt: string | Date;
  lastLoginAt: string | Date | null;
};

type Props = {
  initialUsers: AdminUser[];
  pageCount: number;
  total: number;
};

const roles = ["student", "teacher", "admin", "super_admin"];
const statuses = ["active", "inactive"];

export function AdminUserManagementPanel({ initialUsers, pageCount, total }: Props) {
  const [users, setUsers] = useState(initialUsers);
  const [message, setMessage] = useState<string | null>(null);
  const [busyUserId, setBusyUserId] = useState<string | null>(null);

  async function createUser(formData: FormData) {
    setMessage(null);
    const response = await fetch("/api/admin/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: formData.get("email"),
        name: formData.get("name"),
        role: formData.get("role"),
      }),
    });
    const payload = await response.json();
    if (!response.ok || !payload.ok) {
      setMessage(payload.error || "Unable to create user.");
      return;
    }
    setUsers((current) => [payload.data, ...current.filter((user) => user.id !== payload.data.id)]);
    setMessage("User saved successfully.");
  }

  async function updateUser(userId: string, changes: Record<string, string>) {
    setBusyUserId(userId);
    setMessage(null);
    const response = await fetch("/api/admin/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, ...changes }),
    });
    const payload = await response.json();
    setBusyUserId(null);
    if (!response.ok || !payload.ok) {
      setMessage(payload.error || "Unable to update user.");
      return;
    }
    setUsers((current) => current.map((user) => (user.id === userId ? { ...user, ...payload.data } : user)));
    setMessage("User updated successfully.");
  }

  return (
    <section className="panel">
      <div className="section-heading">
        <p className="kicker">Database-backed user management</p>
        <h2>Users</h2>
        <p>{total} user records. Page count: {pageCount}.</p>
      </div>

      <form
        className="friendly-form"
        onSubmit={async (event) => {
          event.preventDefault();
          const formData = new FormData(event.currentTarget);
          await createUser(formData);
        }}
      >
        <label className="friendly-field"><span>Email</span><input name="email" type="email" required placeholder="student@example.com" /></label>
        <label className="friendly-field"><span>Name</span><input name="name" placeholder="Full name" /></label>
        <label className="friendly-field"><span>Role</span><select name="role" defaultValue="student">{roles.map((role) => <option key={role} value={role}>{role}</option>)}</select></label>
        <button type="submit">Create or Update User</button>
      </form>

      {message ? <p className="status-pill">{message}</p> : null}

      <div className="table-shell">
        <table>
          <thead>
            <tr>
              <th>Email</th>
              <th>Name</th>
              <th>Role</th>
              <th>Status</th>
              <th>Last login</th>
            </tr>
          </thead>
          <tbody>
            {users.length === 0 ? (
              <tr><td colSpan={5}>No users exist yet. Create the first student, teacher, or admin above.</td></tr>
            ) : users.map((user) => (
              <tr key={user.id}>
                <td>{user.email}</td>
                <td>{user.name || "Not set"}</td>
                <td>
                  <select disabled={busyUserId === user.id} value={user.role} onChange={(event) => updateUser(user.id, { role: event.target.value })}>
                    {roles.map((role) => <option key={role} value={role}>{role}</option>)}
                  </select>
                </td>
                <td>
                  <select disabled={busyUserId === user.id} value={user.status} onChange={(event) => updateUser(user.id, { status: event.target.value })}>
                    {statuses.map((status) => <option key={status} value={status}>{status}</option>)}
                  </select>
                </td>
                <td>{user.lastLoginAt ? new Date(user.lastLoginAt).toLocaleString() : "Never"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
